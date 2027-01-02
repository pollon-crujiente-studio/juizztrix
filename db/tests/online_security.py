"""Local PostgreSQL tests only; refuses any non-local connection.
Run: ONLINE_TEST_SOCKET=/tmp/online-pg python3 db/tests/online_security.py
Requires psycopg2-binary. The fixture and migrations must already be applied.
"""
import os
import json
import uuid
import threading
from concurrent.futures import ThreadPoolExecutor
import psycopg2
from psycopg2.extras import Json

SOCKET = os.environ.get('ONLINE_TEST_SOCKET', '')
if not SOCKET.startswith('/tmp/'):
    raise RuntimeError('Tests require an explicitly supplied local /tmp socket')

def connect():
    c = psycopg2.connect(host=SOCKET, port=55432, user='nobody', dbname='postgres')
    c.autocommit = True
    return c

def sql(query, args=(), conn=None):
    own = conn is None
    conn = conn or connect()
    try:
        with conn.cursor() as cur:
            cur.execute(query, args)
            return cur.fetchall() if cur.description else None
    finally:
        if own: conn.close()

def scalar(query, args=(), conn=None):
    return sql(query, args, conn)[0][0]

def reset():
    # All records are local fake users, never live accounts.
    sql('TRUNCATE public.online_game_presence, public.online_games, public.matchmaking_queue, public.player_stats, public.profiles, auth.users CASCADE')

def users():
    ids = [str(uuid.uuid4()), str(uuid.uuid4())]
    for i, uid in enumerate(ids):
        sql('INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES (%s,%s,%s)', (uid, f'local-test-{i}@example.invalid', Json({})))
    return ids

def state(winner=None, draw=False):
    return {'winner': winner, 'isDraw': draw, 'current': 1,
            'players': {'1': {'score': 3, 'fruit': 'orange'}, '2': {'score': 2, 'fruit': 'kiwi'}},
            'board': [[None]*7 for _ in range(7)], 'message': 'test', 'mode': 'classic'}

def game(ids, status='active', warning=None):
    return scalar('''INSERT INTO public.online_games(p1_id,p2_id,p1_name,p2_name,p1_fruit,p2_fruit,variant,state,status,match_warning)
        VALUES (%s,%s,'one','two','orange','kiwi','classic',%s,%s,%s) RETURNING id::text''',
        (*ids, Json(state()), status, Json(warning or {'kind': 'ok'})))

def as_service(query, args=(), conn=None):
    own = conn is None
    c = conn or connect()
    try:
        sql('SET ROLE service_role', conn=c)
        return scalar(query, args, c)
    finally:
        if own: c.close()

def matchmake(uid, fruit='orange', mode='classic', conn=None):
    return as_service('SELECT public.matchmake_online_player(%s,%s,%s,%s,false,%s)',
                      (uid, mode, fruit, 'local player', ['grapefruit', 'peach', 'mango']), conn)

def finish(gid, win=1, version=0, conn=None, draw=False):
    return as_service('SELECT public.finish_online_game(%s,%s,%s,%s,3,2,NULL,%s)',
                      (gid, win, draw, Json(state(win, draw)), version), conn)

def concurrent(actions):
    barrier = threading.Barrier(len(actions))
    def run(fn):
        barrier.wait()
        return fn()
    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(run, actions))

reset()
# Privileges and RLS, including helper functions not exposed even to service_role.
for table in ['online_games', 'player_stats', 'matchmaking_queue']:
    for role in ['anon', 'authenticated']:
        for privilege in ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']:
            assert scalar('SELECT has_table_privilege(%s,%s,%s)', (role, 'public.'+table, privilege)) is False
    assert scalar("SELECT has_table_privilege('authenticated',%s,'SELECT')", ('public.'+table,))
    assert scalar('SELECT relrowsecurity FROM pg_class WHERE oid=%s::regclass', ('public.'+table,))
functions = sql("SELECT oid::regprocedure::text FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('matchmake_online_player','leave_online_queue','initialize_online_game','read_online_game','resolve_online_fruit','save_online_move','finish_online_game','heartbeat_online_game','claim_opponent_disconnect')")
for (fn,) in functions:
    assert scalar("SELECT has_function_privilege('service_role',%s,'EXECUTE')", (fn,))
    for role in ['anon', 'authenticated']:
        assert not scalar('SELECT has_function_privilege(%s,%s,\'EXECUTE\')', (role, fn))
assert not scalar("SELECT has_function_privilege('service_role','public.apply_online_result(uuid,integer,jsonb,text)','EXECUTE')")
assert not scalar("SELECT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='online_game_presence')")
print('SQL 1 OK: players read only, service-only RPCs, presence outside Realtime')

ids = users()
results = concurrent([lambda: matchmake(ids[0]), lambda: matchmake(ids[1], 'kiwi')])
assert sorted(r['status'] for r in results) == ['matched', 'queued']
assert scalar('SELECT count(*) FROM public.online_games') == 1
matched = next(r for r in results if r['status']=='matched')
gid = matched['game']['id']
assert matched['game']['state'] is None and matched['game']['status'] == 'initializing'
ready = as_service('SELECT public.initialize_online_game(%s,%s,%s)', (gid, matched['init_token'], Json(state())))
assert ready['state_version'] == 1 and ready['status']=='active' and 'init_token' not in ready
assert scalar('SELECT count(*) FROM public.online_game_presence WHERE game_id=%s', (gid,)) == 2
assert as_service('SELECT public.initialize_online_game(%s,%s,%s)', (gid, matched['init_token'], Json(state()))) is None
assert scalar('SELECT count(*) FROM public.matchmaking_queue') == 0
print('SQL 2 OK: simultaneous searches produce one match; token initializes once')

# The trigger itself, outside the matchmaking lock: overlapping inserts wait for
# the first transaction, then see its match and reject the second insert.
reset(); ids = users()
c1, c2 = connect(), connect(); c1.autocommit=False
with c1.cursor() as cur:
    cur.execute('''INSERT INTO public.online_games(p1_id,p2_id,p1_name,p2_name,p1_fruit,p2_fruit,variant,status,state)
      VALUES (%s,%s,'one','two','orange','kiwi','classic','active',%s) RETURNING id''', (*ids, Json(state())))
    cur.fetchone()
started=threading.Event()
def duplicate_insert():
    started.set()
    try:
        game(ids[::-1])
        return 'unexpected'
    except psycopg2.errors.UniqueViolation:
        return 'blocked'
with ThreadPoolExecutor(max_workers=1) as pool:
    future=pool.submit(duplicate_insert); started.wait()
    c1.commit()
    assert future.result()=='blocked'
c1.close(); c2.close()
assert scalar('SELECT count(*) FROM public.online_games')==1
print('SQL 3 OK: ordered player locks prevent duplicate matches outside matchmaking')

reset(); ids=users(); matchmake(ids[0])
results=concurrent([lambda: matchmake(ids[1], 'kiwi'),
                    lambda: as_service('SELECT public.leave_online_queue(%s)', (ids[0],))])
count=scalar('SELECT count(*) FROM public.online_games')
if count:
    assert results[1]['game'] is not None and results[0]['status']=='matched'
else:
    assert results[1]['game'] is None and results[0]['status']=='queued'
assert scalar('SELECT count(*) FROM public.matchmaking_queue WHERE user_id=%s', (ids[0],))==0
print('SQL 4 OK: cancellation and matchmaking share the lock and return the winning match')

reset(); ids=users(); gid=game(ids,'pending_fruit',{'kind':'color','similarity':1})
def resolve(fruit, newstate):
    return as_service('SELECT public.resolve_online_fruit(%s,%s,0,\'color\',%s,%s,%s)',
                      (gid, ids[0], fruit, Json(newstate) if newstate else None, Json({'kind':'ok'})))
results=concurrent([lambda: resolve('lemon',state()),lambda: resolve(None,None)])
assert sum(r is not None for r in results)==1
assert scalar('SELECT state_version FROM public.online_games WHERE id=%s',(gid,))==1
print('SQL 5 OK: simultaneous fruit change and acceptance only apply once')

# A heartbeat changes no match timestamp or version, even before a disconnect
# claim. The claim locks presence as well as the game before reading freshness.
reset(); ids=users(); gid=game(ids)
sql('INSERT INTO public.online_game_presence(game_id,user_id,last_seen_at) VALUES (%s,%s,now()-interval \'130 seconds\')',(gid,ids[1]))
before=sql('SELECT state_version,updated_at FROM public.online_games WHERE id=%s',(gid,))[0]
c1=connect(); c1.autocommit=False
as_service('SELECT public.heartbeat_online_game(%s,%s)',(gid,ids[1]),c1)
started=threading.Event()
def claim():
    started.set()
    return as_service('SELECT public.claim_opponent_disconnect(%s,%s,0)',(gid,ids[0]))
with ThreadPoolExecutor(max_workers=1) as pool:
    future=pool.submit(claim); started.wait(); c1.commit(); result=future.result()
c1.close()
assert result['reason']=='opponent_alive' and result['remaining_ms']>0 and result['applied'] is False
assert sql('SELECT state_version,updated_at FROM public.online_games WHERE id=%s',(gid,))[0]==before
# Recheck again after a long period with no board move but a fresh heartbeat.
result=as_service('SELECT public.claim_opponent_disconnect(%s,%s,0)',(gid,ids[0]))
assert result['reason']=='opponent_alive'
# But a truly absent rival loses, once.
sql("UPDATE public.online_game_presence SET last_seen_at=now()-interval '130 seconds' WHERE game_id=%s AND user_id=%s",(gid,ids[1]))
r1=as_service('SELECT public.claim_opponent_disconnect(%s,%s,0)',(gid,ids[0]))
r2=as_service('SELECT public.claim_opponent_disconnect(%s,%s,0)',(gid,ids[0]))
assert r1['applied'] and not r2['applied']
assert scalar('SELECT sum(games_played) FROM public.player_stats')==2
print('SQL 6 OK: concurrent heartbeat prevents false loss; genuine disconnect closes once')

# Both closings are concurrent. One writes the match and both statistics in its
# transaction; the other sees it finished and does not increment again.
reset(); ids=users(); gid=game(ids)
results=concurrent([lambda: finish(gid),lambda: finish(gid)])
assert sum(r['applied'] for r in results)==1
assert scalar('SELECT stats_applied_at IS NOT NULL FROM public.online_games WHERE id=%s',(gid,))
assert sql('SELECT wins,losses,draws,games_played,total_score FROM public.player_stats WHERE user_id=%s',(ids[0],))[0]==(1,0,0,1,3)
assert sql('SELECT wins,losses,draws,games_played,total_score FROM public.player_stats WHERE user_id=%s',(ids[1],))[0]==(0,1,0,1,2)
print('SQL 7 OK: concurrent closures increment both players exactly once')

reset(); ids=users(); gid=game(ids)
assert finish(gid,None,draw=True)['applied']
assert sql('SELECT wins,losses,draws,games_played FROM public.player_stats ORDER BY user_id')==[(0,0,1,1),(0,0,1,1)]
reset(); ids=users(); gid=game(ids)
try:
    as_service('SELECT public.finish_online_game(%s,1,false,%s,99,2,NULL,0)',(gid,Json(state(1))))
    raise AssertionError('accepted forged score')
except psycopg2.errors.RaiseException:
    pass
assert scalar('SELECT status FROM public.online_games WHERE id=%s',(gid,))=='active'
assert scalar('SELECT sum(games_played) FROM public.player_stats')==0
assert finish(gid,1,version=99)['stale']
print('SQL 8 OK: draws count once; inconsistent scores and stale closure cannot write')

# A lease that expired can be cleaned, but a completed match or a valid setup
# lease remains. No polling job or recurring schedule is used.
reset(); ids=users(); matchmake(ids[0]); found=matchmake(ids[1],'kiwi'); gid=found['game']['id']
sql("UPDATE public.online_games SET init_expires_at=now()-interval '1 second' WHERE id=%s",(gid,))
matchmake(ids[0])
assert scalar('SELECT count(*) FROM public.online_games WHERE id=%s',(gid,))==0
found=matchmake(ids[1],'kiwi'); gid=found['game']['id']
matchmake(ids[0])
assert scalar('SELECT count(*) FROM public.online_games WHERE id=%s',(gid,))==1
as_service('SELECT public.initialize_online_game(%s,%s,%s)',(gid,found['init_token'],Json(state())))
matchmake(ids[0])
assert scalar('SELECT count(*) FROM public.online_games WHERE id=%s',(gid,))==1
# Clock uses the database elapsed time and ignores a future start (opening countdown).
clock=as_service('SELECT public.read_online_game(%s)',(gid,))
assert clock['elapsed_ms']==0
sql("UPDATE public.online_games SET turn_started_at=now()-interval '12 seconds' WHERE id=%s",(gid,))
clock=as_service('SELECT public.read_online_game(%s)',(gid,))
assert 12000<=clock['elapsed_ms']<14000
print('SQL 9 OK: abandoned lease only is cleaned; turn elapsed time uses database clock')
reset()

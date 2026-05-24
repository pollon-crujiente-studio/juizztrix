REVOKE EXECUTE ON FUNCTION public.protect_online_game_identity() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.protect_online_game_identity() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_online_game_identity() FROM anon;
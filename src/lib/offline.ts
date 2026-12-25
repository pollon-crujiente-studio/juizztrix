import fruitAtlas from "@/assets/juizztrix-wet-fruits.webp.asset.json";
import specialAtlas from "@/assets/juizztrix-special-fruits.webp.asset.json";
import glassAsset from "@/assets/juizztrix-tumbler.webp.asset.json";
import strawAsset from "@/assets/juizztrix-paper-straw.webp.asset.json";
/**
 * Playing without a connection. This is the only place that registers the
 * service worker (`/sw.js`, generated at build time by vite-plugin-pwa).
 *
 * It never registers in development, inside another page (the editor
 * preview) or on a Lovable preview address, and removes a worker left there,
 * because a worker keeps serving an old copy of the app after the code
 * changes. Opening any page with `?sw=off` switches it off on that device.
 *
 * Once the worker is running, the music and the scenario backgrounds are
 * copied to the device in the background so local and CPU matches look and
 * sound the same offline. Online matches always need a connection.
 */
import introMusicUrl from "@/assets/Fruitrix_Welcome_Splash.mp3";
import { MUSIC_PAIRS } from "@/components/game/matchMusic";
import { allSceneImages } from "@/lib/scenarios";

const SW_URL = "/sw.js";
/** Must match the cache name of the media rule in vite.config.ts. */
const MEDIA_CACHE = "juizztrix-media";

const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const PROJECT_DEV_LABEL = /^project--[a-z0-9-]+-dev$/;
const LOVABLE_APP_DOMAINS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const PREVIEW_ONLY_DOMAINS = ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"];

export function isPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  if (LOVABLE_APP_DOMAINS.some((d) => host.endsWith(d))) {
    if (PREVIEW_LABEL.test(label) || PROJECT_DEV_LABEL.test(label)) return true;
  }
  return PREVIEW_ONLY_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

function isEmbedded(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function offlineAllowedHere(): boolean {
  if (!import.meta.env.PROD) return false;
  if (isEmbedded()) return false;
  if (isPreviewHost(window.location.hostname)) return false;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return false;
  return true;
}

async function removeAppWorker(): Promise<void> {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.allSettled(
    regs
      .filter((reg) => {
        const worker = reg.active ?? reg.waiting ?? reg.installing;
        return worker ? new URL(worker.scriptURL).pathname === SW_URL : false;
      })
      .map((reg) => reg.unregister()),
  );
}

/** Keeps the page the player is on, so it opens without a connection. */
async function keepCurrentPage(registration: ServiceWorkerRegistration): Promise<void> {
  const cache = await caches.open(`workbox-runtime-${registration.scope}`);
  const path = window.location.pathname;
  if (!(await cache.match(path))) await cache.add(path);
}

/** Copies music and backgrounds to the device, one file at a time. */
async function keepMedia(): Promise<void> {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  const urls = [
    fruitAtlas.url,
    specialAtlas.url,
    glassAsset.url,
    strawAsset.url,
    ...allSceneImages(),
    introMusicUrl,
    ...MUSIC_PAIRS.flatMap((pair) => [pair.day, pair.night]),
  ];
  const cache = await caches.open(MEDIA_CACHE);
  for (const url of urls) {
    try {
      if (!(await cache.match(url))) await cache.add(url);
    } catch {
      // No connection or no room left: the game plays on without this file.
    }
  }
}

let started = false;

export async function startOfflineSupport(): Promise<void> {
  if (started || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  started = true;
  try {
    if (!offlineAllowedHere()) {
      await removeAppWorker();
      return;
    }
    await navigator.serviceWorker.register(SW_URL, { scope: "/" });
    const registration = await navigator.serviceWorker.ready;
    await keepCurrentPage(registration).catch(() => {});
    await keepMedia();
  } catch {
    // The game works as a normal web page when the worker cannot start.
  }
}

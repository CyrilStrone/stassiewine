const RELOAD_GUARD_KEY = 'sw-stale-chunk-reload-at';
const RELOAD_COOLDOWN_MS = 15_000;

const CHUNK_ERROR_PATTERNS = [
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'importing a module script failed',
  'is not a valid javascript mime type',
  'loading chunk',
  'chunkloaderror',
];

/**
 * После деплоя старый таб может попытаться загрузить уже удалённый хешированный чанк.
 * Такую ошибку нельзя показывать пользователю — нужно один раз перезагрузить страницу
 * и получить свежий index.html с актуальными ассетами.
 */
export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? '');
  const lower = message.toLowerCase();
  return CHUNK_ERROR_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function reloadForStaleChunk(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) ?? '0');
    if (Number.isFinite(last) && Date.now() - last < RELOAD_COOLDOWN_MS) return false;
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    const guardedWindow = window as Window & { __swChunkReloading?: boolean };
    if (guardedWindow.__swChunkReloading) return false;
    guardedWindow.__swChunkReloading = true;
  }
  window.location.reload();
  return true;
}

export function reloadPage(): void {
  try {
    window.sessionStorage.removeItem(RELOAD_GUARD_KEY);
  } catch {
    // ignore storage access errors
  }
  window.location.reload();
}

export function installStaleChunkReload(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    reloadForStaleChunk();
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (!isStaleChunkError(event.reason)) return;
    event.preventDefault();
    reloadForStaleChunk();
  });
  window.addEventListener('error', (event) => {
    if (!isStaleChunkError(event.error ?? event.message)) return;
    reloadForStaleChunk();
  });
}

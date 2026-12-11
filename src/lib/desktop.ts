/**
 * Bridge to the desktop app. In a normal browser these return false and the
 * page falls back to a download.
 */
interface DesktopBridge {
  saveFile(input: {
    name: string;
    bytes: Uint8Array;
    modified?: number;
    accessed?: number;
  }): Promise<{ saved: boolean; path?: string; error?: string }>;
}

function bridge(): DesktopBridge | undefined {
  return (globalThis as unknown as { zipizyDesktop?: DesktopBridge }).zipizyDesktop;
}

export function isDesktop(): boolean {
  return !!bridge();
}

/**
 * Save through the desktop app's Save dialog, optionally setting the file's
 * "Date modified" (and "Date accessed") on disk. Returns null outside the app.
 */
export async function desktopSave(
  data: Blob | Uint8Array,
  name: string,
  dates?: { modified?: Date | null; accessed?: Date | null },
) {
  const api = bridge();
  if (!api) return null;
  const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;
  return api.saveFile({
    name,
    bytes,
    modified: dates?.modified?.getTime(),
    accessed: dates?.accessed?.getTime(),
  });
}

/**
 * Files shared to the installed web app arrive at the service worker, which
 * stores them here until the chosen tool picks them up.
 */
const DB_NAME = "zipizy-share";
const STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function peekSharedFiles(): Promise<File[]> {
  if (!("indexedDB" in self)) return [];
  try {
    const db = await open();
    return await new Promise<File[]>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get("pending");
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function takeSharedFiles(): Promise<File[]> {
  const files = await peekSharedFiles();
  if (!files.length) return files;
  try {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete("pending");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* The files were read; leaving them stored is harmless. */
  }
  return files;
}

/** Favourites and recently used tools, kept in this browser only. */

const FAV_KEY = "zipizy-favourites";
const RECENT_KEY = "zipizy-recent";
const RECENT_LIMIT = 8;

function read(key: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function write(key: string, value: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage can be full or disabled; preferences are optional. */
  }
  window.dispatchEvent(new CustomEvent("zipizy:prefs"));
}

export function getFavourites(): string[] {
  return read(FAV_KEY);
}

export function isFavourite(id: string): boolean {
  return getFavourites().includes(id);
}

export function toggleFavourite(id: string): boolean {
  const list = getFavourites();
  const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
  write(FAV_KEY, next);
  return next.includes(id);
}

export function getRecent(): string[] {
  return read(RECENT_KEY);
}

export function addRecent(id: string) {
  const next = [id, ...getRecent().filter((x) => x !== id)].slice(0, RECENT_LIMIT);
  write(RECENT_KEY, next);
}

/** Lowercase, accent-free text for matching. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export interface Searchable {
  id: string;
  name: string;
  description: string;
  keywords: string[];
  categoryName: string;
}

/**
 * Score a tool against a query: every word must appear somewhere; matches at
 * the start of the name rank highest. Returns -1 for no match.
 */
export function scoreTool(tool: Searchable, query: string): number {
  const q = normalize(query.trim());
  if (!q) return 0;
  const name = normalize(tool.name);
  const hay = normalize(
    [tool.name, tool.description, tool.categoryName, ...tool.keywords].join(" "),
  );
  const words = q.split(/\s+/);
  if (!words.every((w) => hay.includes(w))) return -1;
  let score = 1;
  if (name.startsWith(q)) score += 100;
  else if (name.includes(q)) score += 50;
  for (const w of words) {
    if (name.split(/\s+/).some((part) => part.startsWith(w))) score += 10;
    if (tool.keywords.some((k) => normalize(k).startsWith(w))) score += 5;
  }
  return score;
}

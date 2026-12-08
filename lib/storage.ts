// Small things this browser remembers between visits (your last theme, strips you started).
// Wrapped in try/catch because some browsers block storage — the app must still work then.

export function remember(key: string, value: string) {
  try { localStorage.setItem(`booth-${key}`, value); } catch { /* ignore */ }
}

export function recall(key: string): string | null {
  try { return localStorage.getItem(`booth-${key}`); } catch { return null; }
}

/** Remember that YOU started this strip, so opening your own link shows "waiting", not "your turn". */
export function rememberMine(id: string) {
  const mine = (recall("mine") ?? "").split(",").filter(Boolean);
  mine.push(id);
  remember("mine", mine.slice(-50).join(","));
}

export const isMine = (id: string) => (recall("mine") ?? "").split(",").includes(id);

/** Today's date like "08 Dec 2026". */
export const today = () =>
  new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

/** Today's date like "20261208", for file names. */
export function stamp() {
  const d = new Date();
  const two = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

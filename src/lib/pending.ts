// A rating made before joining. It lives in this browser until the account exists.
const KEY = "rmf-pending-rating";
export type Pending = { id: string; username: string; score: number };

export function holdRating(p: Pending) {
  localStorage.setItem(KEY, JSON.stringify(p));
}
export function takeRating(): Pending | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    localStorage.removeItem(KEY);
    return p;
  } catch {
    return null;
  }
}

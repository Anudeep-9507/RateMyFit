// The one idea behind the look: the interface is monochrome, and colour only
// ever means a score. Each score has its own colour and its own build, from a
// skinny 1 to a wide, heavy 10.
export const SCORE_COLORS = [
  "#7d9bff", "#8f92ff", "#a28aff", "#b684ff", "#ca7ffb",
  "#e07bea", "#f57bd0", "#ff82ae", "#ff958a", "#ffb35c",
] as const;

export function scoreColor(score: number) {
  return SCORE_COLORS[Math.min(9, Math.max(0, Math.round(score) - 1))];
}

export function scoreBuild(score: number) {
  const t = Math.min(1, Math.max(0, (score - 1) / 9));
  return `"wdth" ${Math.round(50 + 100 * t)}, "wght" ${Math.round(250 + 650 * t)}`;
}

export const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export const MILESTONES = [5, 10, 25, 50, 100, 250, 500, 1000, 5000];

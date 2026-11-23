/** Fordeler udvalgene på de første 35 sider i aftensmadskategorien. */
export const INSPIRATION_BATCHES = 140;

export function randomBatch(previous: number | null, random = Math.random): number {
  if (previous === null) return Math.floor(random() * INSPIRATION_BATCHES);
  const offset = 1 + Math.floor(random() * (INSPIRATION_BATCHES - 1));
  return (previous + offset) % INSPIRATION_BATCHES;
}

export function randomUnseenBatch(seen: number[], random = Math.random): number | null {
  const available = Array.from({ length: INSPIRATION_BATCHES }, (_, batch) => batch).filter(batch => !seen.includes(batch));
  return available.length ? available[Math.floor(random() * available.length)] : null;
}

export function excludePrevious<T extends { id: string }>(recipes: T[], previous: T[]): T[] {
  const ids = new Set(previous.map(recipe => recipe.id));
  return recipes.filter(recipe => !ids.has(recipe.id));
}

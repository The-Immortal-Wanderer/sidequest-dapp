export const HUNTER_BASE_XP = 100; // per completed quest
export const HUNTER_BONUS_CAP = 400; // + 1 XP per 0.001 ETH of reward, capped
export const POSTER_POST_XP = 10; // per quest posted that was not cancelled
export const POSTER_COMPLETED_XP = 30; // per posted quest that got completed

const WEI_PER_BONUS_XP = 10n ** 15n; // 0.001 ETH

/** XP earned by the hunter for completing a quest with the given reward (wei). */
export function questXp(rewardWei: string): number {
  const bonus = BigInt(rewardWei) / WEI_PER_BONUS_XP;
  const capped = bonus > BigInt(HUNTER_BONUS_CAP) ? HUNTER_BONUS_CAP : Number(bonus);
  return HUNTER_BASE_XP + capped;
}

/** Total XP required to reach a level: 50 * L * (L - 1). L1 = 0, L2 = 100, L3 = 300, ... */
export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

/** Level for a total XP amount (level >= 1), with progress toward the next level. */
export function levelFor(xp: number): { level: number; floorXp: number; nextXp: number; progress: number } {
  // Largest L with 50 * L * (L - 1) <= xp, via the quadratic formula then corrected for float error.
  let level = Math.max(1, Math.floor((50 + Math.sqrt(2500 + 200 * xp)) / 100));
  while (level > 1 && xpForLevel(level) > xp) level -= 1;
  while (xpForLevel(level + 1) <= xp) level += 1;

  const floorXp = xpForLevel(level);
  const nextXp = xpForLevel(level + 1);
  const progress = (xp - floorXp) / (nextXp - floorXp);
  return { level, floorXp, nextXp, progress };
}

export function rankTitle(level: number): string {
  if (level <= 1) return "Wanderer";
  if (level <= 3) return "Apprentice";
  if (level <= 5) return "Adventurer";
  if (level <= 7) return "Veteran";
  if (level <= 9) return "Champion";
  return "Legend";
}

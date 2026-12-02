// Client-side preview of the XP a quest is worth (mirrors backend/src/game/xp.ts questXp; the backend is the authority).
export function questXpPreview(rewardWei: bigint): number {
  const bonus = rewardWei / 10n ** 15n;
  return 100 + Number(bonus > 400n ? 400n : bonus);
}

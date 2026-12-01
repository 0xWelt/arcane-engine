/** Shown beside the text source. Not part of the pasteable record. */
export const IMAGE_CREDIT =
  "牌面图是 Pamela Colman Smith 绘、1910 年 Rider 出版的 Rider-Waite-Smith 原画，公有领域。扫描取自维基共享资源「RWS Tarot 1910」（扫描自 1910 年 Pamela-A 牌组），此处只缩小以便放在桌上。牌背是本仓库自绘，不是任何出版牌背。";

export function cardArtUrl(id: string): string {
  return `${import.meta.env.BASE_URL}tarot/rws/${id}.jpg`;
}

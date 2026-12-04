/** Shown beside the text source. Not part of the pasteable record. */
export const IMAGE_CREDIT =
  '牌面图是 Pamela Colman Smith 绘、1910 年 Rider 出版的 Rider-Waite-Smith 原画，公有领域。扫描取自维基共享资源「RWS Tarot 1910」（扫描自 1910 年 Pamela-A 牌组），此处按桌上的尺寸压缩，便于整张一次显示。牌背是本仓库自绘。';

/** Display width of the compressed scans. Height varies slightly by card. */
export const CARD_ART_WIDTH = 480;

export function cardArtUrl(id: string): string {
  return `${import.meta.env.BASE_URL}tarot/rws/${id}.jpg`;
}

/** Resolve the full bitmap before the desk reveals the face. */
export function preloadCardArt(id: string): Promise<void> {
  const img = new Image();
  img.decoding = 'sync';
  img.src = cardArtUrl(id);
  if (typeof img.decode === 'function') {
    return img.decode().then(
      () => undefined,
      () => undefined,
    );
  }
  return new Promise((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => resolve();
  });
}

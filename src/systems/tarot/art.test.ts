import { existsSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { IMAGE_CREDIT } from "./art.ts";
import { CARDS } from "./catalog.ts";

describe("塔罗牌面", () => {
  it("七十八张都有公有领域扫描", () => {
    expect(CARDS).toHaveLength(78);
    for (const card of CARDS) {
      expect(existsSync(`public/tarot/rws/${card.id}.jpg`), card.id).toBe(true);
    }
  });

  it("图注只说明出处，不写断语", () => {
    expect(IMAGE_CREDIT).toContain("公有领域");
    expect(IMAGE_CREDIT).toContain("Pamela Colman Smith");
    expect(IMAGE_CREDIT).toContain("牌背是本仓库自绘");
    expect(IMAGE_CREDIT).not.toContain("吉");
  });
});

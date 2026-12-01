import { describe, expect, it } from "vite-plus/test";
import { PAGES_BASE, siteBase } from "./siteBase.ts";

describe("site base", () => {
  it("keeps the dev server at / and the production build on Pages", () => {
    expect(siteBase("serve", "development")).toBe("/");
    expect(siteBase("serve")).toBe("/");
    expect(siteBase("build", "production")).toBe(PAGES_BASE);
    expect(siteBase("build", "development")).toBe(PAGES_BASE);
    expect(siteBase("serve", "production")).toBe(PAGES_BASE);
  });
});

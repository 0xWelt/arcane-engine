import { describe, expect, it } from "vite-plus/test";
import { PAGES_BASE } from "../siteBase.ts";
import { appHref, parseRoute, stageName } from "./route.ts";

describe("desk routes", () => {
  it("maps the foyer and each system, including the Pages base", () => {
    expect(parseRoute("/", "/")).toEqual({ kind: "foyer" });
    expect(parseRoute("/zhouyi", "/")).toEqual({ kind: "system", id: "zhouyi" });
    expect(parseRoute("/tarot/", "/")).toEqual({ kind: "system", id: "tarot" });
    expect(parseRoute("/no-such-room", "/")).toEqual({ kind: "missing" });
    expect(parseRoute(`${PAGES_BASE}`, PAGES_BASE)).toEqual({ kind: "foyer" });
    expect(parseRoute(`${PAGES_BASE}zhouyi`, PAGES_BASE)).toEqual({ kind: "system", id: "zhouyi" });
    expect(parseRoute(`${PAGES_BASE}tarot`, PAGES_BASE)).toEqual({ kind: "system", id: "tarot" });
    expect(parseRoute(`${PAGES_BASE}notes`, PAGES_BASE)).toEqual({ kind: "missing" });
  });

  it("builds shareable hrefs and stage names", () => {
    expect(appHref("/", "/")).toBe("/");
    expect(appHref("zhouyi", "/")).toBe("/zhouyi");
    expect(appHref("/tarot", PAGES_BASE)).toBe("/arcane-engine/tarot");
    expect(appHref("/", PAGES_BASE)).toBe("/arcane-engine/");
    expect(stageName({ kind: "foyer" })).toBe("foyer");
    expect(stageName({ kind: "missing" })).toBe("foyer");
    expect(stageName({ kind: "system", id: "tarot" })).toBe("tarot");
  });
});

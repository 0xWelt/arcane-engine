import type { DivinationSystem } from "../types.ts";
import { ZhouyiCast } from "./CastPanel.tsx";
import { ZhouyiResult } from "./ResultView.tsx";

export const zhouyiSystem: DivinationSystem = {
  id: "zhouyi",
  name: "周易",
  summary:
    "三钱法为默认，也可手录铜钱，或用两数起一爻。当读哪几句，按朱熹《考变占》。引擎不写断语。",
  room: { ornament: "seal" },
  Cast: ZhouyiCast,
  Result: ZhouyiResult,
};

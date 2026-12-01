import type { DivinationSystem } from "../types.ts";
import { ZhouyiCast } from "./CastPanel.tsx";
import { ZhouyiResult } from "./ResultView.tsx";

export const zhouyiSystem: DivinationSystem = {
  id: "zhouyi",
  name: "周易",
  summary: "源自《周易》，以卦爻占问的中国经典。用于就一件事情起卦，对照卦辞与爻辞。",
  room: { ornament: "seal" },
  Cast: ZhouyiCast,
  Result: ZhouyiResult,
};

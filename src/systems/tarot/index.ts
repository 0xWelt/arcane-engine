import type { DivinationSystem } from "../types.ts";
import { TarotCast } from "./CastPanel.tsx";
import { TarotResult } from "./ResultView.tsx";

export const tarotSystem: DivinationSystem = {
  id: "tarot",
  name: "塔罗",
  summary: "标准七十八张牌。默认三张（过去／现在／未来），可改单张，默认可出逆位。引擎不写断语。",
  room: { ornament: "card" },
  Cast: TarotCast,
  Result: TarotResult,
};

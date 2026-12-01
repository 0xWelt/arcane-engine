import type { LineValue } from "./engine.ts";

function isYangValue(value: LineValue): boolean {
  return value === 7 || value === 9;
}

export function HexFigure({
  bits = "",
  values,
  label,
  guides = false,
}: {
  bits?: string;
  /** Bottom line first. Null slots are empty guides. */
  values?: readonly (LineValue | null)[];
  label: string;
  /** Keep six places, with 初爻 at the bottom, while the cast is still growing. */
  guides?: boolean;
}) {
  const slots = guides ? 6 : Math.max(bits.length, values?.length ?? 0);
  return (
    <figure className="hex-figure">
      <svg viewBox="0 0 188 214" role="img" aria-label={label}>
        <rect className="ink-sheet" x="2" y="2" width="154" height="210" rx="3" />
        {Array.from({ length: slots }, (_, index) => {
          const value = values?.[index] ?? null;
          const bit = bits[index];
          const known = value != null || bit === "0" || bit === "1";
          const y = 16 + (5 - index) * 33;
          if (!known) {
            return (
              <rect key={index} className="ink-guide" x="18" y={y} width="116" height="12" rx="2" />
            );
          }
          const yang = value != null ? isYangValue(value) : bit === "1";
          const mark = value === 9 ? "□" : value === 6 ? "×" : "";
          return (
            <g key={index}>
              {yang ? (
                <rect className="ink-line" x="18" y={y} width="116" height="14" rx="2" />
              ) : (
                <>
                  <rect className="ink-line" x="18" y={y} width="50" height="14" rx="2" />
                  <rect className="ink-line" x="84" y={y} width="50" height="14" rx="2" />
                </>
              )}
              {value === 9 ? (
                <rect className="ink-move" x="64" y={y - 2} width="18" height="18" rx="1" />
              ) : null}
              {value === 6 ? (
                <path className="ink-move" d={`M66 ${y + 1} l16 12 M82 ${y + 1} l-16 12`} />
              ) : null}
              {mark ? (
                <text x="156" y={y + 13} className="hex-mark">
                  {mark}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <figcaption>
        <span>上</span>
        <span>初</span>
      </figcaption>
    </figure>
  );
}

import type { LineValue } from "./engine.ts";

export function HexFigure({
  bits,
  values,
  label,
}: {
  bits: string;
  /** When set, old yang is marked □ and old yin ×. Bottom line first. */
  values?: readonly LineValue[];
  label: string;
}) {
  const rows = [...bits].map((bit, index) => ({ bit, index })).reverse();
  return (
    <figure className="hex-figure">
      <svg viewBox="0 0 148 176" role="img" aria-label={label}>
        {rows.map(({ bit, index }, row) => {
          const y = 8 + row * 28;
          const value = values?.[index];
          const mark = value === 9 ? "□" : value === 6 ? "×" : "";
          return (
            <g key={index}>
              {bit === "1" ? (
                <rect x="4" y={y} width="112" height="12" rx="1" />
              ) : (
                <>
                  <rect x="4" y={y} width="48" height="12" rx="1" />
                  <rect x="68" y={y} width="48" height="12" rx="1" />
                </>
              )}
              {mark ? (
                <text x="128" y={y + 11} className="hex-mark">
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

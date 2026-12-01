import { useId } from "react";
import { LINE_POSITIONS, VALUE_NAME, isMoving, type CoinFace, type LineValue } from "./engine.ts";

export function CashCoin({
  face,
  spinning = false,
  small = false,
  decorative = false,
  label,
}: {
  face: CoinFace | null;
  spinning?: boolean;
  small?: boolean;
  /** Inside a control that already names the coin. */
  decorative?: boolean;
  label?: string;
}) {
  const raw = useId().replace(/:/g, "");
  const spoken =
    label ?? (spinning ? "钱在转" : face === "back" ? "背" : face === "character" ? "字" : "钱");
  const size = small ? "cash is-small" : "cash";
  return (
    <span
      className={spinning ? `${size} is-spinning` : size}
      {...(decorative ? {} : { role: "img" as const, "aria-label": spoken })}
    >
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <defs>
          <radialGradient id={`${raw}-metal`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#f3deaa" />
            <stop offset="45%" stopColor="#d4a24a" />
            <stop offset="100%" stopColor="#8a5a22" />
          </radialGradient>
        </defs>
        <circle cx="40" cy="40" r="37" fill="#6b4318" />
        <circle cx="40" cy="40" r="33" fill={`url(#${raw}-metal)`} />
        <circle cx="40" cy="40" r="33" fill="none" stroke="#f6e7bf" strokeWidth="1.4" />
        {face === "back" ? (
          <circle cx="40" cy="40" r="22" fill="none" stroke="#7a4e1c" strokeWidth="1.2" />
        ) : null}
        {face === "character" ? (
          <g className="cash-script" fill="#4a2c10">
            <text x="40" y="22" textAnchor="middle" fontSize="13">
              有
            </text>
            <text x="40" y="70" textAnchor="middle" fontSize="13">
              字
            </text>
          </g>
        ) : null}
        <rect x="31" y="31" width="18" height="18" rx="1" fill="#2a1810" />
        <rect
          x="31"
          y="31"
          width="18"
          height="18"
          rx="1"
          fill="none"
          stroke="#f0d9a0"
          strokeWidth="0.8"
        />
      </svg>
    </span>
  );
}

export function ThrowLog({
  faces,
  values,
}: {
  faces: readonly (readonly CoinFace[])[];
  values: readonly LineValue[];
}) {
  if (values.length === 0) return null;
  return (
    <ol className="throw-log">
      {values.map((value, index) => (
        <li key={LINE_POSITIONS[index]}>
          <span>{LINE_POSITIONS[index]}</span>
          <span className="throw-coins">
            {(faces[index] ?? []).map((face, coin) => (
              <CashCoin key={coin} face={face} small />
            ))}
          </span>
          <span>
            {VALUE_NAME[value]} {value}
          </span>
          <span className={isMoving(value) ? "is-moving" : ""}>
            {isMoving(value) ? "动" : "静"}
          </span>
        </li>
      ))}
    </ol>
  );
}

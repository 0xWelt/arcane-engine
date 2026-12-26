import { useId } from 'react';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import type { CoinFace } from './engine.ts';

function CoinFaceArt({ face, raw }: { face: CoinFace; raw: string }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true">
      <defs>
        <radialGradient id={`${raw}-metal`} cx="32%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#ffe7a3" />
          <stop offset="28%" stopColor="#c18b48" />
          <stop offset="62%" stopColor="#94602b" />
          <stop offset="100%" stopColor="#5e4129" />
        </radialGradient>
        <linearGradient id={`${raw}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8e6bc" />
          <stop offset="42%" stopColor="#8d5a22" />
          <stop offset="100%" stopColor="#3c220e" />
        </linearGradient>
        <clipPath id={`${raw}-disc`}>
          <path
            clipRule="evenodd"
            d="M40 2a38 38 0 1 1 0 76a38 38 0 1 1 0-76Z M32.4 32.4h15.2v15.2H32.4Z"
          />
        </clipPath>
        <linearGradient id={`${raw}-glint`} x1="0" y1="0" x2=".9" y2=".7">
          <stop stopColor="#fff1af" stopOpacity=".4" />
          <stop offset=".38" stopColor="#fff1af" stopOpacity="0" />
          <stop offset=".67" stopColor="#281904" stopOpacity="0" />
          <stop offset="1" stopColor="#281904" stopOpacity=".45" />
        </linearGradient>
        <filter id={`${raw}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.32" />
          </feComponentTransfer>
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      </defs>
      <g clipPath={`url(#${raw}-disc)`}>
        <circle cx="40" cy="40" r="38" fill={`url(#${raw}-rim)`} />
        <circle cx="40" cy="40" r="33.4" fill={`url(#${raw}-metal)`} />
        <circle cx="40" cy="40" r="33.4" filter={`url(#${raw}-grain)`} />
        <circle cx="40" cy="40" r="33.4" fill="none" stroke="#f6e4b6" strokeWidth="1.15" />
        <circle cx="40" cy="40" r="30.4" fill="none" stroke="#6b4018" strokeWidth="0.7" />
        <circle
          cx="40"
          cy="40"
          r="36"
          fill="none"
          stroke="#ffe49e"
          strokeWidth="1.6"
          strokeDasharray="0.35 1.5"
        />
        <rect x="30" y="30" width="20" height="20" stroke="#523214" fill="none" strokeWidth="2" />
        <rect x="30" y="29" width="20" height="20" stroke="#ffdc94" fill="none" strokeWidth="1" />
        {face === 'back' ? (
          <circle cx="40" cy="40" r="16.5" fill="none" stroke="#7a4e1c" strokeWidth="0.9" />
        ) : (
          <g className="cash-script" fill="#3c2410">
            <text x="40" y="26" textAnchor="middle" fontSize="14" fontWeight="700">
              開
            </text>
            <text x="40" y="66" textAnchor="middle" fontSize="14" fontWeight="700">
              元
            </text>
            <text x="61" y="44.5" textAnchor="middle" fontSize="14" fontWeight="700">
              通
            </text>
            <text x="19" y="44.5" textAnchor="middle" fontSize="14" fontWeight="700">
              寶
            </text>
          </g>
        )}
        <circle cx="40" cy="40" r="38" fill={`url(#${raw}-glint)`} />
      </g>
      <rect
        x="32.4"
        y="32.4"
        width="15.2"
        height="15.2"
        rx="0.6"
        fill="none"
        stroke="#efd7a0"
        strokeWidth="0.85"
      />
    </svg>
  );
}

export function CashCoin({
  face,
  tossing = false,
  decorative = false,
  label,
}: {
  face: CoinFace | null;
  tossing?: boolean;

  /** Inside a control that already names the coin. */
  decorative?: boolean;
  label?: string;
}) {
  const raw = useId().replace(/:/g, '');
  const copy = deskCopy(useLocale());
  const land: CoinFace = face ?? 'character';
  const spoken =
    label ??
    (tossing
      ? copy.coinSpinning
      : land === 'back'
        ? copy.back
        : land === 'character'
          ? copy.character
          : copy.coin);
  return (
    <span
      className={tossing ? 'cash is-tossing' : 'cash'}
      data-land={land}
      {...(decorative ? {} : { role: 'img' as const, 'aria-label': spoken })}
    >
      <span className="cash-shadow" />
      <span className="cash-disc">
        {[-2, -1, 0, 1, 2].map((depth) => (
          <i key={depth} style={{ transform: 'translateZ(' + depth + 'px)' }} />
        ))}
        <span className="cash-side cash-character">
          <CoinFaceArt face="character" raw={`${raw}f`} />
        </span>
        <span className="cash-side cash-back">
          <CoinFaceArt face="back" raw={`${raw}b`} />
        </span>
      </span>
    </span>
  );
}

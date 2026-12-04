import { useId } from 'react';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { LINE_PLACES, VALUE_EN } from '../../i18n/glossary.ts';
import { LINE_POSITIONS, VALUE_NAME, isMoving, type CoinFace, type LineValue } from './engine.ts';

function CoinFaceArt({ face, raw, grain }: { face: CoinFace; raw: string; grain: boolean }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true">
      <defs>
        <radialGradient id={`${raw}-metal`} cx="32%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#fff0c8" />
          <stop offset="28%" stopColor="#e4b65c" />
          <stop offset="62%" stopColor="#a56b2c" />
          <stop offset="100%" stopColor="#5a3614" />
        </radialGradient>
        <linearGradient id={`${raw}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8e6bc" />
          <stop offset="42%" stopColor="#8d5a22" />
          <stop offset="100%" stopColor="#3c220e" />
        </linearGradient>
        <mask id={`${raw}-hole`}>
          <rect width="80" height="80" fill="white" />
          <rect x="32.4" y="32.4" width="15.2" height="15.2" rx="0.6" fill="black" />
        </mask>
        {grain ? (
          <filter id={`${raw}-grain`}>
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.2" />
            </feComponentTransfer>
          </filter>
        ) : null}
      </defs>
      <g mask={`url(#${raw}-hole)`}>
        <circle cx="40" cy="40" r="38" fill={`url(#${raw}-rim)`} />
        <circle cx="40" cy="40" r="33.4" fill={`url(#${raw}-metal)`} />
        {grain ? <circle cx="40" cy="40" r="33.4" filter={`url(#${raw}-grain)`} /> : null}
        <circle cx="40" cy="40" r="33.4" fill="none" stroke="#f6e4b6" strokeWidth="1.15" />
        <circle cx="40" cy="40" r="30.4" fill="none" stroke="#6b4018" strokeWidth="0.7" />
        <ellipse cx="28" cy="24" rx="10" ry="6" fill="#fff4d4" opacity="0.28" />
        {face === 'back' ? (
          <circle cx="40" cy="40" r="16.5" fill="none" stroke="#7a4e1c" strokeWidth="0.9" />
        ) : (
          <g className="cash-script" fill="#3c2410">
            <text x="40" y="26.5" textAnchor="middle" fontSize="10">
              开
            </text>
            <text x="40" y="66.5" textAnchor="middle" fontSize="10">
              元
            </text>
            <text x="61" y="44.5" textAnchor="middle" fontSize="10">
              通
            </text>
            <text x="19" y="44.5" textAnchor="middle" fontSize="10">
              宝
            </text>
          </g>
        )}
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
  small = false,
  decorative = false,
  label,
}: {
  face: CoinFace | null;
  tossing?: boolean;
  small?: boolean;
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
  const size = small ? 'cash is-small' : 'cash';
  const motion = tossing && !small ? ' is-tossing' : '';

  if (small) {
    return (
      <span
        className={size}
        {...(decorative ? {} : { role: 'img' as const, 'aria-label': spoken })}
      >
        <CoinFaceArt face={land} raw={raw} grain={false} />
      </span>
    );
  }

  return (
    <span
      className={`${size}${motion}`}
      data-land={land}
      {...(decorative ? {} : { role: 'img' as const, 'aria-label': spoken })}
    >
      <span className="cash-disc">
        <span className="cash-side cash-character">
          <CoinFaceArt face="character" raw={`${raw}f`} grain />
        </span>
        <span className="cash-side cash-back">
          <CoinFaceArt face="back" raw={`${raw}b`} grain />
        </span>
      </span>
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
  const locale = useLocale();
  if (values.length === 0) return null;
  return (
    <ol className="throw-log">
      {values.map((value, index) => (
        <li key={LINE_POSITIONS[index]}>
          <span>{locale === 'en' ? LINE_PLACES[index].en : LINE_POSITIONS[index]}</span>
          <span className="throw-coins">
            {(faces[index] ?? []).map((face, coin) => (
              <CashCoin key={coin} face={face} small />
            ))}
          </span>
          <span>
            {locale === 'en' ? VALUE_EN[VALUE_NAME[value]] : VALUE_NAME[value]} {value}
          </span>
          <span className={isMoving(value) ? 'is-moving' : ''}>
            {isMoving(value)
              ? locale === 'en'
                ? 'moving'
                : '动'
              : locale === 'en'
                ? 'static'
                : '静'}
          </span>
        </li>
      ))}
    </ol>
  );
}

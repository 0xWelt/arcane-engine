import { memo, useId } from 'react';
import { flight, projectCoin } from './flight.ts';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import type { CoinFace } from './engine.ts';

const CoinFaceArt = memo(function CoinFaceArt({ face, raw }: { face: CoinFace; raw: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${raw}-metal`} cx="32%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#ffe6a5" />
          <stop offset="28%" stopColor="#c5914e" />
          <stop offset="62%" stopColor="#936132" />
          <stop offset="100%" stopColor="#415044" />
        </radialGradient>
        <linearGradient id={`${raw}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8e6bc" />
          <stop offset="18%" stopColor="#f2c982" />
          <stop offset="39%" stopColor="#9a6737" />
          <stop offset="52%" stopColor="#594332" />
          <stop offset="71%" stopColor="#9d7541" />
          <stop offset="85%" stopColor="#6f7560" />
          <stop offset="100%" stopColor="#563820" />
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
            <feFuncA type="linear" slope="0.26" />
          </feComponentTransfer>
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      </defs>
      <g clipPath={`url(#${raw}-disc)`}>
        <circle cx="40" cy="40" r="38" fill={`url(#${raw}-rim)`} />
        <circle cx="40" cy="40" r="33.4" fill={`url(#${raw}-metal)`} />
        <circle className="patina" cx="40" cy="40" r="33.4" filter={`url(#${raw}-grain)`} />
        <circle cx="40" cy="40" r="37.5" fill="none" stroke="#fbde9c" strokeWidth=".8" />
        <circle cx="40" cy="40.8" r="32.5" fill="none" stroke="#472714" strokeWidth="1.3" />
        <circle cx="40" cy="40" r="33.4" fill="none" stroke="#f6e4b6" strokeWidth="1.15" />
        <circle cx="40" cy="40" r="30.4" fill="none" stroke="#6b4018" strokeWidth="0.7" />
        <circle
          cx="40"
          cy="40"
          r="36"
          fill="none"
          stroke="#ffe49e"
          strokeWidth="2.6"
          strokeDasharray="0.28 1.3"
        />
        <rect x="30" y="30" width="20" height="20" stroke="#523214" fill="none" strokeWidth="2" />
        <rect x="30" y="29" width="20" height="20" stroke="#ffdc94" fill="none" strokeWidth="1" />
        {face === 'back' ? (
          <circle cx="40" cy="40" r="16.5" fill="none" stroke="#7a4e1c" strokeWidth="0.9" />
        ) : (
          <g className="cash-script" fill="#321f10">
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
    </g>
  );
});

// Project the far aperture back into the near face's coordinates. Only the
// two walls facing the lens are visible, clipped by the near square.
function Bore({ dx, dy, raw }: { dx: number; dy: number; raw: string }) {
  const x = Math.sign(dx) * -7.6;
  const y = Math.sign(dy) * -7.6;
  return (
    <g clipPath={`url(#${raw}-hole)`}>
      <polygon
        fill="#432916"
        points={`${x},-7.6 ${x},7.6 ${x + dx},${7.6 + dy} ${x + dx},${-7.6 + dy}`}
      />
      <polygon
        fill="#211e19"
        points={`-7.6,${y} 7.6,${y} ${7.6 + dx},${y + dy} ${-7.6 + dx},${y + dy}`}
      />
    </g>
  );
}

export function CashCoin({
  face,
  ms,
  from,
  lane,
  round,
  tossing,
  decorative,
  label,
}: {
  face: CoinFace;
  ms: number;
  from: CoinFace;
  lane: number;
  round: number;
  tossing: boolean;
  decorative: boolean;
  label?: string;
}) {
  const raw = useId().replace(/:/g, '');
  const copy = deskCopy(useLocale());
  const spoken =
    label ?? (tossing ? copy.coinSpinning : face === 'back' ? copy.back : copy.character);
  const p = projectCoin(flight(lane, round, from, face, ms));
  const h = p.thickness;
  const ry = 38 * p.scale;
  const bore = h / Math.max(0.01, p.scale);
  const gloss = Math.max(0, p.light) ** 12;
  const lightAngle = -p.angle - (p.roll * 180) / Math.PI;
  const edge = `M-38 0 a38 ${ry} 0 0 0 76 0 v${h} a38 ${ry} 0 0 1 -76 0Z`;
  return (
    <span
      className={tossing ? 'cash is-tossing' : 'cash'}
      data-land={face}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img' as const, 'aria-label': spoken })}
    >
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <defs>
          <clipPath id={raw + '-hole'}>
            <rect x="-7.6" y="-7.6" width="15.2" height="15.2" />
          </clipPath>
          <radialGradient id={raw + '-shadow'}>
            <stop stopColor="#02090c" stopOpacity=".38" />
            <stop offset=".62" stopColor="#02090c" stopOpacity=".84" />
            <stop offset="1" stopColor="#010711" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={raw + '-edge'}>
            <stop stopColor="#402c20" />
            <stop offset=".13" stopColor="#a77941" />
            <stop offset=".22" stopColor="#f0cb82" />
            <stop offset=".29" stopColor="#976332" />
            <stop offset=".5" stopColor="#65432a" />
            <stop offset=".71" stopColor="#3a281c" />
            <stop offset=".92" stopColor="#526055" />
            <stop offset="1" stopColor="#a06c3e" />
          </linearGradient>
          <linearGradient
            id={raw + '-shine'}
            x1="0"
            y1="0"
            x2="1"
            y2=".66"
            gradientTransform={`rotate(${lightAngle} .5 .5)`}
          >
            <stop stopColor="#fff1bd" />
            <stop offset=".36" stopColor="#fff4c8" stopOpacity=".42" />
            <stop offset=".64" stopColor="#fff4c8" stopOpacity="0" />
            <stop offset=".96" stopColor="#b4fff1" stopOpacity=".38" />
          </linearGradient>
        </defs>
        <ellipse
          cx={44 + p.x + p.altitude * 12}
          cy={44 + p.floor + p.altitude * 5}
          rx={50 + p.altitude * 8}
          ry={40 + p.altitude * 6}
          fill={`url(#${raw}-shadow)`}
          opacity={1 / (1 + 3 * p.altitude)}
        />
        <g
          transform={`translate(${40 + p.x} ${40 + p.y}) rotate(${p.angle}) translate(0 ${-h / 2})`}
        >
          <path d={edge} fill={`url(#${raw}-edge)`} stroke="#291c13" strokeWidth=".65" />
          <path
            d={`M-38 ${h * 0.8} a38 ${ry} 0 0 0 76 0`}
            fill="none"
            stroke="#ffdd97"
            strokeOpacity=".42"
            strokeWidth=".65"
          />
          <g transform={`scale(1 ${p.scale}) rotate(${(p.roll * 180) / Math.PI})`}>
            <Bore dx={Math.sin(p.roll) * bore} dy={Math.cos(p.roll) * bore} raw={raw} />
            <g transform="translate(-40 -40)">
              {(['character', 'back'] as const).map((side) => (
                <g key={side} display={p.face === side ? 'inline' : 'none'}>
                  <CoinFaceArt face={side} raw={raw + side} />
                </g>
              ))}
              <g clipPath={`url(#${raw + p.face}-disc)`}>
                <circle r="38" cx="40" cy="40" fill="#100e11" opacity={0.46 * (1 - p.light)} />
                <circle
                  r="38"
                  cx="40"
                  cy="40"
                  fill={`url(#${raw}-shine)`}
                  opacity={0.1 + gloss * 0.74}
                />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </span>
  );
}

import { isMoving, isYang, type LineValue } from './engine.ts';

export function HexFigure({
  bits = '',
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
      <svg preserveAspectRatio="none" viewBox="0 0 158 214" role="img" aria-label={label}>
        <rect className="ink-sheet" x="2" y="2" width="154" height="210" rx="3" />
        {Array.from({ length: slots }, (_, index) => {
          const value = values?.[index] ?? null;
          const bit = bits[index];
          const known = value != null || bit === '0' || bit === '1';
          const y = 16 + (5 - index) * 33;
          if (!known) {
            return (
              <rect key={index} className="ink-guide" x="18" y={y} width="116" height="12" rx="2" />
            );
          }
          const yang = value != null ? isYang(value) : bit === '1';
          return (
            <g key={index} className={value && isMoving(value) ? 'is-moving' : ''}>
              {value && isMoving(value) && <circle cx="147" cy={y + 7} r="4" fill="currentColor" />}
              {yang ? (
                <rect className="ink-line" x="18" y={y} width="116" height="14" rx="2" />
              ) : (
                <>
                  <rect className="ink-line" x="18" y={y} width="50" height="14" rx="2" />
                  <rect className="ink-line" x="84" y={y} width="50" height="14" rx="2" />
                </>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

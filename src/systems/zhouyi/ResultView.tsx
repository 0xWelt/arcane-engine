import { deskCopy, systemName } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { hexagramPinyin, trigramReading } from '../../i18n/glossary.ts';
import type { ResultProps } from '../types.ts';
import { HexFigure } from './Figures.tsx';
import { moneyFaceNote, presentZhouyi, type ZhouyiDetail } from './present.ts';

function isDetail(value: unknown): value is ZhouyiDetail {
  if (!value || typeof value !== 'object') return false;
  const detail = value as Partial<ZhouyiDetail>;
  return detail.version === 1 && Array.isArray(detail.values) && detail.values.length === 6;
}

export function ZhouyiResult({ record }: ResultProps) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  if (!isDetail(record.detail)) {
    return <pre className="plain-fallback">{record.plainText}</pre>;
  }
  const view = presentZhouyi({
    question: record.question,
    castAt: new Date(record.castAt),
    detail: record.detail,
    locale,
  });
  const moving = view.rows.filter((row) => row.moving);
  const nameOf = (name: string) =>
    locale === 'en' && hexagramPinyin(name) ? `${name} ${hexagramPinyin(name)}` : name;
  const side = (name: string) => {
    const reading = trigramReading(name);
    return locale === 'en' && reading ? `${name} ${reading.pinyin}` : name;
  };

  return (
    <article className="result">
      <div className="result-summary">
        <header className="result-meta">
          <p className="eyebrow">
            {systemName('zhouyi', locale)} · {view.methodLabel}
          </p>
          <h2>{view.title}</h2>
          {view.question && <p className="question-quote">「{view.question}」</p>}
          <dl>
            <div>
              <dt>{copy.time}</dt>
              <dd>{view.timeLabel}</dd>
            </div>
            {record.detail.coinFaces && (
              <div>
                <dt>{copy.coinFaces}</dt>
                <dd>{moneyFaceNote('coins', view.convention, locale)}</dd>
              </div>
            )}
            {view.numbers ? (
              <div>
                <dt>{copy.twoNumbers}</dt>
                <dd>{copy.twoNumbersValue(view.numbers.a, view.numbers.b)}</dd>
              </div>
            ) : null}
          </dl>
        </header>

        <div className="hex-pair">
          <section>
            <p className="eyebrow">{locale === 'en' ? 'Original hexagram' : '本卦'}</p>
            <HexFigure
              bits={view.original.bits}
              values={view.values}
              label={copy.originalAria(nameOf(view.original.name))}
            />
            <h3>
              {view.original.number} {nameOf(view.original.name)}
            </h3>
            <p>
              {view.originalAlias}
              <span>{copy.lowerUpper(side(view.original.lower), side(view.original.upper))}</span>
            </p>
          </section>
          <section>
            <p className="eyebrow">{locale === 'en' ? 'Changed hexagram' : '之卦'}</p>
            <HexFigure
              bits={view.changed.bits}
              label={
                view.changedDiffers
                  ? copy.changedAria(nameOf(view.changed.name))
                  : copy.changedSameAria
              }
            />
            <h3>
              {view.changedDiffers
                ? `${view.changed.number} ${nameOf(view.changed.name)}`
                : copy.noChange}
            </h3>
            <p>
              {view.changedDiffers ? view.changedAlias : copy.changedSame}
              {view.changedDiffers ? (
                <span>{copy.lowerUpper(side(view.changed.lower), side(view.changed.upper))}</span>
              ) : null}
            </p>
          </section>
        </div>

        <details className="evidence">
          <summary className="section-label">
            {copy.sixLines} ·{' '}
            {copy.movingLines(
              moving.map((row) => row.position).join(locale === 'en' ? ', ' : '、') || copy.none,
            )}
          </summary>
          <ol className="line-list">
            {[...view.rows].reverse().map((row) => (
              <li key={row.position} className={row.moving ? 'is-moving' : ''}>
                <span>{row.position}</span>
                <span>{row.heading}</span>
                <span>
                  {row.faces
                    ? row.faces
                        .map((face) => (face === 'back' ? copy.back : copy.character))
                        .join(' ')
                    : '—'}
                </span>
                <span>
                  {row.valueName} {row.value}
                </span>
                <span>
                  {row.moving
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
          <p className="fine">
            {copy.movingLines(
              moving.length
                ? moving.map((row) => row.position).join(locale === 'en' ? ', ' : '、')
                : copy.none,
            )}
            {locale === 'en' ? '. ' : '。'}
            {copy.movingNote}
          </p>
        </details>
      </div>
      <div className="result-text">
        <section className="reading">
          <h3 className="section-label">{copy.toRead}</h3>
          <p className="rule">{view.readingNote}</p>
          {view.citations.map((cite) => (
            <blockquote
              key={`${cite.role}-${cite.heading}`}
              className={cite.role === 'primary' ? 'cite cite-primary' : 'cite cite-secondary'}
            >
              <p className="cite-role">{cite.role === 'primary' ? copy.primary : copy.secondary}</p>
              <p className="cite-heading">{cite.heading}</p>
              <p className="cite-text">{cite.text}</p>
            </blockquote>
          ))}
          {view.body ? (
            <div className="tiyong">
              <p>
                {copy.bodyTi} ·{' '}
                {view.body.tiPlace === '上卦' && locale === 'en'
                  ? 'upper trigram'
                  : view.body.tiPlace === '下卦' && locale === 'en'
                    ? 'lower trigram'
                    : view.body.tiPlace}
                {locale === 'en' ? ` ${trigramReading(view.body.ti.name)?.pinyin ?? ''}` : ''}
                {view.body.ti.name} ·{' '}
                {locale === 'en'
                  ? (trigramReading(view.body.ti.name)?.imageEn ?? view.body.ti.nature)
                  : view.body.ti.nature}{' '}
                ·{' '}
                {locale === 'en'
                  ? (trigramReading(view.body.ti.name)?.phaseEn ?? view.body.ti.element)
                  : view.body.ti.element}
              </p>
              <p>
                {copy.bodyYong} ·{' '}
                {view.body.yongPlace === '上卦' && locale === 'en'
                  ? 'upper trigram'
                  : view.body.yongPlace === '下卦' && locale === 'en'
                    ? 'lower trigram'
                    : view.body.yongPlace}
                {locale === 'en' ? ` ${trigramReading(view.body.yong.name)?.pinyin ?? ''}` : ''}
                {view.body.yong.name} ·{' '}
                {locale === 'en'
                  ? (trigramReading(view.body.yong.name)?.imageEn ?? view.body.yong.nature)
                  : view.body.yong.nature}{' '}
                ·{' '}
                {locale === 'en'
                  ? (trigramReading(view.body.yong.name)?.phaseEn ?? view.body.yong.element)
                  : view.body.yong.element}
              </p>
              <p className="fine">{copy.tiYongNote}</p>
            </div>
          ) : null}
        </section>

        <details className="support">
          <summary className="section-label">{copy.forComparison}</summary>
          <p className="fine">{copy.supportNote}</p>
          {view.support.map((block) => (
            <div key={block.label}>
              <h4>{block.label}</h4>
              <p>{block.text}</p>
            </div>
          ))}
        </details>
      </div>
    </article>
  );
}

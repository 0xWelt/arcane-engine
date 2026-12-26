import { deskCopy, systemName } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { hexagramPinyin, trigramReading } from '../../i18n/glossary.ts';
import { displayTime } from '../../i18n/replay.ts';
import type { ResultProps } from '../types.ts';
import type { HexagramText } from './catalog.ts';
import { HexFigure } from './Figures.tsx';
import { coinLabel, coinLegend, presentZhouyi, type ZhouyiDetail } from './present.ts';

function isDetail(value: unknown): value is ZhouyiDetail {
  if (!value || typeof value !== 'object') return false;
  const detail = value as Partial<ZhouyiDetail>;
  return detail.version === 1 && Array.isArray(detail.values) && detail.values.length === 6;
}

function TrigramImages({ hex, line }: { hex: HexagramText; line?: number }) {
  const upper = trigramReading(hex.upper);
  const lower = trigramReading(hex.lower);
  if (!upper || !lower) return null;
  return (
    <p className="cite-text">
      {upper.imageEn[0].toUpperCase() + upper.imageEn.slice(1)} ({upper.pinyin}) above{' '}
      {lower.imageEn} ({lower.pinyin}).
      {line !== undefined && ` Line ${line + 1} is in the ${line < 3 ? 'lower' : 'upper'} trigram.`}
    </p>
  );
}

export function ZhouyiResult({ record, actions, interpretation }: ResultProps) {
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
          {view.question && (
            <p className="question-quote">
              <q>{view.question}</q>
            </p>
          )}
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
              <bdi lang="zh-Hans">{view.originalAlias}</bdi>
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
              {view.changedDiffers ? (
                <bdi lang="zh-Hans">{view.changedAlias}</bdi>
              ) : (
                copy.changedSame
              )}
              {view.changedDiffers ? (
                <span>{copy.lowerUpper(side(view.changed.lower), side(view.changed.upper))}</span>
              ) : null}
            </p>
          </section>
        </div>

        {actions}
        <div className="result-meta facts">
          <dl>
            <div>
              <dt>{copy.time}</dt>
              <dd>{displayTime(view.timeLabel, locale)}</dd>
            </div>
            {record.detail.coinFaces && (
              <div>
                <dt>{copy.coinFaces}</dt>
                <dd>{coinLegend(view.convention.id, locale)}</dd>
              </div>
            )}
            {view.numbers ? (
              <div>
                <dt>{copy.twoNumbers}</dt>
                <dd>{copy.twoNumbersValue(view.numbers.a, view.numbers.b)}</dd>
              </div>
            ) : null}
          </dl>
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
                    ? row.faces.map((face) => coinLabel(face, view.convention.id, locale)).join(' ')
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
      <div className="result-text" key={locale}>
        {interpretation}
        <section className="reading">
          <h3 className="section-label">{copy.toRead}</h3>
          <p className="rule">{view.readingNote}</p>
          {view.citations.map((cite) => (
            <section
              key={`${cite.role}-${cite.heading}`}
              className={cite.role === 'primary' ? 'cite cite-primary' : 'cite cite-secondary'}
            >
              <p className="cite-role">
                {cite.role === 'primary' ? copy.primary : copy.secondary}
                {locale === 'en' &&
                  ` · ${view[cite.source].number} ${nameOf(view[cite.source].name)}`}
              </p>
              <h4 className="cite-heading">{cite.heading}</h4>
              {locale === 'en' ? (
                <>
                  <TrigramImages hex={view[cite.source]} line={cite.lineIndex} />
                  <details className="original">
                    <summary>
                      Original Chinese text<span className="sr-only"> · {cite.heading}</span>
                    </summary>
                    <blockquote lang="zh-Hans">{cite.text}</blockquote>
                  </details>
                </>
              ) : (
                <blockquote className="cite-text" lang="zh-Hans">
                  {cite.text}
                </blockquote>
              )}
            </section>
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
                {locale === 'en' ? ' ' : ''}
                {side(view.body.ti.name)} ·{' '}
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
                {locale === 'en' ? ' ' : ''}
                {side(view.body.yong.name)} ·{' '}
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
          <summary className="section-label">
            {locale === 'en' ? 'For comparison · Chinese texts' : copy.forComparison}
          </summary>
          <p className="fine">{copy.supportNote}</p>
          {view.support.map((block) => (
            <div key={block.label}>
              <h4>{block.label}</h4>
              <p lang="zh-Hans">{block.text}</p>
            </div>
          ))}
        </details>
      </div>
    </article>
  );
}

import { deskCopy, systemName } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import type { ResultProps, StoredReading } from '../types.ts';
import { presentTarot, type TarotDetail } from './present.ts';

function isDetail(value: unknown): value is TarotDetail {
  if (!value || typeof value !== 'object') return false;
  const detail = value as Partial<TarotDetail>;
  return detail.version === 1 && Array.isArray(detail.cards) && detail.cards.length > 0;
}

export function TarotResult({ record }: ResultProps) {
  if (!isDetail(record.detail)) {
    return <pre className="plain-fallback">{record.plainText}</pre>;
  }
  return <TarotReading key={record.id} record={record} detail={record.detail} />;
}

function TarotReading({ record, detail }: { record: StoredReading; detail: TarotDetail }) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const view = presentTarot({
    question: record.question,
    castAt: new Date(record.castAt),
    detail,
    locale,
  });

  return (
    <article className="result">
      <header className="result-meta">
        <p className="eyebrow">
          {systemName('tarot', locale)} · {view.spreadLabel}
        </p>
        <h2>{view.title}</h2>
        {view.question && <p className="question-quote">「{view.question}」</p>}
        <dl>
          <div>
            <dt>{copy.time}</dt>
            <dd>{view.timeLabel}</dd>
          </div>
          <div>
            <dt>{copy.positions}</dt>
            <dd>{view.positionsLabel}</dd>
          </div>
          <div>
            <dt>{copy.reversals}</dt>
            <dd>{view.reversalsAllowed ? copy.reversalsOn : copy.reversalsOff}</dd>
          </div>
        </dl>
      </header>

      <section className="reading">
        <h3 className="section-label">{copy.toRead}</h3>
        <p className="rule">{view.readingNote}</p>
        {view.citations.map((cite) => (
          <blockquote key={cite.heading} className="cite cite-primary">
            <p className="cite-role">
              {cite.textKind === 'additional' ? copy.additional : copy.primary}
            </p>
            <p className="cite-heading">{cite.heading}</p>
            {cite.note ? <p className="fine">{cite.note}</p> : null}
            <p className="cite-text">{cite.text}</p>
            {cite.gloss ? <p className="tarot-gloss">{copy.glossLine(cite.gloss)}</p> : null}
          </blockquote>
        ))}
      </section>

      {view.support.length > 0 ? (
        <section className="support">
          <h3 className="section-label">{copy.forComparison}</h3>
          <p className="fine">{copy.supportTarot}</p>
          {view.support.map((block) => (
            <div key={block.label}>
              <h4>{block.label}</h4>
              <p>{block.text}</p>
            </div>
          ))}
        </section>
      ) : null}

      <section className="support">
        <h3 className="section-label">{copy.textSource}</h3>
        <p className="fine">{view.source}</p>
        <p className="fine">{copy.imageCredit}</p>
      </section>
    </article>
  );
}

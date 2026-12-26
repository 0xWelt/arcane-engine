import { deskCopy, systemName } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { displayTime } from '../../i18n/replay.ts';
import type { ResultProps } from '../types.ts';
import { Plate } from './Figures.tsx';
import { presentTarot, tarotHeading, tarotNote, type TarotDetail } from './present.ts';

function isDetail(value: unknown): value is TarotDetail {
  if (!value || typeof value !== 'object') return false;
  const detail = value as Partial<TarotDetail>;
  return detail.version === 1 && Array.isArray(detail.cards) && detail.cards.length > 0;
}

export function TarotResult(props: ResultProps) {
  const { record } = props;
  if (!isDetail(record.detail)) {
    return <pre className="plain-fallback">{record.plainText}</pre>;
  }
  return <TarotReading key={record.id} {...props} detail={record.detail} />;
}

function TarotReading({
  record,
  detail,
  actions,
  interpretation,
}: ResultProps & { detail: TarotDetail }) {
  const locale = useLocale();
  const en = locale === 'en';
  const copy = deskCopy(locale);
  const view = presentTarot({
    question: record.question,
    castAt: new Date(record.castAt),
    detail,
    locale,
  });

  return (
    <article className="result">
      <div className="result-summary">
        <header className="result-meta">
          <p className="eyebrow">
            {systemName('tarot', locale)} · {view.spreadLabel}
          </p>
          <h2 className="sr-only">{view.title}</h2>
          <div className="plates">
            {view.cards.map((card) => (
              <Plate key={card.positionId} card={card} />
            ))}
          </div>
          {view.question && (
            <p className="question-quote">
              <q>{view.question}</q>
            </p>
          )}
        </header>
        {actions}
        <div className="result-meta facts">
          <dl>
            <div>
              <dt>{copy.time}</dt>
              <dd>{displayTime(view.timeLabel, locale)}</dd>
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
        </div>
      </div>
      <div className="result-text" key={locale}>
        {interpretation}
        <section className="reading">
          <h3 className="section-label">{en ? copy.toRead : '当读 · 牌义简述'}</h3>
          <p className="rule">
            {tarotNote(locale)}
            {!en && '可逐张展开核对英文原文。'}
          </p>
          {view.citations.map((cite, index) => (
            <section key={cite.heading} className="cite cite-primary">
              <p className="cite-role">
                {cite.textKind === 'additional' ? copy.waiteAdditional : copy.primary}
              </p>
              <h4 className="cite-heading">
                {en ? tarotHeading(view.cards[index]) : cite.heading}
              </h4>
              {cite.note && (
                <p className="fine">
                  {en ? cite.note : '此牌逆位的正条未单列牌义，取自韦特附录。'}
                </p>
              )}
              {en ? (
                <blockquote className="cite-text" lang="en">
                  {cite.text}
                </blockquote>
              ) : (
                <>
                  <p className="cite-text">{cite.gloss}</p>
                  <details className="original">
                    <summary>
                      查看英文原文<span className="sr-only"> · {cite.heading}</span>
                    </summary>
                    <blockquote lang="en">{cite.text}</blockquote>
                  </details>
                </>
              )}
            </section>
          ))}
        </section>

        {view.support.length > 0 ? (
          <details className="support">
            <summary className="section-label">
              {en ? copy.forComparison : '参照 · 附义英文原文'}
            </summary>
            <p className="fine">{copy.supportTarot}</p>
            {view.support.map((block) => (
              <div key={block.label}>
                <h4>{block.label}</h4>
                <p lang="en">{block.text}</p>
              </div>
            ))}
          </details>
        ) : null}

        <details className="support">
          <summary className="section-label">
            {en ? 'Sources and artwork' : '文本出处与图版'}
          </summary>
          <p className="fine">{copy.sourceCitation}</p>
          <p className="fine">{copy.imageCredit}</p>
        </details>
      </div>
    </article>
  );
}

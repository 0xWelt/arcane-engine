import type { ResultProps } from "../types.ts";
import { cardById } from "./catalog.ts";
import { TarotCardFace } from "./Figures.tsx";
import { presentTarot, type TarotDetail } from "./present.ts";

function isDetail(value: unknown): value is TarotDetail {
  if (!value || typeof value !== "object") return false;
  const detail = value as Partial<TarotDetail>;
  return detail.version === 1 && Array.isArray(detail.cards) && detail.cards.length > 0;
}

export function TarotResult({ record }: ResultProps) {
  if (!isDetail(record.detail)) {
    return <pre className="plain-fallback">{record.plainText}</pre>;
  }
  const view = presentTarot({
    question: record.question,
    castAt: new Date(record.castAt),
    detail: record.detail,
  });

  return (
    <article className="result">
      <header className="result-meta">
        <p className="eyebrow">塔罗 · {view.spreadLabel}</p>
        <h2>{view.title}</h2>
        <p className="question-quote">「{view.question}」</p>
        <dl>
          <div>
            <dt>时间</dt>
            <dd>{view.timeLabel}</dd>
          </div>
          <div>
            <dt>立场</dt>
            <dd>{view.positionsLabel}</dd>
          </div>
          <div>
            <dt>逆位</dt>
            <dd>{view.reversalsAllowed ? "允许，各张独立判定" : "关闭，全部正位"}</dd>
          </div>
        </dl>
      </header>

      <div className={`tarot-spread is-${view.spread}`}>
        {view.cards.map((placed) => (
          <TarotCardFace
            key={`${placed.positionId}-${placed.cardId}`}
            card={cardById(placed.cardId)}
            upright={placed.upright}
            positionLabel={placed.positionLabel}
          />
        ))}
      </div>

      <section className="reading">
        <h3 className="section-label">当读</h3>
        <p className="rule">{view.readingNote}</p>
        {view.citations.map((cite) => (
          <blockquote key={cite.heading} className="cite cite-primary">
            <p className="cite-role">{cite.textKind === "additional" ? "附义" : "主辞"}</p>
            <p className="cite-heading">{cite.heading}</p>
            {cite.note ? <p className="fine">{cite.note}</p> : null}
            <p className="cite-text">{cite.text}</p>
            <p className="tarot-gloss">简述：{cite.gloss}</p>
          </blockquote>
        ))}
      </section>

      {view.support.length > 0 ? (
        <section className="support">
          <h3 className="section-label">参照</h3>
          <p className="fine">这些是韦特附录中的附义，用来对照。它们不替换上面的当读。</p>
          {view.support.map((block) => (
            <div key={block.label}>
              <h4>{block.label}</h4>
              <p>{block.text}</p>
            </div>
          ))}
        </section>
      ) : null}

      <section className="support">
        <h3 className="section-label">文本出处</h3>
        <p className="fine">{view.source}</p>
      </section>

      <p className="caveat">{view.caveat}</p>
    </article>
  );
}

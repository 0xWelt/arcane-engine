import type { ResultProps } from "../types.ts";
import { HexFigure } from "./Figures.tsx";
import { presentZhouyi, type ZhouyiDetail } from "./present.ts";

function isDetail(value: unknown): value is ZhouyiDetail {
  if (!value || typeof value !== "object") return false;
  const detail = value as Partial<ZhouyiDetail>;
  return detail.version === 1 && Array.isArray(detail.values) && detail.values.length === 6;
}

export function ZhouyiResult({ record }: ResultProps) {
  if (!isDetail(record.detail)) {
    return <pre className="plain-fallback">{record.plainText}</pre>;
  }
  const view = presentZhouyi({
    question: record.question,
    castAt: new Date(record.castAt),
    detail: record.detail,
  });
  const moving = view.rows.filter((row) => row.moving);

  return (
    <article className="result">
      <header className="result-meta">
        <p className="eyebrow">周易 · {view.methodLabel}</p>
        <h2>{view.title}</h2>
        <p className="question-quote">「{view.question}」</p>
        <dl>
          <div>
            <dt>时间</dt>
            <dd>{view.timeLabel}</dd>
          </div>
          <div>
            <dt>钱面</dt>
            <dd>
              {view.method === "coins"
                ? view.convention.detail
                : "这次用两数起卦，没有摇铜钱。"}
            </dd>
          </div>
          {view.numbers ? (
            <div>
              <dt>两数</dt>
              <dd>
                上卦取 {view.numbers.a}，下卦取 {view.numbers.b}
              </dd>
            </div>
          ) : null}
        </dl>
      </header>

      <div className="hex-pair">
        <section>
          <p className="eyebrow">本卦</p>
          <HexFigure
            bits={view.original.bits}
            values={view.values}
            label={`本卦${view.original.name}，初爻在下`}
          />
          <h3>
            {view.original.number} {view.original.name}
          </h3>
          <p>
            {view.originalAlias}
            <span>
              {view.original.lower}下{view.original.upper}上
            </span>
          </p>
        </section>
        <section>
          <p className="eyebrow">之卦</p>
          <HexFigure
            bits={view.changed.bits}
            label={
              view.changedDiffers
                ? `之卦${view.changed.name}，初爻在下`
                : "之卦与本卦相同"
            }
          />
          <h3>
            {view.changedDiffers
              ? `${view.changed.number} ${view.changed.name}`
              : "无变爻"}
          </h3>
          <p>
            {view.changedDiffers ? view.changedAlias : "六爻皆静，之卦即本卦"}
            {view.changedDiffers ? (
              <span>
                {view.changed.lower}下{view.changed.upper}上
              </span>
            ) : null}
          </p>
        </section>
      </div>

      <section>
        <h3 className="section-label">六爻</h3>
        <ol className="line-list">
          {[...view.rows].reverse().map((row) => (
            <li key={row.position} className={row.moving ? "is-moving" : ""}>
              <span>{row.position}</span>
              <span>{row.heading}</span>
              <span>
                {row.faces
                  ? row.faces.map((face) => (face === "back" ? "背" : "字")).join(" ")
                  : "—"}
              </span>
              <span>
                {row.valueName} {row.value}
              </span>
              <span>{row.moving ? "动" : "静"}</span>
            </li>
          ))}
        </ol>
        <p className="fine">
          动爻：{moving.length ? moving.map((row) => row.position).join("、") : "无"}
          。老阳 □ 变为阴，老阴 × 变为阳。列表自上爻读到初爻，卦画初爻在下。
        </p>
      </section>

      <section className="reading">
        <h3 className="section-label">当读</h3>
        <p className="rule">{view.readingNote}</p>
        {view.citations.map((cite) => (
          <blockquote
            key={`${cite.role}-${cite.heading}`}
            className={cite.role === "primary" ? "cite cite-primary" : "cite cite-secondary"}
          >
            <p className="cite-role">{cite.role === "primary" ? "主辞" : "辅辞"}</p>
            <p className="cite-heading">{cite.heading}</p>
            <p className="cite-text">{cite.text}</p>
          </blockquote>
        ))}
        {view.body ? (
          <div className="tiyong">
            <p>
              体 · {view.body.tiPlace}
              {view.body.ti.name} · {view.body.ti.nature} · {view.body.ti.element}
            </p>
            <p>
              用 · {view.body.yongPlace}
              {view.body.yong.name} · {view.body.yong.nature} · {view.body.yong.element}
            </p>
            <p className="fine">体用只供对照，不另作生克推演。</p>
          </div>
        ) : null}
      </section>

      <section className="support">
        <h3 className="section-label">参照</h3>
        <p className="fine">这些是卦辞、彖、大象和小象，用来对照。它们不替换上面的当读。</p>
        {view.support.map((block) => (
          <div key={block.label}>
            <h4>{block.label}</h4>
            <p>{block.text}</p>
          </div>
        ))}
      </section>

      <p className="caveat">{view.caveat}</p>
    </article>
  );
}

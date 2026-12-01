import { productLine, productName, productTagline } from "../branding.ts";
import { systems } from "../systems/registry.ts";
import type { StoredReading } from "../systems/types.ts";
import { History } from "./History.tsx";
import { isPlainClick } from "./route.ts";

export function Foyer({
  missing,
  history,
  href,
  onNavigate,
  onOpen,
  onRemove,
  onClear,
}: {
  missing: boolean;
  history: readonly StoredReading[];
  href: (target: string) => string;
  onNavigate: (target: string) => void;
  onOpen: (record: StoredReading) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  return (
    <main className="foyer">
      <div className="foyer-intro">
        <p className="kicker">门厅</p>
        <h1 id="foyer-heading">{productName}</h1>
        <p className="tagline">{productTagline}</p>
        <p className="line">{productLine}</p>
        <p className="foyer-lead">选择一个体系，进入它自己的房间。</p>
      </div>
      {missing ? (
        <p className="missing" role="status">
          没有这个房间。
        </p>
      ) : null}
      <nav className="doors" aria-label="进入体系">
        {systems.map((system) => (
          <a
            key={system.id}
            className={`door door-${system.id}`}
            href={href(system.id)}
            onClick={(event) => {
              if (!isPlainClick(event)) return;
              event.preventDefault();
              onNavigate(system.id);
            }}
          >
            <span className="door-ornament" aria-hidden="true">
              {system.room?.ornament === "seal" ? <span className="seal">易</span> : null}
              {system.room?.ornament === "card" ? <span className="card-mark">牌</span> : null}
            </span>
            <h2>{system.name}</h2>
            <p>{system.summary}</p>
            <span className="door-go">进入</span>
          </a>
        ))}
      </nav>
      {history.length > 0 ? (
        <History
          records={history}
          activeId={null}
          onOpen={onOpen}
          onRemove={onRemove}
          onClear={onClear}
        />
      ) : null}
    </main>
  );
}

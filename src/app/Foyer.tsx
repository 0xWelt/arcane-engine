import { productName, productPage, productTagline } from "../branding.ts";
import { deskCopy, systemName, systemSummary } from "../i18n/copy.ts";
import { useLocale } from "../i18n/context.tsx";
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
  const locale = useLocale();
  const copy = deskCopy(locale);
  return (
    <main className="foyer">
      <div className="foyer-intro">
        <p className="kicker">{copy.foyerKicker}</p>
        <h1 id="foyer-heading">{productName(locale)}</h1>
        <p className="tagline">{productTagline(locale)}</p>
        <p className="line">{productPage(locale)}</p>
        <p className="foyer-lead">{copy.foyerLead}</p>
      </div>
      {missing ? (
        <p className="missing" role="status">
          {copy.missingRoom}
        </p>
      ) : null}
      <nav className="doors" aria-label={copy.enterSystems}>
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
            <h2>{systemName(system.id, locale)}</h2>
            <p>{systemSummary(system.id, locale)}</p>
            <span className="door-go">{copy.enter}</span>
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

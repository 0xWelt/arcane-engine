import { productName, productTagline } from '../branding.ts';
import { deskCopy, systemInscription, systemName, systemSummary } from '../i18n/copy.ts';
import { useLocale } from '../i18n/context.tsx';
import { systems } from '../systems/registry.ts';
import { Arrow, Frame, Scene, Star } from './Engraving.tsx';
import { Orrery } from './Orrery.tsx';
import { isPlainClick } from './route.ts';

export function Foyer({
  missing,
  href,
  onNavigate,
}: {
  missing: boolean;
  href: (target: string) => string;
  onNavigate: (target: string) => void;
}) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  return (
    <main className="foyer">
      <div className="foyer-intro">
        <h1>{productName(locale)}</h1>
        <p className="tagline">{productTagline(locale)}</p>
      </div>
      {missing && (
        <p className="missing" role="status">
          {copy.missingRoom}
        </p>
      )}
      <nav className="doors" aria-label={copy.enterSystems} aria-description={copy.foyerLead}>
        {systems.map((system, index) => (
          <a
            key={system.id}
            className={`door door-${system.id}`}
            aria-description={systemSummary(system.id, locale)}
            href={href(system.id)}
            onClick={(event) => {
              if (!isPlainClick(event)) return;
              event.preventDefault();
              onNavigate(system.id);
            }}
          >
            <Scene id={system.id} />
            {(system.id === 'zhouyi' || system.id === 'tarot') && <Orrery id={system.id} />}
            <Frame />
            <span className="folio" aria-hidden="true">
              {index === 0 ? 'I' : 'II'}
            </span>
            <div className="door-lettering">
              <span className="inscription">{systemInscription(system.id, locale)}</span>
              <h2>{systemName(system.id, locale)}</h2>
              <span className="door-go">
                {copy.enter}
                <Arrow />
              </span>
            </div>
          </a>
        ))}
        <span className="hinge" aria-hidden="true">
          <Star />
        </span>
      </nav>
    </main>
  );
}

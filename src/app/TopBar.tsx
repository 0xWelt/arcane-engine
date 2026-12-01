import { productName } from "../branding.ts";
import { systems } from "../systems/registry.ts";
import { isPlainClick } from "./route.ts";
import type { ColorSchemeChoice } from "./theme.ts";

const SCHEMES: readonly { id: ColorSchemeChoice; label: string }[] = [
  { id: "system", label: "跟随系统" },
  { id: "light", label: "浅色" },
  { id: "dark", label: "深色" },
];

function SchemeIcon({ id }: { id: ColorSchemeChoice }) {
  if (id === "light") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <g stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" />
        </g>
      </svg>
    );
  }
  if (id === "dark") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M15.5 3.8a7.2 7.2 0 1 0 4.7 12.2A7.6 7.6 0 0 1 15.5 3.8Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect
        x="4"
        y="5"
        width="16"
        height="11"
        rx="1.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M9 19.5h6M12 16.2v3.3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TopBar({
  currentId,
  foyerCurrent,
  choice,
  href,
  onNavigate,
  onScheme,
}: {
  currentId: string | null;
  foyerCurrent: boolean;
  choice: ColorSchemeChoice;
  href: (target: string) => string;
  onNavigate: (target: string) => void;
  onScheme: (choice: ColorSchemeChoice) => void;
}) {
  return (
    <header className="topbar">
      <a
        className="brand"
        href={href("/")}
        aria-current={foyerCurrent ? "page" : undefined}
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          onNavigate("/");
        }}
      >
        <img
          src={`${import.meta.env.BASE_URL}logo.png`}
          alt=""
          width={28}
          height={28}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
        <span>{productName}</span>
      </a>
      <nav className="rooms" aria-label="切换体系">
        {systems.map((system) => (
          <a
            key={system.id}
            href={href(system.id)}
            aria-current={system.id === currentId ? "page" : undefined}
            onClick={(event) => {
              if (!isPlainClick(event)) return;
              event.preventDefault();
              onNavigate(system.id);
            }}
          >
            {system.name}
          </a>
        ))}
      </nav>
      <div className="scheme" role="radiogroup" aria-label="配色" data-choice={choice}>
        <span className="scheme-thumb" aria-hidden="true" />
        {SCHEMES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={choice === item.id}
            aria-label={item.label}
            title={item.label}
            className={choice === item.id ? "is-selected" : ""}
            onClick={() => onScheme(item.id)}
          >
            <SchemeIcon id={item.id} />
            <span className="sr-only">{item.label}</span>
          </button>
        ))}
      </div>
    </header>
  );
}

import { productName } from "../branding.ts";
import { systems } from "../systems/registry.ts";
import { isPlainClick } from "./route.ts";
import type { ColorSchemeChoice } from "./theme.ts";

const SCHEMES: readonly { id: ColorSchemeChoice; label: string }[] = [
  { id: "system", label: "跟随系统" },
  { id: "light", label: "浅色" },
  { id: "dark", label: "深色" },
];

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
      <div className="scheme" role="radiogroup" aria-label="配色">
        {SCHEMES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={choice === item.id}
            className={choice === item.id ? "is-selected" : ""}
            onClick={() => onScheme(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </header>
  );
}

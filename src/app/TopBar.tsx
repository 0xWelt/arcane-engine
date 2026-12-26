import type { ReactNode } from 'react';
import { Icon, ToolPanel } from './ToolPanel.tsx';
import { origin, useReveal } from './reveal.ts';
import { productName, REPOSITORY_URL } from '../branding.ts';
import { deskCopy, systemName } from '../i18n/copy.ts';
import { useLocale, useSetLocale } from '../i18n/context.tsx';
import { LOCALES } from '../i18n/locale.ts';
import { systems } from '../systems/registry.ts';
import { isPlainClick } from './route.ts';
import type { ColorSchemeChoice } from './theme.ts';

function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
      />
    </svg>
  );
}

function SchemeIcon({ id }: { id: ColorSchemeChoice }) {
  if (id === 'light') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <g stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" />
        </g>
      </svg>
    );
  }
  if (id === 'dark') {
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
  onHistory,
  onSettings,
  connection,
  href,
  onNavigate,
  onScheme,
}: {
  onHistory: () => void;
  onSettings?: (open: boolean) => void;
  connection?: ReactNode;
  currentId: string | null;
  foyerCurrent: boolean;
  choice: ColorSchemeChoice;
  href: (target: string) => string;
  onNavigate: (target: string) => void;
  onScheme: (choice: ColorSchemeChoice) => void;
}) {
  const locale = useLocale();
  const setLocale = useSetLocale();
  const copy = deskCopy(locale);
  const brand = productName(locale);
  const schemes: readonly { id: ColorSchemeChoice; label: string }[] = [
    { id: 'system', label: copy.schemeSystem },
    { id: 'light', label: copy.schemeLight },
    { id: 'dark', label: copy.schemeDark },
  ];
  const reveal = useReveal();
  const en = locale === 'en';
  return (
    <header className="topbar">
      <a
        className="brand"
        aria-label={`${brand} · ${locale === 'en' ? 'Home' : '返回首页'}`}
        href={href('/')}
        aria-current={foyerCurrent ? 'page' : undefined}
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          onNavigate('/');
        }}
      >
        <img
          src={`${import.meta.env.BASE_URL}logo.png`}
          alt=""
          width={42}
          height={42}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
        <span>{brand}</span>
      </a>
      <nav className="rooms" aria-label={copy.switchSystem}>
        {systems.map((system) => (
          <a
            key={system.id}
            href={href(system.id)}
            aria-current={system.id === currentId ? 'page' : undefined}
            onClick={(event) => {
              if (!isPlainClick(event)) return;
              event.preventDefault();
              onNavigate(system.id);
            }}
          >
            {systemName(system.id, locale)}
          </a>
        ))}
      </nav>

      <div className="top-tools">
        {connection && <div className="connection">{connection}</div>}
        <button
          type="button"
          className="ledger-toggle"
          onClick={onHistory}
          aria-label={copy.history}
          aria-haspopup="dialog"
          title={copy.history}
        >
          <Icon name="journal" />
          <span>{en ? 'History' : '记录'}</span>
        </button>
        <ToolPanel
          label={en ? 'Settings' : '设置'}
          className="settings"
          onExpanded={onSettings}
          trigger={
            <>
              <Icon name="settings" />
              <span>{en ? 'Settings' : '设置'}</span>
            </>
          }
        >
          {(close) => (
            <>
              <p className="option-label" id="language-label">
                <span lang="zh-Hans">语言</span> / <span lang="en">Language</span>
              </p>
              <Segments
                className="lang"
                labelledBy="language-label"
                selected={locale}
                options={LOCALES.map((id) => ({
                  id,
                  label: id === 'en' ? copy.languageEn : copy.languageZh,
                  content: <span lang={id}>{id === 'en' ? 'English' : '中文'}</span>,
                }))}
                onChange={(id, button, point) => reveal(button, point, () => setLocale(id))}
              />
              <p className="option-label" id="scheme-label">
                {en ? 'Appearance' : '外观'}
              </p>
              <Segments
                className="appearance"
                labelledBy="scheme-label"
                selected={choice}
                options={schemes.map(({ id, label }) => ({
                  id,
                  label,
                  content: (
                    <>
                      <SchemeIcon id={id} />
                      {id === 'system' ? (en ? 'System' : '跟随系统') : label}
                    </>
                  ),
                }))}
                onChange={(id, button, point) => reveal(button, point, () => onScheme(id))}
              />
              <a
                className="github"
                href={REPOSITORY_URL}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={copy.viewOnGitHub}
                title={copy.viewOnGitHub}
                onClick={close}
              >
                <GitHubMark />
                {copy.viewOnGitHub}
                <Icon name="external" />
              </a>
            </>
          )}
        </ToolPanel>
      </div>
    </header>
  );
}

function Segments<T extends string>({
  selected,
  options,
  className,
  labelledBy,
  onChange,
}: {
  selected: T;
  options: readonly { id: T; label: string; content: ReactNode }[];
  className: string;
  labelledBy: string;
  onChange: (id: T, button: HTMLButtonElement, point: ReturnType<typeof origin>) => void;
}) {
  return (
    <div className={'segments ' + className} role="radiogroup" aria-labelledby={labelledBy}>
      {options.map(({ id, label, content }, index) => (
        <button
          type="button"
          role="radio"
          key={id}
          aria-checked={selected === id}
          aria-label={label}
          lang={className === 'lang' ? id : undefined}
          tabIndex={selected === id ? 0 : -1}
          data-entry={(selected === id && className === 'lang') || undefined}
          onClick={(e) => {
            onChange(id, e.currentTarget, origin(e.currentTarget, e));
          }}
          onKeyDown={(e) => {
            const n = options.length;
            const next = (
              {
                ArrowLeft: (index + n - 1) % n,
                ArrowRight: (index + 1) % n,
                ArrowUp: (index + n - 1) % n,
                ArrowDown: (index + 1) % n,
                Home: 0,
                End: n - 1,
              } as Record<string, number>
            )[e.key];
            if (next === undefined) return;
            e.preventDefault();
            const button = e.currentTarget.parentElement!.querySelectorAll('button')[next];
            button.focus({ preventScroll: true });
            onChange(options[next].id, button, origin(button));
          }}
        >
          {content}
        </button>
      ))}
    </div>
  );
}

import { useEffectEvent, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLocale } from '../i18n/context.tsx';

const shapes = {
  journal: 'M5 4.5A2.5 2.5 0 0 1 7.5 2H19v17H7.5a2 2 0 0 0 0 4H19 M5 4.5v16.4M9 2v17M12 7h4m-4 4h3',
  settings:
    'M3 7h8m5 0h5M3 17h4m5 0h9M16 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M12 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  link: 'M9 7l2.2-2.2a5.6 5.6 0 0 1 8 8L17 15m-2 2-2.2 2.2a5.6 5.6 0 0 1-8-8L7 9m1 7 8-8',
  replay: 'M4 4v6h6M4 10a8.5 8.5 0 1 1 1.7 7.4M12 8v5l3 2',
  copy: 'M8 8h12v13H8zM15 5V3H4v13h1',
  export: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  back: 'M21 12H3m7-7-7 7 7 7',
  close: 'M5 5l14 14M19 5 5 19',
  check: 'M4 13l5 5L20 6',
  more: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
  external: 'M6 18 18 6H8m10 0v10',
};
export function Icon({ name }: { name: keyof typeof shapes }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="line-icon"
      stroke="currentColor"
      strokeWidth={name === 'more' ? 3.5 : 1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      aria-hidden="true"
    >
      <path d={shapes[name]} />
    </svg>
  );
}

/** A native modal keeps keyboard focus inside; only its position is anchored. */
export function ToolPanel({
  label,
  trigger,
  children,
  className,
  onExpanded,
}: {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  className: string;
  onExpanded?: (open: boolean) => void;
}) {
  const en = useLocale() === 'en';
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const restore = useRef(false);
  const [open, setOpen] = useState(false);
  // A new callback during a status update must not close the modal and reset focus.
  const notify = useEffectEvent((expanded: boolean) => onExpanded?.(expanded));
  useLayoutEffect(() => {
    if (!open) {
      if (restore.current) anchor.current?.focus({ preventScroll: true });
      restore.current = false;
      return;
    }
    const button = anchor.current!;
    const dialog = panel.current!;
    function place() {
      const rect = button.getBoundingClientRect();
      const w = dialog.offsetWidth;
      const h = dialog.offsetHeight;
      const left = Math.max(12, Math.min(rect.right - w, window.innerWidth - w - 12));
      const below = rect.bottom + 8;
      const top = below + h + 12 <= window.innerHeight ? below : Math.max(12, rect.top - h - 8);
      dialog.style.left = left + 'px';
      dialog.style.top = top + 'px';
    }
    dialog.showModal();
    restore.current = true;
    place();
    dialog.querySelector<HTMLElement>('[data-entry]')?.focus({ preventScroll: true });
    notify(true);
    const observer = new ResizeObserver(place);
    observer.observe(dialog);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      dialog.close();
      notify(false);
    };
  }, [open]);
  function close() {
    setOpen(false);
  }
  return (
    <>
      <button
        type="button"
        className={className}
        ref={anchor}
        title={label}
        aria-label={label}
        aria-description={className === 'settings' ? '语言 / Language' : undefined}
        aria-controls={id}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {trigger}
      </button>
      <dialog
        ref={panel}
        id={id}
        className="tool-panel"
        aria-label={label}
        hidden={!open}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClose={(e) => {
          if (!e.currentTarget.open) setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
            e.stopPropagation();
            e.preventDefault();
            close();
          }
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="tool-content">
          <header>
            <h2>{label}</h2>
            <button
              type="button"
              className="dismiss"
              aria-label={en ? 'Close' : '关闭'}
              onClick={close}
            >
              <Icon name="close" />
            </button>
          </header>
          {children(close)}
        </div>
      </dialog>
    </>
  );
}

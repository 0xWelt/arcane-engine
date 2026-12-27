import { useLayoutEffect, useRef, useState } from 'react';
import { useLocale } from '../i18n/context.tsx';
import {
  currentPage,
  pairingInstruction,
  target,
  type AgentLink,
  type AgentState,
} from './agent.ts';
import { createInvitation } from './bridge.ts';
import { Star } from './Engraving.tsx';
import { Icon } from './ToolPanel.tsx';
import type { Invitation, AgentKind } from '../lib/channel.ts';
import './handoff.css';

function agentName(kind: AgentKind | undefined, en: boolean) {
  return kind === 'codex'
    ? 'Codex'
    : kind === 'claude-code'
      ? 'Claude Code'
      : en
        ? 'Local agent'
        : '本地 Agent';
}

function interruptedWait(en: boolean) {
  return en
    ? 'Delivery is unconfirmed. This session resumes automatically when your agent starts listening again.'
    : '尚未确认 Agent 收到本局记录。原会话已保留，恢复接收后会自动继续。';
}

export function AgentPanel({
  link,
  state,
  onExpanded,
  busy,
}: {
  link: AgentLink;
  state: AgentState;
  onExpanded?: (open: boolean) => void;
  busy?: boolean;
}) {
  const en = useLocale() === 'en';
  const modal = useRef<HTMLDialogElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const page = currentPage();
  const supported = page && target(page);
  const name = agentName(state.agent, en);
  const { phase } = state;
  const messages = {
    off: '',
    pairing: en
      ? 'Copied. Paste once into your agent and keep this window open. The page will try to connect automatically for up to five minutes.'
      : '已复制。粘贴给 Agent 后保持窗口打开，网页会自动连接，最多等待五分钟。',
    timeout: en
      ? 'No connection after five minutes. Ask your agent to cancel the old session and copy fresh instructions.'
      : '五分钟内未连接。请让 Agent 取消旧会话，再复制新指令。',
    ready: '',
    sending: '',
    waiting: '',
    unclaimed: en ? 'Waiting for the agent to resume.' : '正在等待 Agent 恢复接收。',
    received: '',
    answered: '',
    closing: en ? 'Disconnecting…' : '正在断开…',
    uncertain: en
      ? 'Disconnect unconfirmed. Retry or ask your agent to run cancel.'
      : '断开未确认。请重试，或让 Agent 运行 cancel。',
    failed: en ? 'Connection interrupted. Retrying automatically.' : '连接中断，正在自动重试。',
    stopped: en
      ? 'This tab stopped retrying. Disconnect unconfirmed. If the port is busy, ask your agent to cancel the old session.'
      : '本页已停止重试，未确认旧会话断开。若端口仍被占用，请让 Agent 取消旧会话。',
    expired: en
      ? 'Session expired. Copy fresh instructions to reconnect. Use manual copy for an existing result.'
      : '会话已过期。请重新复制启动指令。已有结果可手动复制。',
    invalid: en
      ? 'Session or version mismatch, or port busy. Nothing sent. Cancel the old session, refresh the page and copy new instructions.'
      : '会话或版本不匹配，或端口被占用。未发送记录，请取消旧会话，刷新页面后重新复制指令连接。',
  };
  const session = !!state.generation;
  const connected = session && phase === 'ready';
  const title = en ? 'Connect agent' : '连接 Agent';
  const label = connected
    ? (en ? 'Connected · ' : '已连接 · ') + name
    : en
      ? 'Connect local agent'
      : '连接本地 Agent';
  const available = !!supported || session;
  // A phase change can replace the focused action while the dialog stays open.
  useLayoutEffect(() => {
    const dialog = modal.current;
    if (!expanded || !dialog?.open) return;
    if (phase === 'pairing' || !dialog.contains(document.activeElement)) {
      dismiss.current?.focus({ preventScroll: true });
      dialog.scrollTop = 0;
    }
  }, [expanded, phase]);
  // A route change may remove a modal without dispatching its native close event.
  useLayoutEffect(() => {
    if (!expanded || !available) return;
    onExpanded?.(true);
    return () => {
      link.cancelPair();
      onExpanded?.(false);
    };
  }, [available, expanded, link, onExpanded]);

  if (!available)
    return (
      <p role="status" className="unavailable">
        {en
          ? 'Local connection unavailable here. Use Copy for AI.'
          : '当前地址不支持连接，请用「复制给 AI」。'}
      </p>
    );
  function closePanel() {
    link.cancelPair();
    modal.current?.close();
  }

  return (
    <>
      <button
        ref={trigger}
        className="agent-trigger"
        aria-expanded={expanded}
        data-connected={connected}
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        aria-description={connected ? undefined : en ? 'Not connected' : '未连接'}
        title={connected ? (en ? 'Manage connection' : '管理连接') : label}
        onClick={() => {
          setExpanded(true);
          modal.current?.showModal();
        }}
      >
        {!connected && (
          <svg
            className="line-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
            <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
          </svg>
        )}
        <span>{label}</span>
        {!connected && <span className="compact">{title}</span>}
      </button>
      <dialog
        ref={modal}
        className="agent-panel"
        aria-labelledby="pair-heading"
        onCancel={() => link.cancelPair()}
        onClose={() => {
          setExpanded(false);
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) closePanel();
        }}
      >
        <div className="agent-body">
          <header>
            <h2 id="pair-heading">
              <Star />
              {session ? name : title}
            </h2>
            <button
              ref={dismiss}
              type="button"
              className="dismiss"
              aria-label={en ? 'Close' : '关闭'}
              onClick={closePanel}
            >
              <Icon name="close" />
            </button>
          </header>
          {expanded && session && messages[phase] && (
            <strong role="status">{messages[phase]}</strong>
          )}
          {expanded &&
            (session ? (
              <div className="pair-state">
                {connected && (
                  <p>
                    {en
                      ? 'Each new reading and its question are shared until you disconnect or the session expires.'
                      : '每局完成后自动发送原问题和结果，直到断开或到期。'}
                  </p>
                )}
                <div className="actions">
                  <button
                    className="btn"
                    type="button"
                    disabled={phase === 'closing'}
                    onClick={async () => {
                      await link.disconnect();
                      if (link.snapshot().phase === 'off') modal.current?.close();
                    }}
                  >
                    {phase === 'uncertain'
                      ? en
                        ? 'Retry disconnect'
                        : '重试断开'
                      : en
                        ? 'Disconnect'
                        : '断开连接'}
                  </button>
                  {(phase === 'failed' || phase === 'unclaimed') && (
                    <button className="btn" type="button" onClick={() => link.stopRetry()}>
                      {en ? 'Stop retrying and reconnect' : '停止重试并重新连接'}
                    </button>
                  )}
                  {phase === 'uncertain' && (
                    <button className="btn" type="button" onClick={() => link.forget()}>
                      {en ? 'Forget on this page' : '仅在本页忘记连接'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              supported && (
                <PairGuide
                  key={phase}
                  link={link}
                  isOpen={() => !!modal.current?.open}
                  busy={busy}
                  message={messages[phase]}
                  pairing={phase === 'pairing'}
                  onPaired={() => modal.current?.close()}
                />
              )
            ))}
        </div>
      </dialog>
    </>
  );
}

function PairGuide({
  link,
  busy,
  message,
  pairing,
  onPaired,
  isOpen,
}: {
  isOpen: () => boolean;
  link: AgentLink;
  busy?: boolean;
  message: string;
  pairing: boolean;
  onPaired: () => void;
}) {
  const en = useLocale() === 'en';
  const text = useRef<HTMLTextAreaElement>(null);
  const invitation = useRef<Promise<Invitation> | null>(null);
  const [manual, setManual] = useState(false);
  const [copying, setCopying] = useState(false);
  const [invite, setInvite] = useState<Invitation | null>();
  const [slow, setSlow] = useState(false);
  const live = useRef(false);
  useLayoutEffect(() => {
    live.current = true;
    let active = true;
    const timer = pairing ? setTimeout(() => setSlow(true), 20000) : undefined;
    if (!pairing) {
      invitation.current ??= createInvitation();
      void invitation.current.then(
        (value) => {
          if (active) setInvite(value);
        },
        () => {
          if (active) setInvite(null);
        },
      );
    }
    return () => {
      clearTimeout(timer);
      live.current = false;
      active = false;
    };
  }, [pairing]);
  const instruction = invite && pairingInstruction(currentPage(), en, invite.publicKey);
  // Keep native text selection and let the dialog be the only scroll container.
  useLayoutEffect(() => {
    const field = text.current;
    if (!field || !instruction || CSS.supports('field-sizing', 'content')) return;
    const fit = () => {
      // Collapsing the field may hide the dialog scrollbar. Preserve the wrapping width.
      field.style.width = field.getBoundingClientRect().width + 'px';
      field.style.height = '0';
      field.style.height = field.scrollHeight + 1 + 'px';
      field.style.width = '';
    };
    fit();
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (field.scrollHeight > field.clientHeight) frame = requestAnimationFrame(fit);
    });
    observer.observe(field);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fit);
    };
  }, [instruction]);
  function start() {
    if (!live.current || !isOpen() || !invite || !instruction || pairing) return;
    void link.connect(invite).then((ready) => {
      if (ready) onPaired();
    });
  }
  async function copy() {
    if (!instruction || copying) return;
    setCopying(true);
    setManual(false);
    try {
      await navigator.clipboard.writeText(instruction);
      start();
    } catch {
      if (!live.current || !isOpen()) return;
      setManual(true);
      text.current?.focus({ preventScroll: true });
      text.current?.select();
    } finally {
      setCopying(false);
    }
  }
  return (
    <div className="pair-guide">
      {busy && <p>{en ? 'This reading has already started.' : '本局已开始。'}</p>}
      {!pairing && (
        <p className="pair-help">
          {en
            ? 'Paste into your agent. Allow local access if prompted. This tab shares each new question and result until disconnect or expiry.'
            : '粘贴给 Agent，浏览器提示访问本机时请点允许。本页每局完成后发送原问题和结果，直到断开或到期。'}
        </p>
      )}
      {message && (
        <strong role="status">
          {pairing && <Icon name="check" />}
          {message}
        </strong>
      )}
      {slow && (
        <p role="status">
          {en
            ? 'Still waiting for your agent. If access is blocked or the port is busy, you can cancel and copy your result instead.'
            : '仍在等待 Agent 就绪。若无法授权或端口被占用，可中止连接并手动复制结果。'}
        </p>
      )}
      {pairing ? (
        <button type="button" className="btn" onClick={() => link.cancelPair()}>
          {en ? 'Cancel connection' : '中止连接'}
        </button>
      ) : invite === null || instruction === null ? (
        <p role="alert">
          {en
            ? 'Secure connection unavailable. Use Copy for AI.'
            : '安全连接不可用，请用「复制给 AI」。'}
        </p>
      ) : (
        <>
          <div className="pair-tools">
            <label htmlFor="pair-text">{en ? 'Agent instructions' : '启动指令'}</label>
            <button
              type="button"
              className="btn"
              aria-label={en ? 'Copy instructions' : '复制指令'}
              disabled={!instruction || copying}
              onClick={copy}
            >
              <Icon name="copy" />
              {en ? (
                <span>
                  Copy<span className="copy-detail"> instructions</span>
                </span>
              ) : (
                '复制指令'
              )}
            </button>
          </div>
          {manual && (
            <p role="status">
              {en
                ? 'Copy failed. Copy the selected text manually.'
                : '复制失败，请手动复制选中的指令。'}
            </p>
          )}
          <textarea
            id="pair-text"
            ref={text}
            readOnly
            value={instruction ?? ''}
            spellCheck={false}
            onCopy={(event) => {
              if (
                instruction &&
                !copying &&
                event.currentTarget.selectionStart === 0 &&
                event.currentTarget.selectionEnd === instruction.length
              ) {
                event.preventDefault();
                event.clipboardData.setData('text/plain', instruction);
                start();
              }
            }}
          />
        </>
      )}
    </div>
  );
}

export function Interpretation({
  state,
  id,
  link,
}: {
  state: AgentState;
  id: string;
  link?: AgentLink;
}) {
  const en = useLocale() === 'en';
  if (state.recordId !== id) return null;
  const { answer, phase, agent } = state;
  const name = agent && agent !== 'local' ? agentName(agent, en) : null;
  const heading = name
    ? en
      ? 'Reading by ' + name
      : name + ' 解读'
    : en
      ? 'Agent interpretation'
      : 'Agent 解读';
  const interrupted = ['failed', 'uncertain', 'closing'].includes(phase);
  const message = interrupted
    ? en
      ? 'The reply is unconfirmed. Check the connection or copy this reading.'
      : '尚未确认收到解读。可检查连接或手动复制本局记录。'
    : phase === 'unclaimed'
      ? interruptedWait(en)
      : phase === 'received'
        ? en
          ? 'Delivered. Your agent is interpreting this reading.'
          : '记录已送达，正在等待解读。'
        : phase === 'sending'
          ? en
            ? 'Sending this reading…'
            : '正在发送本局记录…'
          : en
            ? 'Waiting for your agent to receive this reading…'
            : '正在等待你的 Agent 接收本局记录…';
  return (
    <section
      className="agent-reading"
      aria-live="polite"
      data-pending={(!answer && !interrupted) || undefined}
    >
      <h2>{heading}</h2>
      <p>{answer ?? message}</p>
      {answer && (
        <small>
          {en
            ? 'Saved only until you leave this page. Copy the reply before reloading.'
            : '解读仅保留在本页内存中，请在刷新前自行保存。'}
        </small>
      )}
      {phase === 'failed' && link && (
        <button className="btn" onClick={() => link.retry()}>
          {en ? 'Retry this reading' : '重试本局'}
        </button>
      )}
    </section>
  );
}

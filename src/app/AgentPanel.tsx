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
  linkedSystem,
  onExpanded,
  busy,
  sharingNow,
}: {
  link: AgentLink;
  sharingNow?: boolean;
  state: AgentState;
  linkedSystem?: string;
  onExpanded?: (open: boolean) => void;
  busy?: boolean;
}) {
  const en = useLocale() === 'en';
  const modal = useRef<HTMLDialogElement>(null);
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
    checking: en ? 'Checking whether your agent is ready…' : '正在确认 Agent 是否就绪…',
    ready: sharingNow
      ? en
        ? 'Connected · This reading only'
        : '已连接 · 仅本局'
      : en
        ? 'Connected · Next reading only'
        : '已连接 · 仅下一局',
    sending: '',
    waiting: '',
    unclaimed: '',
    received: '',
    answered: '',
    closing: en ? 'Disconnecting…' : '正在断开…',
    uncertain: en
      ? 'Disconnect unconfirmed. Retry or ask your agent to run cancel.'
      : '断开未确认。请重试，或让 Agent 运行 cancel。',
    failed: state.recordId
      ? en
        ? 'Check the address bar for an access prompt. Retry applies only to the original reading linked to this connection.'
        : '请留意地址栏的访问提示。重试仅针对本次连接绑定的原记录。'
      : en
        ? 'Check the address bar for an access prompt. Retry or copy your result manually.'
        : '尚未确认连接，请留意地址栏的访问提示。可重试或手动复制结果。',
    expired: en
      ? 'Session expired. Copy fresh instructions to reconnect. Use manual copy for an existing result.'
      : '会话已过期。请重新复制启动指令。已有结果可手动复制。',
    invalid: en
      ? 'Session or version mismatch, or port busy. Nothing sent. Cancel the old session, refresh the page and copy new instructions.'
      : '会话或版本不匹配，或端口被占用。未发送记录，请取消旧会话，刷新页面后重新复制指令连接。',
  };
  const connected = !!state.generation;
  const title = en ? 'Connect agent' : '连接 Agent';
  const label = connected
    ? (en ? 'Connected · ' : '已连接 · ') + name
    : en
      ? 'Not connected'
      : '未连接';
  const available = !!supported || connected;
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
        title={connected ? (en ? 'Manage connection' : '管理连接') : title}
        onClick={() => {
          setExpanded(true);
          modal.current?.showModal();
        }}
      >
        <span>{label}</span>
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
            <h2 id="pair-heading">{connected ? name : title}</h2>
            <button
              type="button"
              className="close"
              aria-label={en ? 'Close' : '关闭'}
              onClick={closePanel}
            >
              ×
            </button>
          </header>
          {expanded && connected && messages[phase] && (
            <strong role="status">{messages[phase]}</strong>
          )}
          {expanded &&
            (connected ? (
              <div className="pair-state">
                <p>
                  {state.recordId
                    ? en
                      ? 'This connection covers one reading. Disconnect and reconnect before starting another.'
                      : '本次连接仅限一局。新局开始前，请先断开再连接。'
                    : en
                      ? 'The question goes with the completed reading.'
                      : '完成后，原问题随记录一起发送。'}
                </p>
                <div className="actions">
                  {phase === 'failed' && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        link.retry();
                        modal.current?.close();
                      }}
                    >
                      {state.recordId
                        ? en
                          ? 'Retry linked reading'
                          : '重试关联局'
                        : en
                          ? 'Retry'
                          : '重试'}
                      {linkedSystem && ' · ' + linkedSystem}
                    </button>
                  )}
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
  useLayoutEffect(() => {
    if (manual) {
      text.current?.focus();
      text.current?.select();
    }
  }, [manual]);
  const instruction = invite && pairingInstruction(currentPage(), en, invite.publicKey);
  function start() {
    if (!live.current || !isOpen() || !invite || !instruction || pairing) return;
    void link.connect(invite).then((ready) => {
      if (ready) onPaired();
    });
  }
  async function copy() {
    if (!instruction || copying) return;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(instruction);
      start();
    } catch {
      setManual(true);
    } finally {
      setCopying(false);
    }
  }
  return (
    <div className="pair-guide">
      {!pairing && (
        <p>
          {en
            ? 'Paste the instructions below into your agent. Allow local access if your browser asks.'
            : '打开你的 Agent，粘贴下方指令。浏览器若提示访问本机，请点允许。'}
        </p>
      )}
      <p className="pair-notice">
        {busy && (en ? 'This reading has already started. ' : '本局已开始。')}
        {en
          ? 'Only the next question and its result are shared. Your agent may use a cloud model.'
          : '仅发送下一局的问题和结果。Agent 可能使用云端模型。'}
      </p>
      {message && <strong role="status">{message}</strong>}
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
          {manual && (
            <p role="status">
              {en ? 'Copy the selected text manually.' : '请手动复制选中的指令。'}
            </p>
          )}
          <textarea
            ref={text}
            readOnly
            rows={8}
            value={instruction ?? ''}
            aria-label={en ? 'Agent instructions' : '启动指令'}
            spellCheck={false}
            onFocus={(e) => e.currentTarget.select()}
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

          <button
            type="button"
            className="btn btn-primary"
            disabled={!instruction || copying}
            onClick={copy}
          >
            {en ? 'Copy instructions' : '复制指令'}
          </button>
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

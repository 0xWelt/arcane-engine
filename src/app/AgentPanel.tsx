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
  onExpanded,
  busy,
  sharingNow,
}: {
  link: AgentLink;
  sharingNow?: boolean;
  state: AgentState;
  onExpanded?: (open: boolean) => void;
  busy?: boolean;
}) {
  const en = useLocale() === 'en';
  const modal = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const page = currentPage();
  const supported = page && target(page);
  const name = agentName(state.agent, en);
  const { phase, include } = state;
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
    sending: en
      ? 'Sending this reading… Check the address bar if prompted again.'
      : '正在发送本局记录，请留意地址栏是否再次请求授权。',
    waiting: en ? 'Waiting for the agent to receive this reading…' : '等待 Agent 接收本局记录…',
    unclaimed: interruptedWait(en),
    received: en ? 'Record delivered. Waiting for interpretation…' : '记录已送达，等待解读…',
    answered: en ? 'Interpretation ready in this reading.' : '解读已显示在本局结果中。',
    closing: en ? 'Disconnecting…' : '正在断开…',
    uncertain: en
      ? 'Disconnect unconfirmed. Retry or ask your agent to run cancel.'
      : '断开未确认。请重试，或让 Agent 运行 cancel。',
    failed: state.recordId
      ? en
        ? 'Check the address bar for an access prompt. Retry stays with this reading. You can also copy it manually.'
        : '请留意地址栏的访问提示。重试仅针对本局记录，也可手动复制。'
      : en
        ? 'Check the address bar for an access prompt. Retry or copy your result manually.'
        : '尚未确认连接，请留意地址栏的访问提示。可重试或手动复制结果。',
    expired: en
      ? 'Session expired. Copy fresh instructions to reconnect. Use manual copy for an existing result.'
      : '会话已过期。请重新复制启动指令。已有结果可手动复制。',
    invalid: en
      ? 'Session mismatch or port in use. No reading sent. Stop the old session or use manual copy.'
      : '会话不匹配或端口被占用，未发送记录。请先关闭原会话，或用手动复制。',
  };
  const connected = !['off', 'invalid', 'expired', 'pairing', 'timeout'].includes(phase);
  const title = en ? 'Connect a local agent' : '连接本地 Agent';
  const action = {
    off: title,
    timeout: en ? 'Reconnect' : '重新连接',
    invalid: title,
    expired: en ? 'Reconnect' : '重新连接',
    pairing: en ? 'Connecting…' : '连接中…',
    checking: en ? 'Checking…' : '正在检查',
    ready: en ? 'Connected' : '已连接',
    sending: en ? 'Sending…' : '发送中…',
    waiting: en ? 'Awaiting agent' : '等待接收',
    unclaimed: en ? 'Delivery paused' : '接收暂停',
    received: en ? 'Interpreting…' : '等待解读',
    answered: en ? 'Reading ready' : '解读已送达',
    closing: en ? 'Disconnecting…' : '正在断开',
    uncertain: en ? 'Check agent' : '请检查连接',
    failed: en ? 'Check access' : '检查连接',
  }[phase];
  const label = connected && state.agent ? action + ' · ' + name : action;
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
          ? 'Local connection unavailable here. Use Copy for AI interpretation.'
          : '当前地址不支持连接，请用「复制给 AI 解读」。'}
      </p>
    );
  function closePanel() {
    link.cancelPair();
    modal.current?.close();
  }

  return (
    <>
      <button
        className="agent-trigger"
        data-phase={phase}
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        title={messages[phase] || title}
        onClick={() => {
          setExpanded(true);
          modal.current?.showModal();
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path
            d="M10 8 7 11a4 4 0 1 0 6 6l3-3M14 16l3-3a4 4 0 1 0-6-6L8 10"
            transform="rotate(90 12 12)"
          />
          <circle cx="12" cy="12" r="10.5" strokeWidth=".8" />
        </svg>
        <span>{label}</span>
      </button>
      {!expanded && messages[phase] && (
        <span role="status" className="sr-only">
          {connected ? name + ' · ' : ''}
          {messages[phase]}
        </span>
      )}
      <dialog
        ref={modal}
        className="agent-panel"
        aria-labelledby="pair-heading"
        onCancel={() => link.cancelPair()}
        onClose={() => setExpanded(false)}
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
          {connected && messages[phase] && <strong role="status">{messages[phase]}</strong>}
          {expanded &&
            (connected ? (
              <div className="pair-state">
                <p>
                  {include
                    ? en
                      ? 'Question included'
                      : '包含问题'
                    : en
                      ? 'Question excluded'
                      : '不含问题'}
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
                      {en ? 'Retry' : '重试'}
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
  const [shown, setShown] = useState(false);
  const [manual, setManual] = useState(false);
  const [copying, setCopying] = useState(false);
  const [include, setInclude] = useState(link.snapshot().include);
  const [invite, setInvite] = useState<Invitation | null>();
  const [slow, setSlow] = useState(false);
  const live = useRef(false);
  useLayoutEffect(() => {
    live.current = true;
    let active = true;
    const timer = pairing ? setTimeout(() => setSlow(true), 20000) : undefined;
    if (!pairing) {
      void createInvitation().then(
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
    if (shown && manual) {
      text.current?.focus();
      text.current?.select();
    }
  }, [shown, manual]);
  const instruction = invite && pairingInstruction(currentPage(), en, invite.publicKey);
  function start() {
    if (!live.current || !isOpen() || !invite || !instruction || pairing) return;
    void link.connect(invite, include).then((ready) => {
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
      setShown(true);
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
            ? 'Paste the instructions into your agent on this Mac or Linux computer. Stay on this page while it connects.'
            : '把指令粘贴给这台 Mac 或 Linux 电脑上的 Agent。留在本页，连接会自动完成。'}
        </p>
      )}
      <p>
        {busy
          ? en
            ? 'This reading is already in progress. Only the next one will be shared. '
            : '本局已开始，只会发送下一局。'
          : en
            ? 'Only the next reading after connection is shared. '
            : '连接成功后只发送下一局。'}
        {en
          ? 'No history. Your agent may use a cloud model.'
          : '不发送历史。Agent 可能使用云端模型。'}
      </p>
      <label className="share-choice">
        <input
          type="checkbox"
          checked={include}
          disabled={pairing || copying}
          onChange={(e) => setInclude(e.target.checked)}
        />
        {en ? 'Also send my question' : '同时发送我的问题'}
      </label>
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
            ? 'Secure connection unavailable. Use Copy for AI interpretation.'
            : '安全连接不可用，请用「复制给 AI 解读」。'}
        </p>
      ) : (
        <div className="guide-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!instruction || copying}
            onClick={copy}
          >
            {en ? 'Copy instructions' : '复制启动指令'}
          </button>
          <button
            type="button"
            className="show-guide"
            aria-expanded={shown}
            aria-controls="agent-instructions"
            onClick={() => setShown(!shown)}
          >
            {shown
              ? en
                ? 'Hide instructions'
                : '收起指令'
              : en
                ? 'View instructions'
                : '查看指令'}
          </button>
        </div>
      )}
      <div hidden={!shown} id="agent-instructions">
        {manual && (
          <p role="status">{en ? 'Copy the selected text manually.' : '请手动复制选中的指令。'}</p>
        )}
        <textarea
          ref={text}
          readOnly
          rows={4}
          value={instruction ?? ''}
          aria-label={en ? 'Agent instructions' : '启动指令'}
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
      </div>
      <p className="pair-notice">
        {en
          ? 'Check the address bar for local access prompts. On Windows, on another device or if access is blocked, use Copy for AI interpretation.'
          : '请留意地址栏的本机访问提示。Windows、跨设备或无法授权时，请用「复制给 AI 解读」。'}
      </p>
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

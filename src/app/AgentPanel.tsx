import { useLayoutEffect, useRef, useState } from 'react';
import { useLocale } from '../i18n/context.tsx';
import { currentPage, pairingInstruction, type AgentLink, type AgentState } from './agent.ts';
import './handoff.css';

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
  const [expanded, setExpanded] = useState(false);
  const instruction = pairingInstruction(currentPage(), en);
  const { phase, include } = state;
  const messages = {
    off: '',
    pairing: en
      ? 'Waiting for access to the local agent. Check the address bar for a prompt.'
      : '正在等待连接本机 Agent，请留意地址栏的授权提示。',
    timeout: en
      ? 'Pairing timed out after 90 seconds. Paste an unused code to retry, or ask your agent for a new connection.'
      : '配对等待已超过 90 秒。请重新粘贴未使用的配对码重试，或让 Agent 新开一次连接。',
    ready: en ? 'Connected · Next reading only' : '已连接 · 仅下一局',
    sending: en
      ? 'Sending this reading… Check the address bar if prompted again.'
      : '正在送达本局记录，请留意地址栏是否再次请求授权。',
    waiting: en ? 'Waiting for the agent to receive this reading…' : '等待 Agent 接收本局记录…',
    received: en ? 'Record delivered. Waiting for interpretation…' : '记录已送达，等待解读…',
    answered: en ? 'Interpretation ready in this reading.' : '解读已显示在本局结果中。',
    closing: en ? 'Disconnecting…' : '正在断开…',
    uncertain: en
      ? 'Disconnect unconfirmed. Retry or ask your agent to run cancel.'
      : '断开未确认。请重试，或让 Agent 运行 cancel。',
    failed: state.recordId
      ? en
        ? 'Check the address bar for an access prompt. Retry sends only this reading. You can also copy it manually.'
        : '请留意地址栏的访问提示。重试只会发送本局记录，也可手动复制。'
      : en
        ? 'Check the address bar for an access prompt. Retry or copy your result manually.'
        : '尚未确认连接，请留意地址栏的访问提示。可重试或手动复制结果。',
    expired: en
      ? 'Session expired. Reconnect for a new reading or copy this result.'
      : '会话已过期。新一局可重新连接，本局请复制结果。',
    malformed: en
      ? 'Invalid pairing code format. Copy the complete code from your local agent again.'
      : '配对码格式不正确。请从本机 Agent 重新复制完整配对码。',
    invalid: en
      ? 'Unable to connect. Check the code and local access permission, or copy the result.'
      : '连接失败。请核对配对码与浏览器本机访问权限，也可直接复制结果。',
  };

  const connected = !['off', 'malformed', 'invalid', 'expired', 'pairing', 'timeout'].includes(
    phase,
  );
  const title = en ? 'Connect a local agent' : '连接本地 Agent';
  const label = {
    off: title,
    timeout: en ? 'Pair again' : '重新配对',
    malformed: title,
    invalid: title,
    expired: en ? 'Pair again' : '重新配对',
    pairing: en ? 'Connecting…' : '连接中…',
    ready: en ? 'Agent connected' : 'Agent 已连接',
    sending: en ? 'Sending…' : '发送中…',
    waiting: en ? 'Awaiting agent' : '等待接收',
    received: en ? 'Interpreting…' : '等待解读',
    answered: en ? 'Reading ready' : '解读已送达',
    closing: en ? 'Disconnecting…' : '正在断开',
    uncertain: en ? 'Check agent' : '请检查连接',
    failed: en ? 'Check access' : '检查连接',
  }[phase];
  const available = !!instruction || connected;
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
          ? 'Pairing is unavailable at this address. Use Copy for AI interpretation.'
          : '当前地址不支持配对，请用「复制给 AI 解读」。'}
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
            <h2 id="pair-heading">{connected ? (en ? 'Local agent' : '本地 Agent') : title}</h2>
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
              instruction && (
                <PairGuide
                  link={link}
                  instruction={instruction}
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
  instruction,
  busy,
  message,
  pairing,
  onPaired,
}: {
  link: AgentLink;
  instruction: string;
  busy?: boolean;
  message: string;
  pairing: boolean;
  onPaired: () => void;
}) {
  const en = useLocale() === 'en';
  const field = useRef<HTMLInputElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const [shown, setShown] = useState(false);
  const [copy, setCopy] = useState<'idle' | 'copied' | 'manual'>('idle');

  useLayoutEffect(() => {
    if (shown && copy === 'manual') {
      text.current?.focus();
      text.current?.select();
    }
  }, [shown, copy]);

  async function copyInstruction() {
    setCopy('idle');
    try {
      await navigator.clipboard.writeText(instruction);
      setCopy('copied');
    } catch {
      setShown(true);
      setCopy('manual');
    }
  }

  return (
    <div className="pair-guide">
      <p>
        {en
          ? 'Send these instructions to your own command-line agent on this Mac or Linux computer.'
          : '把启动指令发给这台 Mac 或 Linux 电脑上能运行命令的 Agent。'}
      </p>
      <div className="guide-actions">
        <button type="button" className="btn" onClick={copyInstruction}>
          {copy === 'copied'
            ? en
              ? 'Copied'
              : '已复制'
            : en
              ? 'Copy instructions'
              : '复制启动指令'}
        </button>
        <button
          type="button"
          className="show-guide"
          aria-expanded={shown}
          aria-controls="agent-instructions"
          onClick={() => setShown((value) => !value)}
        >
          {shown ? (en ? 'Hide instructions' : '收起指令') : en ? 'View instructions' : '查看指令'}
        </button>
      </div>
      <div hidden={!shown} id="agent-instructions">
        {copy === 'manual' && (
          <p role="status">{en ? 'Copy the selected text manually.' : '请手动复制选中的指令。'}</p>
        )}
        <textarea
          ref={text}
          readOnly
          rows={3}
          value={instruction}
          aria-label={en ? 'Agent instructions' : '启动指令'}
          onFocus={(event) => event.currentTarget.select()}
        />
      </div>
      <form
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          if (!field.current || pairing) return;
          const code = field.current.value;
          const include = new FormData(event.currentTarget).has('include');
          event.currentTarget.reset();
          field.current.value = '';
          void link.pair(code, include).then((paired) => {
            if (paired) onPaired();
          });
        }}
      >
        <label htmlFor="pair-code">{en ? 'Pairing code' : '配对码'}</label>
        <input
          id="pair-code"
          ref={field}
          type="password"
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="one-time-code"
          data-1p-ignore="true"
          data-lpignore="true"
          required
          disabled={pairing}
          maxLength={64}
          placeholder="AE1.…"
          aria-describedby="pair-help"
        />
        <p id="pair-help">
          {en
            ? 'Use the one-time code from your own agent. Do not save it.'
            : '仅粘贴自己 Agent 的一次性配对码，请勿保存。'}
        </p>
        <p>
          {busy
            ? en
              ? 'This reading has started. Only the next one will be shared. '
              : '本局已开始，只会发送下一局。'
            : en
              ? 'Only your next reading is shared. '
              : '只发送下一局。'}
          {en
            ? 'History stays here. Your agent may use a cloud model.'
            : '不发送历史。Agent 可能使用云端模型。'}
        </p>
        <label className="share-choice">
          <input type="checkbox" name="include" disabled={pairing} />
          {en ? 'Also send my question' : '同时发送我的问题'}
        </label>
        {message && <strong role="status">{message}</strong>}
        {pairing ? (
          <button key="cancel" className="btn" type="button" onClick={() => link.cancelPair()}>
            {en ? 'Cancel pairing' : '中止配对'}
          </button>
        ) : (
          <button key="submit" type="submit" className="btn btn-primary">
            {en ? 'Pair for one reading' : '配对一次'}
          </button>
        )}
        <p className="pair-notice">
          {en
            ? 'Allow local app access in the address bar to connect. You may be asked again. On Windows, across devices or if you decline, use Copy for AI interpretation.'
            : '连接时需在地址栏允许访问本机应用，可能多次询问。若不授权、使用 Windows 或跨设备，可选「复制给 AI 解读」。'}
        </p>
      </form>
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
  const { answer, phase } = state;
  const interrupted = ['failed', 'uncertain', 'closing'].includes(phase);
  const message = interrupted
    ? en
      ? 'The reply is unconfirmed. Check the connection or copy this reading.'
      : '尚未确认收到解读。可检查连接或手动复制本局记录。'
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
      <h2>{en ? 'Agent interpretation' : 'Agent 解读'}</h2>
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

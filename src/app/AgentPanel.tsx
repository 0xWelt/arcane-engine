import { useRef, useState } from 'react';
import { useLocale } from '../i18n/context.tsx';
import { currentPage, pairingInstruction, type AgentLink, type AgentState } from './agent.ts';
import './handoff.css';

export function AgentPanel({ link, state }: { link: AgentLink; state: AgentState }) {
  const en = useLocale() === 'en';
  const field = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const instruction = pairingInstruction(currentPage(), en);
  const { phase, include } = state;
  const messages = {
    off: '',
    pairing: en ? 'Connecting…' : '连接中…',
    ready: en ? 'Connected · Next reading only' : '已连接 · 仅下一局',
    sending: en ? 'Sending this reading…' : '正在发送本局记录…',
    waiting: en ? 'Waiting for the agent to receive this reading…' : '等待 Agent 接收本局记录…',
    received: en ? 'Record delivered. Waiting for interpretation…' : '记录已送达，等待解读…',
    answered: en ? 'Interpretation ready in this reading.' : '解读已显示在本局结果中。',
    closing: en ? 'Disconnecting…' : '正在断开…',
    uncertain: en
      ? 'Disconnect unconfirmed. Retry or ask your agent to run cancel.'
      : '断开未确认。请重试，或让 Agent 运行 cancel。',
    failed: state.recordId
      ? en
        ? 'Connection interrupted. Retry this reading only, or copy it manually.'
        : '连接中断。重试只会发送本局记录，也可手动复制。'
      : en
        ? 'Connection interrupted. Retry or copy the result manually.'
        : '连接中断。可重试或手动复制结果。',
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
  if (!['off', 'malformed', 'invalid', 'expired', 'pairing'].includes(phase)) {
    return (
      <section className="agent-panel">
        <strong role="status">{messages[phase]}</strong>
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
            <button type="button" className="btn" onClick={() => link.retry()}>
              {en ? 'Retry' : '重试'}
            </button>
          )}
          <button
            className="btn"
            type="button"
            disabled={phase === 'closing'}
            onClick={() => void link.disconnect()}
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
      </section>
    );
  }
  if (!instruction)
    return (
      <p className="agent-panel" role="status">
        {en
          ? 'Pairing is unavailable at this address. Use Copy for AI interpretation.'
          : '当前地址不支持配对，请用「复制给 AI 解读」。'}
      </p>
    );
  return (
    <section className="agent-panel">
      {messages[phase] && <p role="status">{messages[phase]}</p>}
      <button
        type="button"
        className="btn btn-ghost"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {en ? 'Connect a local agent' : '连接本地 Agent'}
      </button>
      {expanded && (
        <div className="pair-guide">
          <p>
            {en
              ? '1. Send this to an agent that can run commands on this Mac or Linux computer. On Windows or another device, use Copy for AI interpretation.'
              : '1. 在 Mac 或 Linux 上，把这段话发给本机能运行命令的 Agent。Windows 或跨设备请用「复制给 AI 解读」。'}
          </p>
          <textarea
            readOnly
            rows={4}
            value={instruction}
            aria-label={en ? 'Agent instructions' : '启动指令'}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(instruction);
                setCopied(true);
              } catch {
                setCopied(false);
                field.current?.closest('.pair-guide')?.querySelector('textarea')?.select();
              }
            }}
          >
            {copied ? (en ? 'Copied' : '已复制') : en ? 'Copy instructions' : '复制启动指令'}
          </button>
          <p>
            {en
              ? '2. Paste the private code here. Only pair with your own agent.'
              : '2. 粘贴本机 Agent 给出的私密配对码。请只连接自己的 Agent。'}
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!field.current) return;
              const code = field.current.value;
              const include = new FormData(event.currentTarget).has('include');
              event.currentTarget.reset();
              void link.pair(code, include);
            }}
          >
            <input
              ref={field}
              aria-label={en ? 'Pairing code' : '配对码'}
              type="password"
              spellCheck={false}
              autoCapitalize="none"
              autoComplete="new-password"
              required
              disabled={phase === 'pairing'}
              maxLength={64}
              placeholder="AE1.…"
            />
            <p>
              {en
                ? '3. After pairing, finish one cast. Only that result goes to your agent, which may use a cloud model. History stays here.'
                : '3. 配对后亲手完成一局。仅本局结果自动交给 Agent，它可能使用云端模型。不会发送历史。'}
            </p>
            <label>
              <input type="checkbox" name="include" />
              {en ? 'Also send my question' : '同时发送我的问题'}
            </label>
            <button type="submit" className="btn btn-primary" disabled={phase === 'pairing'}>
              {en ? 'Pair for one reading' : '配对一次'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

export function Interpretation({ state, id }: { state: AgentState; id: string }) {
  const en = useLocale() === 'en';
  if (state.recordId !== id) return null;
  return (
    <section className="agent-reading" aria-live="polite">
      <h3>{en ? 'Agent interpretation' : 'Agent 解读'}</h3>
      <p>
        {state.answer ??
          (['failed', 'uncertain', 'closing'].includes(state.phase)
            ? en
              ? 'No confirmed reply. Retry above or copy this reading.'
              : '未确认收到解读。可在上方重试或复制本局记录。'
            : en
              ? 'Waiting for your agent…'
              : '正在等待你的 Agent…')}
      </p>
    </section>
  );
}

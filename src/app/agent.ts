import { replayRecord, type Reading } from '../lib/record.ts';
import type { StoredReading } from '../systems/types.ts';
import { validPublicKey, type Invitation, type AgentKind } from '../lib/channel.ts';
import { welcome, send } from './bridge.ts';
declare const __ARCANE_REVISION__: string;

type Phase =
  | 'off'
  | 'pairing'
  | 'timeout'
  | 'invalid'
  | 'ready'
  | 'checking'
  | 'sending'
  | 'waiting'
  | 'unclaimed'
  | 'received'
  | 'answered'
  | 'failed'
  | 'closing'
  | 'uncertain'
  | 'expired';
export interface AgentState {
  phase: Phase;
  agent?: AgentKind;
  generation?: symbol;
  include: boolean;
  recordId?: string;
  answer?: string;
}
type Channel = {
  readonly generation: symbol;
  readonly include: boolean;
  key: CryptoKey;
  expires: number;
  checked?: boolean;
  accepted?: boolean;
  payload?: { id: string; reading: Reading };
};

type Page = Pick<Location, 'origin' | 'pathname'>;

export function target(page: Page) {
  const room = /^\/(?:zhouyi\/?|tarot\/?)?$/;
  const project = /^\/arcane-engine\/(?:zhouyi\/?|tarot\/?)?$/;
  if (page.origin === 'https://0xwelt.github.io' && project.test(page.pathname)) return 'official';
  const match = /^http:\/\/127\.0\.0\.1:([1-9]\d{3,4})$/.exec(page.origin);
  if (!match || (!room.test(page.pathname) && !project.test(page.pathname))) return null;
  const port = Number(match[1]);
  return port >= 1024 && port <= 65535 ? port : null;
}

export function currentPage(): Page | null {
  if (
    typeof location === 'undefined' ||
    (typeof window !== 'undefined' && window.top !== window.self)
  )
    return null;
  return location;
}

const revision = typeof __ARCANE_REVISION__ === 'string' ? __ARCANE_REVISION__ : '';
export function pairingInstruction(
  page: Page | null,
  en: boolean,
  publicKey: string,
  sha = revision,
): string | null {
  const site = page ? target(page) : null;
  if (!site || !validPublicKey(publicKey)) return null;
  const pinned = /^[a-f0-9]{40}$/.test(sha);
  if (site === 'official' && !pinned) return null;
  const source =
    'https://raw.githubusercontent.com/0xWelt/arcane-engine/' +
    sha +
    '/.agents/skills/arcane-engine/SKILL.md';
  const command =
    'node src/run-cli.ts connect --invite ' +
    publicKey +
    (site === 'official' ? '' : ' --dev-port ' + site);
  const setup =
    site === 'official'
      ? en
        ? 'Use the same revision in a private temporary directory. No skill installation needed.'
        : '请在私有临时目录使用同版源码，无需安装 Skill。'
      : en
        ? 'Use the checkout serving this test page.'
        : '请使用提供当前测试页的本机项目。';
  return [
    en
      ? 'Read this official Arcane Engine skill directly on this Mac or Linux computer:'
      : '请在这台 Mac 或 Linux 电脑上直接读取奥术引擎（Arcane Engine）的官方指引：',
    site === 'official' ? source : '.agents/skills/arcane-engine/SKILL.md',
    setup,
    command,
    en
      ? 'Append --agent with your actual tool category. Run wait immediately, interpret only the next reading in its own language and return it via reply. Cite sources without long foreign quotations unless requested. Do not draw, open a page or change settings.'
      : '按指引追加 --agent 声明你实际使用的工具。立即执行 wait，只解读下一局，用记录指定的语言自然说明，标明出处，除非用户要求，勿整段照抄外语原文。用 reply 回传。不要代抽、另开网页或改配置。',
  ].join('\n');
}

// One instance per page. The capability is never placed in React props, storage or navigation.
export class AgentLink {
  private channel?: Channel;
  private pending?: AbortController;
  private request?: AbortController;
  private state: AgentState = { phase: 'off', include: false };
  private listeners = new Set<() => void>();
  private timer?: ReturnType<typeof setTimeout>;
  private expiry?: ReturnType<typeof setTimeout>;
  snapshot = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private update(next: AgentState) {
    this.state = next;
    this.listeners.forEach((fn) => fn());
  }
  private stopRequest() {
    this.request?.abort();
    this.request = undefined;
  }
  private clear(phase: 'off' | 'expired') {
    clearTimeout(this.timer);
    clearTimeout(this.expiry);
    this.stopRequest();
    this.channel = undefined;
    const { recordId, answer, agent } = this.state;
    this.update({ phase, include: false, ...(answer ? { recordId, answer, agent } : {}) });
  }
  cancelPair() {
    const pending = this.pending;
    if (!pending) return;
    this.pending = undefined;
    pending.abort();
    this.update({ phase: 'off', include: false });
  }

  async connect(invite: Invitation, include: boolean) {
    const page = currentPage();
    if (!page || !target(page) || !validPublicKey(invite.publicKey) || this.channel || this.pending)
      return false;
    const pending = new AbortController();
    this.pending = pending;
    const deadline = setTimeout(() => {
      if (this.pending !== pending) return;
      this.pending = undefined;
      pending.abort();
      this.update({ phase: 'timeout', include: false });
    }, 300000);
    pending.signal.addEventListener('abort', () => clearTimeout(deadline), { once: true });
    this.update({ phase: 'pairing', include });
    try {
      while (this.pending === pending) {
        const response = await welcome(invite, include, pending.signal);
        if (this.pending !== pending) return false;
        if (response) {
          this.pending = undefined;
          const now = Date.now();
          if (response === 'expired' || response.expires <= now) {
            this.clear('expired');
            return false;
          }
          const { key, expires, agent } = response;
          const channel = { key, expires, generation: Symbol(), include };
          this.channel = channel;
          this.expiry = setTimeout(() => this.clear('expired'), expires - now);
          this.update({ phase: 'ready', agent, include, generation: channel.generation });
          this.schedule(channel);
          return true;
        }
        await new Promise<void>((resolve) => {
          const finish = () => {
            clearTimeout(timer);
            pending.signal.removeEventListener('abort', finish);
            resolve();
          };
          const timer = setTimeout(finish, 3000);
          pending.signal.addEventListener('abort', finish, { once: true });
        });
      }
    } catch {
      if (this.pending === pending) {
        this.pending = undefined;
        this.update({ phase: 'invalid', include: false });
      }
    } finally {
      clearTimeout(deadline);
    }
    return false;
  }

  // Only the first cast in this pairing can claim it. Transient status updates replace the
  // UI snapshot, but never the pairing generation or its privacy choice.
  private available(ticket: AgentState) {
    const channel = this.channel;
    if (
      !channel ||
      ticket.generation !== channel.generation ||
      channel.payload ||
      !['ready', 'checking', 'failed'].includes(this.state.phase)
    )
      return;
    if (Date.now() >= channel.expires) {
      this.clear('expired');
      return;
    }
    return channel;
  }
  abortCast(ticket: AgentState) {
    if (this.available(ticket)) void this.disconnect();
  }
  submit(record: StoredReading, ticket: AgentState) {
    const channel = this.available(ticket);
    if (!channel) return;
    clearTimeout(this.timer);
    const offline = this.state.phase === 'failed';
    channel.payload = {
      id: crypto.randomUUID().replaceAll('-', ''),
      reading: replayRecord(record, record.locale ?? 'zh-Hans', channel.include),
    };
    this.update({ ...this.state, recordId: record.id, phase: offline ? 'failed' : 'sending' });
    if (!offline) void this.sync(channel);
  }
  private schedule(channel: Channel) {
    this.timer = setTimeout(() => void this.sync(channel), channel.payload ? 1200 : 4000);
  }
  private async sync(channel: Channel) {
    // A cast can finish while the browser is still asking for access on the first
    // status request. Reserve the payload immediately but serialize the two prompts.
    if (this.request || this.channel !== channel || Date.now() >= channel.expires) return;
    const before = this.state;
    const sending = before.phase === 'sending';
    const request = new AbortController();
    this.request = request;
    const timeout = sending || !channel.checked ? 90000 : 10000;
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);
    const id = channel.payload?.id ?? null;
    try {
      const result = await send(
        channel.key,
        sending ? '/reading' : '/status',
        sending ? channel.payload : null,
        signal,
      );
      if (this.request !== request || this.channel !== channel) return;
      if (signal.aborted) throw new Error();
      if (Date.now() >= channel.expires) return this.clear('expired');
      if (sending) {
        if (result.accepted !== id) throw new Error();
        if (before !== this.state) return;
        channel.accepted = true;
        this.update({ ...before, phase: 'waiting' });
      } else {
        if (result.id !== id || (!channel.payload && result.waiting !== true)) throw new Error();
        channel.checked = true;
        if (before !== this.state) {
          if (this.state.phase === 'sending' && channel.payload) {
            this.request = undefined;
            void this.sync(channel);
          }
          return;
        }
        if (
          channel.payload &&
          result.received === true &&
          typeof result.answer === 'string' &&
          result.answer.trim()
        ) {
          this.update({ ...before, phase: 'answered', answer: result.answer });
          return;
        }
        if (channel.payload) {
          // /reading only reserves the record. Delivery needs the wait process's stdout ACK.
          if (
            typeof result.received !== 'boolean' ||
            (!result.received && typeof result.waiting !== 'boolean')
          )
            throw new Error();
          const phase = result.received ? 'received' : result.waiting ? 'waiting' : 'unclaimed';
          if (phase !== before.phase) this.update({ ...before, phase });
        } else if (before.phase === 'checking') {
          this.update({ ...before, phase: 'ready' });
        }
      }
      this.schedule(channel);
    } catch {
      if (this.request === request) this.update({ ...this.state, phase: 'failed' });
    } finally {
      if (this.request === request) this.request = undefined;
    }
  }
  retry() {
    if (this.state.phase !== 'failed' || !this.channel) return;
    // Once accepted, even an explicit retry after a network fault only needs /status.
    const phase = this.channel.accepted ? 'waiting' : this.channel.payload ? 'sending' : 'checking';
    this.update({ ...this.state, phase });
    void this.sync(this.channel);
  }
  async disconnect() {
    const channel = this.channel;
    if (!channel || this.state.phase === 'closing') return;
    if (Date.now() >= channel.expires) return this.clear('expired');
    clearTimeout(this.timer);
    this.stopRequest();
    this.update({ ...this.state, phase: 'closing' });
    try {
      const result = await send(channel.key, '/disconnect', null, AbortSignal.timeout(10000));
      if (result.closed !== true) throw new Error();
      if (this.channel === channel) this.clear('off');
    } catch {
      if (this.channel === channel) this.update({ ...this.state, phase: 'uncertain' });
    }
  }
  removeRecord() {
    if (!this.state.recordId) return;
    this.update({ ...this.state, recordId: undefined, answer: undefined });
    if (this.channel) void this.disconnect();
  }
  forget() {
    if (this.state.phase === 'uncertain') this.clear('off');
  }
}

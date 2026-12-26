import { replayRecord, type Reading } from '../lib/record.ts';
import type { StoredReading } from '../systems/types.ts';

type Phase =
  | 'off'
  | 'pairing'
  | 'timeout'
  | 'malformed'
  | 'invalid'
  | 'ready'
  | 'sending'
  | 'waiting'
  | 'received'
  | 'answered'
  | 'failed'
  | 'closing'
  | 'uncertain'
  | 'expired';
export interface AgentState {
  phase: Phase;
  generation?: symbol;
  include: boolean;
  recordId?: string;
  answer?: string;
}
type Channel = {
  readonly generation: symbol;
  readonly include: boolean;
  base: string;
  token: string;
  expires: number;
  checked?: boolean;
  payload?: { id: string; reading: Reading };
};

type Page = Pick<Location, 'origin' | 'pathname'>;

function target(page: Page) {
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

export function pairingInstruction(page: Page | null, en: boolean): string | null {
  const site = page ? target(page) : null;
  if (site === null) return null;
  if (site === 'official')
    return en
      ? 'Use the Arcane Engine skill from https://github.com/0xWelt/arcane-engine on this computer. If needed, help me set it up first. Start one connection, show the pairing code privately and run wait now. Interpret the next reading and send it back with reply.'
      : '请用本机的 Arcane Engine Skill 连接官网。若未安装，请先帮我从 https://github.com/0xWelt/arcane-engine 设置。启动一次连接，私下展示配对码，立即运行 wait，收到本局记录后解读并用 reply 发回网页。';
  // Only a validated decimal port enters the command. Never interpolate a URL or its path.
  const command = 'vp exec node bin/arcane-engine.js connect --dev-port ' + site;
  return en
    ? `Use the Arcane Engine checkout serving this test page. After building, run\n${command}\nShow the pairing code privately and run wait now. Interpret the next reading and send it back with reply.`
    : `请在提供本机测试页的 Arcane Engine 项目根目录构建后运行\n${command}\n私下展示配对码，立即运行 wait，收到本局记录后解读并用 reply 发回测试页。`;
}

export function parseCode(code: string, page: Page) {
  if (target(page) === null) throw new Error();
  const match = /^AE1\.([1-9]\d{3,4})\.([\w-]{43})$/.exec(code.trim());
  if (!match || Number(match[1]) < 1024 || Number(match[1]) > 65535) throw new Error();
  return { base: 'http://127.0.0.1:' + match[1], token: match[2] };
}

async function post(
  auth: Pick<Channel, 'base' | 'token'>,
  path: '/pair' | '/reading' | '/status' | '/disconnect',
  body: unknown = null,
  signal: AbortSignal = AbortSignal.timeout(10000),
) {
  const response = await fetch(auth.base + path, {
    method: 'POST',
    mode: 'cors',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    headers: { Authorization: 'Bearer ' + auth.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error();
  return response.json();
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
    const { recordId, answer } = this.state;
    this.update({ phase, include: false, ...(answer ? { recordId, answer } : {}) });
  }
  cancelPair() {
    const pending = this.pending;
    if (!pending) return;
    this.pending = undefined;
    pending.abort();
    this.update({ phase: 'off', include: false });
  }

  async pair(code: string, include: boolean) {
    if (this.channel || this.state.phase === 'pairing') return;
    const page = currentPage();
    if (!page || target(page) === null) return;
    let initial: ReturnType<typeof parseCode>;
    try {
      initial = parseCode(code, page);
    } catch {
      this.update({ phase: 'malformed', include: false });
      return;
    }
    // Waiting for permission must not extend the expiry returned by the server.
    const pending = new AbortController();
    this.pending = pending;
    const deadline = setTimeout(() => {
      if (this.pending !== pending) return;
      this.pending = undefined;
      pending.abort();
      this.update({ phase: 'timeout', include: false });
    }, 90000);
    pending.signal.addEventListener('abort', () => clearTimeout(deadline), { once: true });
    this.update({ phase: 'pairing', include });
    try {
      const { token, expires } = await post(initial, '/pair', { include }, pending.signal);
      if (this.pending !== pending) return;
      if (
        typeof token !== 'string' ||
        !/^[\w-]{43}$/.test(token) ||
        !Number.isSafeInteger(expires) ||
        expires <= Date.now() ||
        expires > Date.now() + 3600000
      )
        throw new Error();
      this.pending = undefined;
      const channel = { base: initial.base, token, expires, generation: Symbol(), include };
      this.channel = channel;
      this.expiry = setTimeout(() => this.clear('expired'), expires - Date.now());
      this.update({ phase: 'ready', include, generation: channel.generation });
      this.schedule(channel);
      return true;
    } catch {
      if (this.pending !== pending) return;
      this.pending = undefined;
      this.update({ phase: 'invalid', include: false });
    } finally {
      clearTimeout(deadline);
    }
  }

  // Only the first cast in this pairing can claim it. Transient status updates replace the
  // UI snapshot, but never the pairing generation or its privacy choice.
  private available(ticket: AgentState) {
    const channel = this.channel;
    if (
      !channel ||
      ticket.generation !== channel.generation ||
      channel.payload ||
      (this.state.phase !== 'ready' && this.state.phase !== 'failed')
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
      const result = await post(
        channel,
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
        this.update({ ...before, phase: 'waiting' });
      } else {
        if (result.id !== id) throw new Error();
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
        if (channel.payload && result.received && before.phase !== 'received')
          this.update({ ...before, phase: 'received' });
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
    this.update({ ...this.state, phase: this.channel.payload ? 'sending' : 'ready' });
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
      const result = await post(channel, '/disconnect');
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

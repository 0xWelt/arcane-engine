import { replayRecord, type Reading } from '../lib/record.ts';
import type { StoredReading } from '../systems/types.ts';
import { validPublicKey, type Invitation, type AgentKind } from '../lib/channel.ts';
import { handoff, prepareReload, takeHandoff, type Grant } from './reload.ts';
import { welcome, send } from './bridge.ts';
import type { NativeMaterials } from './materials.ts';

declare const __ARCANE_EDITION__: string;

type Phase =
  | 'off'
  | 'pairing'
  | 'timeout'
  | 'invalid'
  | 'incompatible'
  | 'occupied'
  | 'ready'
  | 'sending'
  | 'waiting'
  | 'unclaimed'
  | 'received'
  | 'answered'
  | 'failed'
  | 'closing'
  | 'uncertain'
  | 'stopped'
  | 'expired';
export interface AgentState {
  phase: Phase;
  retrying?: boolean;
  agent?: AgentKind;
  generation?: symbol;
  recordId?: string;
  answer?: string;
}
type Channel = {
  readonly generation: symbol;
  key: CryptoKey;
  expires: number;
  checked?: boolean;
  failures: number;
  materials?: NativeMaterials;
  release: () => void;
  jobs: Map<string, { id: string; reading?: Reading }>;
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

export function pairingInstruction(
  page: Page | null,
  en: boolean,
  publicKey: string,
): string | null {
  if (!page || !target(page) || !validPublicKey(publicKey)) return null;
  const prefix = page.pathname.startsWith('/arcane-engine/') ? '/arcane-engine' : '';
  const link = page.origin + prefix + '/connect/';
  return (
    (en
      ? 'Read locally in a terminal, verify and start or reuse Bridge now, and keep interpreting without search, other apps or a checkout. '
      : '请用本机终端直读，立即校验启动或复用 Bridge 并持续解读，勿搜索、查其他应用或克隆仓库。 ') +
    link
  );
}

// One instance per page. The capability is never placed in React props, storage or navigation.
export class AgentLink {
  // Only source-level tests of the developer CLI use the original invitation protocol.
  private readonly edition: string;
  constructor(edition = typeof __ARCANE_EDITION__ === 'undefined' ? '' : __ARCANE_EDITION__) {
    this.edition = edition;
  }
  private channel?: Channel;
  private copied?: Grant;
  private relay?: ServiceWorkerRegistration;
  canRetryPair() {
    return !!this.recoveryGrant();
  }
  // An unpaired invitation can be copied again while the agent is starting.
  // Recovery alone may use a key already bound to an active session.
  invitationForCopy() {
    const grant = this.recoveryGrant();
    return grant?.peer ? undefined : grant?.invite;
  }
  async retryPair() {
    this.checkExpiry();
    const grant = this.recoveryGrant();
    if (!grant) return false;
    return this.pair(grant, true);
  }
  async restore(signal: AbortSignal, inHistory: (id: string) => boolean) {
    const page = currentPage();
    if (!page || !target(page) || signal.aborted) return;
    const grant = await takeHandoff();
    if (
      !grant ||
      signal.aborted ||
      grant.expires <= Date.now() ||
      this.state.phase !== 'off' ||
      this.copied
    )
      return;
    grant.accepted = grant.accepted.filter(([id]) => inHistory(id));
    await this.pair(grant, true);
  }
  private recoveryGrant() {
    if (!this.copied || this.copied.expires <= Date.now()) return;
    return this.copied;
  }
  // Timers can be suspended while the page is in the background.
  checkExpiry = () => {
    const expires = this.channel?.expires ?? this.copied?.expires;
    if (expires !== undefined && Date.now() >= expires) this.expire();
  };
  private expire() {
    const pending = this.pending;
    this.pending = undefined;
    pending?.abort();
    this.clear(this.channel || this.copied?.peer ? 'expired' : 'timeout');
  }
  private remember(grant?: Grant) {
    clearTimeout(this.expiry);
    this.expiry = undefined;
    this.copied = grant;
    if (!grant) return;
    // Retaining a grant after a polling failure retains its original deadline.
    // A replacement or a new activation owns a different timer.
    const timer = setTimeout(() => {
      if (this.expiry === timer) this.expire();
    }, grant.expires - Date.now());
    this.expiry = timer;
  }
  hide() {
    const grant = this.recoveryGrant();
    if (grant && (this.channel || this.pending) && handoff(this.relay, grant))
      this.channel = undefined;
    this.leave();
  }
  freshInvitation() {
    if (this.pending || this.channel) return;
    this.remember();
    this.update({ phase: 'off' });
  }
  // These local IDs never cross the wire. Only answered entries survive disconnect.
  private readings = new Map<string, AgentState>();
  reading(id: string) {
    return this.readings.get(id);
  }
  private pending?: AbortController;
  private request?: AbortController;
  private state: AgentState = { phase: 'off' };
  private listeners = new Set<() => void>();
  private timer?: ReturnType<typeof setTimeout>;
  private expiry?: ReturnType<typeof setTimeout>;
  private recovery?: ReturnType<typeof setTimeout>;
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
  private clear(phase: 'off' | 'expired' | 'stopped' | 'timeout', recovery?: Grant) {
    this.resetRecovery();
    clearTimeout(this.timer);
    this.stopRequest();
    this.channel = undefined;
    this.remember(recovery);
    for (const [id, state] of this.readings) if (!state.answer) this.readings.delete(id);
    this.update({ phase });
  }
  cancelPair() {
    const pending = this.pending;
    if (!pending) return;
    this.pending = undefined;
    pending.abort();
    this.update({ phase: 'off' });
  }

  async connect(invite: Invitation) {
    const previous = this.recoveryGrant();
    if (previous?.invite === invite) return this.pair(previous);
    return this.pair({ invite, expires: Date.now() + 300000, accepted: [] });
  }

  private async pair(grant: Grant, retrying = false) {
    const { invite } = grant;
    const page = currentPage();
    if (!page || !target(page) || !validPublicKey(invite.publicKey) || this.channel || this.pending)
      return false;
    this.remember(grant);
    void prepareReload().then((relay) => {
      if (this.copied?.invite === invite) this.relay = relay;
    });
    const pending = new AbortController();
    this.pending = pending;
    const current = () => {
      if (this.pending === pending) this.checkExpiry();
      return this.pending === pending;
    };
    const deadline = grant.peer
      ? setTimeout(() => {
          if (!current()) return;
          this.pending = undefined;
          pending.abort();
          this.update({ phase: 'timeout' });
        }, 95000)
      : undefined;
    pending.signal.addEventListener('abort', () => clearTimeout(deadline), { once: true });
    this.update({ phase: 'pairing', ...(retrying ? { retrying: true } : {}) });
    let candidates: BroadcastChannel | undefined;
    let candidate: string | undefined;
    try {
      if (!grant.peer && this.edition && typeof BroadcastChannel !== 'undefined') {
        candidates = new BroadcastChannel('arcane-engine.native-pair.v1');
        candidates.onmessage = ({ data }) => {
          if (!current() || (data !== 'seeking' && data !== 'conflict')) return;
          if (data === 'seeking') candidates?.postMessage('conflict');
          this.pending = undefined;
          pending.abort();
          this.update({ phase: 'occupied' });
        };
        candidates.postMessage('seeking');
      }
      while (current()) {
        const response = await welcome(invite, pending.signal, grant.peer, this.edition, (key) => {
          if (candidate && candidate !== key) throw new Error('Different session');
          candidate = key;
        });
        if (!current()) {
          if (!grant.peer && response && response !== 'expired') response.release();
          return false;
        }
        if (response) {
          this.pending = undefined;
          const now = Date.now();
          if (response === 'expired' || response.expires <= now) {
            this.clear('expired');
            return false;
          }
          const { key, expires, agent, release, peer } = response;
          const channel: Channel = {
            key,
            expires,
            release,
            generation: Symbol(),
            failures: 0,
            materials: response.materials,
            jobs: new Map(),
          };
          for (const [recordId, id] of grant.accepted) {
            if (this.readings.get(recordId)?.answer) continue;
            channel.jobs.set(recordId, { id });
            this.readings.set(recordId, { recordId, agent, phase: 'waiting' });
          }
          this.remember({ invite, peer, expires, accepted: grant.accepted });
          this.channel = channel;
          this.update({ phase: 'ready', agent, generation: channel.generation });
          if (channel.jobs.size) void this.sync(channel);
          else this.schedule(channel);
          return true;
        }
        await new Promise<void>((resolve) => {
          const finish = () => {
            clearTimeout(timer);
            pending.signal.removeEventListener('abort', finish);
            resolve();
          };
          const timer = setTimeout(finish, this.edition ? 1200 : 3000);
          pending.signal.addEventListener('abort', finish, { once: true });
        });
      }
    } catch (error) {
      if (current()) {
        this.pending = undefined;
        const reason = error instanceof Error ? error.message : undefined;
        const phase =
          reason === 'Different session'
            ? 'occupied'
            : reason === 'Incompatible bridge'
              ? 'incompatible'
              : 'invalid';
        this.update({ phase });
      }
    } finally {
      candidates?.close();
      clearTimeout(deadline);
    }
    return false;
  }

  submit(record: StoredReading, ticket: AgentState) {
    const channel = this.channel;
    if (
      !channel ||
      ticket.phase !== 'ready' ||
      ticket.generation !== channel.generation ||
      !this.active(channel) ||
      this.readings.has(record.id)
    )
      return;
    channel.jobs.set(record.id, {
      id: crypto.randomUUID().replaceAll('-', ''),
      reading: replayRecord(record, record.locale ?? 'zh-Hans'),
    });
    this.readings.set(record.id, { recordId: record.id, agent: ticket.agent, phase: 'sending' });
    this.update({ ...this.state });
    void this.sync(channel);
  }
  private active(channel: Channel) {
    if (
      this.channel !== channel ||
      this.state.phase === 'closing' ||
      this.state.phase === 'uncertain'
    )
      return false;
    if (Date.now() < channel.expires) return true;
    this.clear('expired');
    return false;
  }
  private schedule(channel: Channel) {
    // Count complete polling rounds, not records. Allow a lost wait its 90s
    // recovery window, but stop sooner when the service itself is unreachable.
    const { phase } = this.state;
    channel.failures = phase === 'failed' ? channel.failures + 1 : 0;
    if (channel.failures >= 5) {
      // A local access interruption is not proof that the authorized listener died.
      this.clear('stopped', this.recoveryGrant());
      return;
    }
    if (phase === 'ready') this.resetRecovery();
    else this.recovery ??= setTimeout(() => this.stopRetry(), 95000);
    const idle = !channel.jobs.size && phase === 'ready';
    this.timer = setTimeout(() => void this.sync(channel), idle ? 4000 : 1200);
  }
  private resetRecovery() {
    clearTimeout(this.recovery);
    this.recovery = undefined;
  }
  stopRetry() {
    if (this.state.phase !== 'failed' && this.state.phase !== 'unclaimed') return;
    this.channel?.release();
    // A best-effort release is not proof of shutdown. Retire this generation locally.
    this.clear('stopped');
  }
  private report(
    phase: 'ready' | 'failed' | 'unclaimed',
    recordId?: string,
    progress?: Phase,
    answer?: string,
  ) {
    const previous = recordId && this.readings.get(recordId);
    if (previous && recordId && progress && previous.phase !== progress)
      this.readings.set(recordId, { ...previous, phase: progress, answer });
    else if (this.state.phase === phase) return;
    this.update({ ...this.state, phase });
  }
  private async sync(channel: Channel) {
    // Serialize prompts and uploads. A Map iterator also visits new casts submitted
    // during an await. No request waits for an interpretation before sending the next.
    if (this.request || !this.active(channel)) return;
    clearTimeout(this.timer);
    const request = new AbortController();
    this.request = request;
    const current = () => this.request === request && this.active(channel);
    const exchange = async (path: '/status' | '/reading', data: unknown) => {
      const timeout = path === '/reading' || !channel.checked ? 90000 : 10000;
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);
      const result = await send(channel.key, path, data, signal);
      signal.throwIfAborted();
      return result;
    };
    try {
      if (!channel.jobs.size || this.state.phase === 'unclaimed') {
        const status = await exchange('/status', null);
        if (!current()) return;
        if (status.id !== null || typeof status.waiting !== 'boolean') throw new Error();
        channel.checked = true;
        this.report(status.waiting ? 'ready' : 'unclaimed');
      }
      for (const [recordId, job] of channel.jobs) {
        if (!current()) return;
        try {
          if (job.reading) {
            if (this.state.phase === 'unclaimed') {
              this.report('unclaimed', recordId, 'unclaimed');
              continue;
            }
            const packet = channel.materials && (await channel.materials.pack(job.reading));
            if (!current() || channel.jobs.get(recordId) !== job) continue;
            const result = await exchange(
              '/reading',
              packet ? { id: job.id, reading: packet.data } : job,
            );
            if (!current() || channel.jobs.get(recordId) !== job) continue;
            if (result.accepted === job.id) {
              packet?.commit();
              delete job.reading;
              // Keep only the lookup pair for this session after polling completes.
              // A reload asks the original bridge for status, never for a new delivery.
              this.copied?.accepted.push([recordId, job.id]);
            } else if (result.accepted !== undefined || result.waiting !== false) throw new Error();
            if (typeof result.waiting !== 'boolean') throw new Error();
            if (result.waiting) this.report('ready', recordId, 'waiting');
            else this.report('unclaimed', recordId, 'unclaimed');
          } else {
            const result = await exchange('/status', { id: job.id });
            if (!current() || channel.jobs.get(recordId) !== job) continue;
            const { id, received, waiting, answer } = result;
            if (id !== job.id || typeof received !== 'boolean' || typeof waiting !== 'boolean')
              throw new Error();
            channel.checked = true;
            const phase = waiting ? 'ready' : 'unclaimed';
            if (answer != null) {
              if (!received || typeof answer !== 'string' || !answer.trim()) throw new Error();
              channel.jobs.delete(recordId);
              this.report(phase, recordId, 'answered', answer);
            } else {
              this.report(
                phase,
                recordId,
                received ? 'received' : waiting ? 'waiting' : 'unclaimed',
              );
            }
          }
        } catch {
          if (current() && channel.jobs.get(recordId) === job) {
            this.report('failed', recordId, 'failed');
            // Preserve upload order if the service may not have reserved this ID yet.
            if (job.reading) break;
          }
        }
      }
    } catch {
      if (current()) this.report('failed');
    } finally {
      if (current()) {
        this.request = undefined;
        this.schedule(channel);
      }
    }
  }
  retry() {
    if (this.channel) void this.sync(this.channel);
  }
  leave = () => {
    this.cancelPair();
    this.channel?.release();
    this.readings.clear();
    this.clear('off');
  };
  async disconnect() {
    const channel = this.channel;
    if (!channel || this.state.phase === 'closing') return;
    if (Date.now() >= channel.expires) return this.clear('expired');
    clearTimeout(this.timer);
    this.resetRecovery();
    this.stopRequest();
    for (const id of channel.jobs.keys()) this.readings.delete(id);
    channel.jobs.clear();
    this.copied = undefined;
    this.update({ ...this.state, phase: 'closing' });
    try {
      const result = await send(channel.key, '/disconnect', null, AbortSignal.timeout(10000));
      if (result.closed !== true) throw new Error();
      if (this.channel === channel) this.clear('off');
    } catch {
      if (this.channel === channel) this.update({ ...this.state, phase: 'uncertain' });
    }
  }
  removeRecord(id?: string) {
    if (this.copied)
      this.copied.accepted =
        id === undefined ? [] : this.copied.accepted.filter(([local]) => local !== id);
    if (id === undefined) {
      this.channel?.jobs.clear();
      this.readings.clear();
    } else {
      this.channel?.jobs.delete(id);
      this.readings.delete(id);
    }
    this.update({ ...this.state });
  }
  forget() {
    if (this.state.phase === 'uncertain') this.clear('off');
  }
}

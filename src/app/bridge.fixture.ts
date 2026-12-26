// State and DOM tests control the transport clock. verify-agent exercises the real encrypted wire.
export const invite = { publicKey: 'B' + 'a'.repeat(86), privateKey: {} as CryptoKey };
export async function createInvitation() {
  return invite;
}
export async function send(_key: CryptoKey, path: string, body: unknown, signal: AbortSignal) {
  const response = await fetch('http://127.0.0.1:43124' + path, {
    body: JSON.stringify(body),
    signal,
  });
  return response.json();
}
export async function welcome(_invite: unknown, _include: boolean, signal: AbortSignal) {
  const response = await send(invite.privateKey, '/hello', null, signal);
  return response && { key: invite.privateKey, agent: 'codex', ...response };
}

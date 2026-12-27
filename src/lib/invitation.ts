import { validPublicKey } from './channel.ts';

export function parseInvitation(link: string) {
  const match =
    /^(https:\/\/0xwelt\.github\.io\/arcane-engine|http:\/\/127\.0\.0\.1:([1-9]\d{3,4})(?:\/arcane-engine)?)\/connect\/#(B[\w-]{86})$/.exec(
      link,
    );
  if (!match || !validPublicKey(match[3])) throw new Error('Invalid link');
  const port = Number(match[2]);
  if (match[2] && (port < 1024 || port > 65535)) throw new Error('Invalid port');
  return { invite: match[3], port: port || undefined };
}

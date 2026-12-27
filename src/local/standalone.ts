import { agentCommand, writeOutput } from './commands.ts';
import { readLimited } from './protocol.ts';
import { listen } from './server.ts';
import { verifiedReceiver } from './verified.ts';
import { parseInvitation } from '../lib/invitation.ts';
import { isAgent } from '../lib/channel.ts';

declare const __ARCANE_EDITION__: string;
declare const __ARCANE_MANIFEST__: Record<string, string>;

async function run(args: string[]) {
  if (!['darwin', 'linux'].includes(process.platform))
    throw Object.assign(new Error(), { code: 'UNSUPPORTED_PLATFORM' });
  if (args[0] !== 'connect') return agentCommand(args, writeOutput);
  if (args.length !== 4 || args[2] !== '--agent' || !isAgent(args[3])) throw new Error();
  const link =
    args[1] === '--stdin' ? (await readLimited(process.stdin, 512)).replace(/\r?\n$/, '') : args[1];
  const { invite, port } = parseInvitation(link);
  const info = await agentCommand(
    [
      'connect',
      '--invite',
      invite,
      '--agent',
      args[3],
      ...(port ? ['--dev-port', String(port)] : []),
    ],
    writeOutput,
    new URL(import.meta.url),
    __ARCANE_EDITION__,
  );
  if (!info) return;
  await agentCommand(['wait', info.session], writeOutput);
}

if (process.send && process.argv.length === 2) {
  listen(verifiedReceiver(__ARCANE_EDITION__, __ARCANE_MANIFEST__));
} else {
  try {
    await run(process.argv.slice(2));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    const known = [
      'UNSUPPORTED_PLATFORM',
      'OTHER_SESSION',
      'INCOMPATIBLE',
      'EADDRINUSE',
      'EPERM',
      'EACCES',
      'EPIPE',
      'ACK_UNKNOWN',
      'ECONNRESET',
      'ECONNREFUSED',
      'ENOENT',
    ];
    console.error(code && known.includes(code) ? code : 'Bridge command failed');
    process.exitCode = 1;
  }
}

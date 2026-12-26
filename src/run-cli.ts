import { main } from './cli.ts';

const status = await main(process.argv.slice(2));
process.exitCode = status;

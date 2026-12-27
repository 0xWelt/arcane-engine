import { importReading } from '../lib/record.ts';
import { listen } from './server.ts';

listen({
  read: importReading,
  prepare: (reading) => ({ fields: { reading } }),
});

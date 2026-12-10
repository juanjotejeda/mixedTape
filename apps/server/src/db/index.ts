import type { PgDatabase } from 'drizzle-orm/pg-core';
import * as schema from './schema';

export { schema };
// Works with postgres-js in production and PGlite in tests.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<any, typeof schema>;

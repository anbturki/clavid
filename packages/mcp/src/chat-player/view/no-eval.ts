import { z } from "zod";

/** Chat apps forbid building code from text, so zod must not try to. Imported before any schema runs. */
z.config({ jitless: true });

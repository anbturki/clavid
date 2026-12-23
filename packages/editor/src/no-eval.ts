import { z } from "zod";

/** The pages' policy forbids building code from text, so zod must not try to. Imported before any schema runs. */
z.config({ jitless: true });

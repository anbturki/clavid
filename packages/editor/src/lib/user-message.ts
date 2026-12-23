import { EDIT_ERROR, type EditErrorCode } from "clavid-engine/timeline";
import { ApiError } from "./api";
import { GENERIC_ERROR } from "./glossary";

const NOT_RUNNING = "The editor has stopped. Start it again, then reload this page.";
const NOT_ACCEPTED = "That doesn't work for this video, so nothing was changed.";

const CODE_MESSAGES: Partial<Record<EditErrorCode, string>> = {
  [EDIT_ERROR.locked]: "That track is locked. Ask your agent to unlock it.",
  [EDIT_ERROR.not_found]: "That item no longer exists.",
  [EDIT_ERROR.stale_revision]: "The video just changed. Look at the new version, then try again.",
  [EDIT_ERROR.nothing_to_undo]: "There is nothing more to undo or redo.",
  [EDIT_ERROR.invalid_op]: NOT_ACCEPTED,
};

const UNPROCESSABLE = 422;

/** A failed request as a sentence for the screen. */
export const userMessage = (error: unknown): string => {
  if (error instanceof TypeError) return NOT_RUNNING;
  if (!(error instanceof ApiError)) return GENERIC_ERROR;
  const known = error.code && CODE_MESSAGES[error.code];
  if (known) return known;
  return error.status === UNPROCESSABLE ? NOT_ACCEPTED : GENERIC_ERROR;
};

/** The server's own words, for a video file that cannot be opened: they name the field to fix. */
export const fileProblem = (error: unknown): string => {
  if (error instanceof ApiError) return error.message;
  return userMessage(error);
};

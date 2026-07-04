export const COOKIE_NAME = "app_session_id";

/** Submission deadline — no new submissions accepted after this date (end of day UTC) */
export const SUBMISSION_DEADLINE = new Date("2026-07-03T23:59:59.999Z");
export const SUBMISSION_DEADLINE_LABEL = "July 3, 2026";
export const ONE_YEAR_MS = 1000 * 60 * 60 * 24 * 365;
export const AXIOS_TIMEOUT_MS = 30_000;
export const UNAUTHED_ERR_MSG = 'Please login (10001)';
export const NOT_ADMIN_ERR_MSG = 'You do not have required permission (10002)';

// utils/friendlyError.js — translate raw Supabase/Postgres errors into
// short, non-technical messages a senior user can act on.
// The original error is always logged to the console for debugging;
// only the friendly text is ever shown in the UI.

const RULES = [
  { test: /row-level security|permission denied|rls/i, message: 'Unable to save your changes. Please try again.' },
  { test: /jwt|not authenticated|auth session missing/i, message: 'Your session has expired. Please sign in again.' },
  { test: /duplicate key|already exists/i, message: 'That entry already exists.' },
  { test: /violates foreign key/i, message: 'Unable to complete this action because related information is missing.' },
  { test: /violates check constraint/i, message: 'Some of the entered details are not valid. Please check and try again.' },
  { test: /violates not-null constraint/i, message: 'Please fill in all required fields.' },
  { test: /no rows|0 rows|multiple \(or no\) rows/i, message: 'We couldn\'t find that record. It may have been changed or removed.' },
  { test: /failed to fetch|network|load failed|ERR_INTERNET/i, message: 'Unable to connect. Please check your internet connection and try again.' },
  { test: /timeout/i, message: 'The request took too long. Please try again.' },
];

/**
 * Return a short, friendly message for the given error, and log the
 * original (technical) error to the console for debugging.
 * @param {any} err
 * @param {string} [fallback]
 */
export function friendlyMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err) console.error('[SeniorCare]', err);
  const raw = err?.message || err?.error_description || err?.details || '';
  const rule = RULES.find((r) => r.test.test(raw));
  return rule ? rule.message : (raw && raw.length < 80 && !/[{}[\]]/.test(raw) ? raw : fallback);
}

/**
 * Wrap a Supabase `{ data, error }` style error into a user-friendly Error,
 * preserving the original message on `.cause` for debugging.
 */
export function toFriendlyError(err, fallback) {
  const e = new Error(friendlyMessage(err, fallback));
  e.cause = err;
  return e;
}

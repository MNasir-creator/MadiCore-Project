/** Codes our database functions raise with patient-safe, human-readable messages. */
const FRIENDLY_CODES = new Set(["22023", "23P01", "P0002", "42501"]);

export function friendlyDbError(error: { code?: string; message?: string } | null | undefined, fallback: string) {
  if (error?.code && FRIENDLY_CODES.has(error.code) && error.message) return error.message;
  return fallback;
}

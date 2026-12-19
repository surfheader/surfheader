/**
 * Version of the stored `AppState` shape. Bump this and add a migration in
 * `storage.ts` whenever the shape changes. Kept apart from `storage.ts` so the
 * Chrome tests can read it without loading browser storage.
 */
export const APP_STATE_VERSION = 11;

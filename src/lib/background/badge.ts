import type { AppState } from '../profiles/types';
import { getActiveProfiles } from '../rules/compile';
import { getActiveCookies } from '../rules/cookies';
import { getActiveSetCookies } from '../rules/setCookies';
import { compileHeaders } from '../rules/headers';
import { getActiveQueryParams } from '../rules/queryParams';
import { getActiveRedirects } from '../rules/redirects';

export interface Badge {
  text: string;
  color: string;
  title: string;
}

const PAUSED_COLOR = '#64748b';
const ERROR_COLOR = '#dc2626';
const ACCESS_COLOR = '#d97706';

/**
 * Header changes, cookies, redirects, and query parameter changes across
 * active profiles. Counted per profile rather than per rule, since a profile
 * with several include filters compiles to several rules carrying the same
 * headers.
 */
export function countActiveChanges(state: AppState, now: number = Date.now()): number {
  return getActiveProfiles(state, now).reduce(
    (total, profile) =>
      total +
      compileHeaders(profile.requestHeaders, 'request').length +
      compileHeaders(profile.responseHeaders, 'response').length +
      getActiveCookies(profile.cookies).length +
      getActiveSetCookies(profile.setCookies).length +
      getActiveRedirects(profile.redirects).length +
      getActiveQueryParams(profile.queryParams).length,
    0,
  );
}

/**
 * Badge showing how many changes are active, in the selected profile's color. Without
 * site access nothing applies, so that takes priority (unless paused, which is deliberate).
 */
export function getBadge(state: AppState, hostAccess = true): Badge {
  if (state.paused) {
    return { text: 'off', color: PAUSED_COLOR, title: 'SurfHeader: paused' };
  }
  if (!hostAccess) {
    return {
      text: '!',
      color: ACCESS_COLOR,
      title: 'SurfHeader needs access to websites. Open SurfHeader to grant it.',
    };
  }

  const count = countActiveChanges(state);
  const selected = state.profiles.find((p) => p.id === state.selectedProfileId);
  const noun = count === 1 ? 'change' : 'changes';

  return {
    text: count > 0 ? String(count) : '',
    color: selected?.color ?? PAUSED_COLOR,
    title: `SurfHeader: ${selected?.name ?? 'no profile'} (${count} ${noun} active)`,
  };
}

export function getErrorBadge(error: unknown): Badge {
  const message = error instanceof Error ? error.message : String(error);
  return {
    text: '!',
    color: ERROR_COLOR,
    title: `SurfHeader: failed to apply header changes. ${message}`,
  };
}

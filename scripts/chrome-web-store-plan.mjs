// Decides what publish-chrome.mjs should do with a version, from a Chrome Web Store API v2
// fetchStatus response. Kept free of I/O so it can be unit-tested.

/** States in which a revision still counts: it's live, approved, or waiting for review. */
const LIVE_STATES = new Set(['PENDING_REVIEW', 'STAGED', 'PUBLISHED', 'PUBLISHED_TO_TESTERS']);

/** The versions in a revision status, e.g. `['0.3.0']`. */
export function revisionVersions(revision) {
  return (revision?.distributionChannels ?? []).map((c) => c.crxVersion).filter(Boolean);
}

/**
 * - `{ action: 'skip' }`: the store already has this version submitted or published.
 * - `{ action: 'upload' }`: upload and submit it.
 * - `{ action: 'blocked' }`: an older version is still in review; uploading might replace that
 *   submission, so leave it to a person.
 * Each result has a `reason` to print.
 */
export function planUpload(status, version) {
  const submitted = status.submittedItemRevisionStatus;
  const published = status.publishedItemRevisionStatus;

  for (const [label, revision] of [
    ['submitted', submitted],
    ['published', published],
  ]) {
    if (LIVE_STATES.has(revision?.state) && revisionVersions(revision).includes(version)) {
      return { action: 'skip', reason: `${version} is already ${label} (${revision.state}).` };
    }
  }

  if (submitted?.state === 'PENDING_REVIEW' || submitted?.state === 'STAGED') {
    const pending = revisionVersions(submitted).join(', ') || 'an earlier version';
    return {
      action: 'blocked',
      reason:
        `${pending} is still ${submitted.state === 'STAGED' ? 'staged' : 'in review'}. ` +
        `Wait for it to finish (or cancel it in the developer dashboard), then re-run this release.`,
    };
  }

  return { action: 'upload', reason: `${version} isn't on the Chrome Web Store yet.` };
}

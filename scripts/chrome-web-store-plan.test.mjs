import { describe, expect, it } from 'vitest';
import { planUpload } from './chrome-web-store-plan.mjs';

const revision = (state, crxVersion) => ({
  state,
  distributionChannels: [{ deployPercentage: 100, crxVersion }],
});

describe('planUpload', () => {
  it('uploads a version the store has never seen', () => {
    expect(planUpload({}, '0.4.0').action).toBe('upload');
  });

  it('uploads a newer version over a published one', () => {
    const status = { publishedItemRevisionStatus: revision('PUBLISHED', '0.3.0') };
    expect(planUpload(status, '0.4.0').action).toBe('upload');
  });

  it('skips a version that is already published', () => {
    const status = { publishedItemRevisionStatus: revision('PUBLISHED', '0.4.0') };
    expect(planUpload(status, '0.4.0')).toMatchObject({ action: 'skip' });
  });

  it('skips a version that is already in review, so re-runs do nothing', () => {
    const status = { submittedItemRevisionStatus: revision('PENDING_REVIEW', '0.4.0') };
    expect(planUpload(status, '0.4.0')).toMatchObject({ action: 'skip' });
  });

  it('stops when an older version is still in review', () => {
    const status = {
      publishedItemRevisionStatus: revision('PUBLISHED', '0.2.0'),
      submittedItemRevisionStatus: revision('PENDING_REVIEW', '0.3.0'),
    };
    const plan = planUpload(status, '0.4.0');
    expect(plan.action).toBe('blocked');
    expect(plan.reason).toContain('0.3.0 is still in review');
  });

  it('stops when an older version is staged', () => {
    const status = { submittedItemRevisionStatus: revision('STAGED', '0.3.0') };
    expect(planUpload(status, '0.4.0').action).toBe('blocked');
  });

  it('uploads again after a rejection or cancellation', () => {
    for (const state of ['REJECTED', 'CANCELLED']) {
      const status = { submittedItemRevisionStatus: revision(state, '0.4.0') };
      expect(planUpload(status, '0.4.0').action).toBe('upload');
    }
  });
});

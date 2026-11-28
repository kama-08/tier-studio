import { describe, expect, it } from 'vitest';
import { isPhonePinnedSidebarRoute } from './layout';

describe('phone pinned sidebar route matching', () => {
  it.each(['/', '///', '/settings', '/settings/'])(
    'matches home and settings routes including trailing slashes: %s',
    (pathname) => {
      expect(isPhonePinnedSidebarRoute(pathname)).toBe(true);
    },
  );

  it.each(['/projects/abc', '/projects/settings', '/settings/extra', '/unknown'])(
    'does not match editor or unrelated routes: %s',
    (pathname) => {
      expect(isPhonePinnedSidebarRoute(pathname)).toBe(false);
    },
  );
});

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifestVersion: 3,
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: ({ browser }) => ({
    name: 'SurfHeader',
    description: 'Modify HTTP request and response headers for local development.',
    permissions: ['declarativeNetRequest', 'storage', 'contextMenus', 'alarms'],
    host_permissions: ['<all_urls>'],
    // Requested the first time someone limits a profile to a tab group.
    optional_permissions: ['tabGroups'],
    action: {
      default_title: 'SurfHeader',
      // Generated from assets/icon/ by `pnpm icons`; 16px is the simplified toolbar version.
      default_icon: { 16: 'icon/16.png', 32: 'icon/32.png' },
    },
    commands: {
      _execute_action: {
        suggested_key: { default: 'Ctrl+Shift+H' },
      },
      'toggle-pause': {
        description: 'Pause or resume all header modifications',
        suggested_key: { default: 'Alt+Shift+P' },
      },
    },
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          // Locked to the AMO listing on first signing, and stored data is keyed by it: never change it.
          id: 'surfheader@jimmymultani.com',
          // Self-hosted updates; the release workflow attaches this file to each GitHub release.
          update_url:
            'https://github.com/surfheader/surfheader/releases/latest/download/updates.json',
          // 140 (ESR) is the first version that understands data_collection_permissions.
          strict_min_version: '140.0',
          data_collection_permissions: { required: ['none'] },
        },
        // Firefox for Android added data_collection_permissions in 142.
        gecko_android: { strict_min_version: '142.0' },
      },
    }),
  }),
});

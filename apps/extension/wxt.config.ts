import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Universal Video Downloader',
    description: 'Download media you are authorized to save, with local processing and no cloud upload.',
    version: '1.0.0',
    permissions: ['activeTab', 'tabs', 'downloads', 'storage', 'nativeMessaging', 'contextMenus'],
    host_permissions: ['<all_urls>'],
    content_security_policy: { extension_pages: "script-src 'self'; object-src 'self'" },
    commands: { _execute_action: { suggested_key: { default: 'Alt+Shift+D' }, description: 'Open downloader' } }
  }
});

import { defineConfig } from 'wxt'

export default defineConfig({
  manifest: {
    default_locale: 'en',
    description: '__MSG_extDescription__',
    name: '__MSG_extName__',
    permissions: ['tabs', 'storage'],
  },
  modules: ['@wxt-dev/module-solid'],
  vite: () => ({ define: { 'import.meta.vitest': 'undefined' } }),
})

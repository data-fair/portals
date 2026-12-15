import path from 'node:path'
import { defineConfig } from 'vite'
import Vue from '@vitejs/plugin-vue'
import VueRouter from 'vue-router/vite'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import Vuetify from 'vite-plugin-vuetify'
import microTemplate from '@data-fair/lib-utils/micro-template.js'
import { autoImports, componentsResolver, settingsPath } from '@data-fair/lib-vuetify/vite.js'
import { commonjsDeps } from '@koumoul/vjsf/utils/build.js'

// ports come from the environment (.env, created from dev/default.env by npm run dev-deps)
const envPort = (name: string) => {
  const port = Number(process.env[name])
  if (!Number.isInteger(port) || port <= 0) throw new Error(`missing or invalid ${name}, run "npm run dev-deps" to create .env from dev/default.env`)
  return port
}

// https://vitejs.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  base: '/portals-manager',
  // pre-bundle dependencies to avoid full page reloads during dev
  // cf https://vite.dev/guide/dep-pre-bundling.html
  optimizeDeps: {
    // no discovery to prevent page reloads that break e2e tests
    noDiscovery: true,
    include: [
      'debug',
      'easymde',
      ...commonjsDeps,
      // imported by @data-fair/lib-validation, through the generated #api/types
      'ajv-i18n/localize/en/index.js',
      'ajv-i18n/localize/fr/index.js',
      '@data-fair/frame/lib/d-frame.js',
      '@data-fair/frame/lib/vue-router/use-parent-url.js',
      '@data-fair/lib-common-types/theme/index.js',
      '@data-fair/lib-utils/micro-template.js',
      '@data-fair/lib-utils/marked-vuetify.js',
      '@data-fair/lib-utils/sanitize-html.js',
      '@koumoul/vjsf/composables/use-vjsf.js',
      '@vueuse/core',
      'fast-deep-equal',
      'sanitize-html',
      'marked',
      'mermaid',
      'ofetch'
    ]
  },
  resolve: {
    alias: {
      '#portal': path.resolve(import.meta.dirname, '../portal'),
      '~': path.resolve(import.meta.dirname, 'src/')
    }
  },
  html: {
    cspNonce: '{CSP_NONCE}'
  },
  plugins: [
    VueRouter({
      dts: './dts/typed-router.d.ts',
      // dev pages are never bundled; the vite command is reliable where an inherited NODE_ENV is not
      exclude: command === 'build' ? ['src/pages/dev.vue', 'src/pages/dev/**'] : []
    }),
    Vue({ template: { compilerOptions: { isCustomElement: (tag) => ['d-frame'].includes(tag) } } }),
    VueI18nPlugin({ strictMessage: false }),
    Vuetify({ styles: { configFile: settingsPath } }),
    AutoImport({
      dts: './dts/auto-imports.d.ts',
      exclude: [/node_modules/, /\.git/, /[\\/]components[\\/]vjsf[\\/]/, /[\\/]\.type[\\/]/],
      vueTemplate: true,
      imports: [
        ...autoImports,
        {
          '~/context': ['$uiConfig', '$sitePath', '$cspNonce', '$apiPath', '$fetch']
        }
      ],
      dirs: [
        'src/utils',
        'src/composables'
      ]
    }),
    Components({
      dts: './dts/components.d.ts',
      exclude: [/node_modules/, /\.git/, /[\\/]components[\\/]vjsf[\\/]/],
      dirs: [
        'src/components',
        '../portal/app/components'
      ],
      globsExclude: ['../portal/app/components/d-frame-wrapper.vue'],
      resolvers: [componentsResolver]
    }),
    {
      name: 'inject-site-context',
      async transformIndexHtml (html) {
        // in production this injection will be performed by an express middleware
        if (process.env.NODE_ENV !== 'development') return html
        const { uiConfigPath } = (await import('@data-fair/lib-express')).prepareUiConfig((await import('../api/src/ui-config.ts')).uiConfig)
        return microTemplate(html, { SITE_PATH: '', UI_CONFIG_PATH: uiConfigPath, THEME_CSS_HASH: '', PUBLIC_SITE_INFO_HASH: '', PRELOAD_LINKS: '', CSP_NONCE: '' })
      }
    }
  ],
  experimental: {
    renderBuiltUrl (filename, { hostType }) {
      if (hostType === 'html') return '{SITE_PATH}/portals-manager/' + filename
      return { relative: true }
    }
  },
  server: command === 'serve' && !isPreview
    ? { port: envPort('DEV_UI_PORT'), strictPort: true, hmr: { port: envPort('DEV_UI_HMR_PORT') } }
    : undefined
}))

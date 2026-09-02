export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  ssr: false,
  modules: ['@pinia/nuxt', '@nuxt/ui'],
  app: {
    head: {
      title: 'DB Secure Authenticator',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1' }
      ]
    },
    css: ['~/assets/css/main.css']
  },
  css: ['~/assets/css/main.css'],
  typescript: { strict: false },
  nitro: {
    storage: {
      data: { driver: 'fs', base: './data' }
    }
  }
})

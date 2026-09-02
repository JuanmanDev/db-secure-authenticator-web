export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return
  const hasVault = !!localStorage.getItem('dbsa.vault')
  const unlocked = !!localStorage.getItem('dbsa.session')
  const eula = localStorage.getItem('dbsa.eula') === 'accepted'

  const publicRoutes = ['/', '/eula', '/start', '/activation', '/lock', '/banking']
  if (publicRoutes.includes(to.path)) return

  if (!eula) return navigateTo('/eula')
  if (!hasVault) return navigateTo('/start')
  if (!unlocked) return navigateTo('/lock')
})

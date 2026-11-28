import { createRouter, createWebHistory } from 'vue-router'

// Cada tela é carregada só quando o usuário entra nela (import dinâmico).
const routes = [
  { path: '/:caminho(.*)*', name: 'nao-encontrado', component: () => import('./views/NaoEncontradoView.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from, salvo) => salvo || (to.path !== from.path ? { top: 0 } : undefined),
})

router.afterEach((to) => {
  const titulo = to.meta.titulo
  document.title = titulo ? `${titulo} · Acervo` : 'Acervo · Gestão de TCCs'
})

export default router

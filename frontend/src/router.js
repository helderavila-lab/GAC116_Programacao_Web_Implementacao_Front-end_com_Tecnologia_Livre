import { createRouter, createWebHistory } from 'vue-router'

// Cada tela é carregada só quando o usuário entra nela (import dinâmico).
const routes = [
  // Dashboard com gráficos
  { path: '/', name: 'dashboard', component: () => import('./views/DashboardView.vue'), meta: { titulo: 'Dashboard' } },

  // Lista de TCCs com filtros
  { path: '/tccs', name: 'tccs', component: () => import('./views/TccListaView.vue'), meta: { titulo: 'TCCs' } },

  // Listagem e busca de entidades — Commit 2
  { path: '/alunos', name: 'alunos', component: () => import('./views/EntidadeView.vue'), props: { entidade: 'alunos' }, meta: { titulo: 'Alunos' } },
  { path: '/professores', name: 'professores', component: () => import('./views/EntidadeView.vue'), props: { entidade: 'professores' }, meta: { titulo: 'Professores' } },
  { path: '/cursos', name: 'cursos', component: () => import('./views/EntidadeView.vue'), props: { entidade: 'cursos' }, meta: { titulo: 'Cursos' } },
  { path: '/departamentos', name: 'departamentos', component: () => import('./views/EntidadeView.vue'), props: { entidade: 'departamentos' }, meta: { titulo: 'Departamentos' } },
  { path: '/unidades', name: 'unidades', component: () => import('./views/EntidadeView.vue'), props: { entidade: 'unidades' }, meta: { titulo: 'Unidades' } },

  // Esta rota deve continuar por último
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
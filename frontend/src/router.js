import { createRouter, createWebHistory } from 'vue-router'

// Cada tela é carregada só quando o usuário entra nela (import dinâmico).
const routes = [
  { path: '/', name: 'dashboard', component: () => import('./views/DashboardView.vue'), meta: { titulo: 'Dashboard' } },
  { path: '/tccs', name: 'tccs', component: () => import('./views/TccListaView.vue'), meta: { titulo: 'TCCs' } },
  { path: '/tccs/novo', name: 'tcc-novo', component: () => import('./views/TccFormView.vue'), meta: { titulo: 'Cadastrar TCC' } },
  { path: '/tccs/:id(\\d+)', name: 'tcc', component: () => import('./views/TccDetalheView.vue'), meta: { titulo: 'TCC' } },
  {
    path: '/tccs/:id(\\d+)/editar',
    name: 'tcc-editar',
    component: () => import('./views/TccFormView.vue'),
    meta: { titulo: 'Editar TCC' },
  },
  { path: '/quadro', name: 'quadro', component: () => import('./views/QuadroView.vue'), meta: { titulo: 'Quadro de status' } },
  {
    path: '/professores/:id(\\d+)',
    name: 'professor',
    component: () => import('./views/ProfessorView.vue'),
    meta: { titulo: 'Professor' },
  },
  { path: '/estrutura', name: 'estrutura', component: () => import('./views/EstruturaView.vue'), meta: { titulo: 'Estrutura acadêmica' } },
  // Uma única tela genérica atende as cinco listagens de cadastros.
  ...Object.entries({
    alunos: 'Alunos',
    professores: 'Professores',
    cursos: 'Cursos',
    departamentos: 'Departamentos',
    unidades: 'Unidades acadêmicas',
  }).map(([tipo, titulo]) => ({
    path: `/${tipo}`,
    name: tipo,
    component: () => import('./views/EntidadeView.vue'),
    props: { tipo },
    meta: { titulo },
  })),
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

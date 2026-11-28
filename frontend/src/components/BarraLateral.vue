<script setup>
import { RouterLink } from 'vue-router'
import Icone from './Icone.vue'
import { useCatalogo } from '../store/catalogo'

defineProps({ aberto: Boolean })
const emit = defineEmits(['fechar'])
const { estado } = useCatalogo()

const grupos = [
  { titulo: 'Visão geral', itens: [{ para: '/', rotulo: 'Dashboard', icone: 'dashboard' }] },
  {
    titulo: 'Trabalhos',
    itens: [
      { para: '/tccs', rotulo: 'Todos os TCCs', icone: 'livro', contar: 'tccs' },
      { para: '/quadro', rotulo: 'Quadro de status', icone: 'kanban' },
      { para: '/tccs/novo', rotulo: 'Cadastrar TCC', icone: 'mais' },
    ],
  },
  {
    titulo: 'Cadastros',
    itens: [
      { para: '/alunos', rotulo: 'Alunos', icone: 'aluno', contar: 'alunos' },
      { para: '/professores', rotulo: 'Professores', icone: 'professor', contar: 'professores' },
      { para: '/cursos', rotulo: 'Cursos', icone: 'curso', contar: 'cursos' },
      { para: '/departamentos', rotulo: 'Departamentos', icone: 'departamento', contar: 'departamentos' },
      { para: '/unidades', rotulo: 'Unidades acadêmicas', icone: 'unidade', contar: 'unidades' },
    ],
  },
  { titulo: 'Explorar', itens: [{ para: '/estrutura', rotulo: 'Estrutura acadêmica', icone: 'estrutura' }] },
]
</script>

<template>
  <div v-if="aberto" class="sobreposicao" @click="emit('fechar')"></div>
  <aside class="barra" :class="{ aberto }" aria-label="Menu principal">
    <RouterLink to="/" class="marca" @click="emit('fechar')">
      <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--accent)" />
        <path d="M9 8h10l4 4v12H9z" fill="#f6f1e7" />
        <path d="M19 8v4h4" fill="#e9c88a" />
        <path d="M12 16h8M12 19h8M12 22h5" stroke="#1f5c4a" stroke-width="1.6" stroke-linecap="round" />
      </svg>
      <span>
        <strong>Acervo</strong>
        <small>Gestão de TCCs</small>
      </span>
    </RouterLink>

    <nav>
      <div v-for="g in grupos" :key="g.titulo" class="grupo">
        <p>{{ g.titulo }}</p>
        <RouterLink v-for="item in g.itens" :key="item.para" :to="item.para" class="item" @click="emit('fechar')">
          <Icone :nome="item.icone" />
          <span>{{ item.rotulo }}</span>
          <small v-if="item.contar && estado.carregado" class="qtd">{{ estado[item.contar].length }}</small>
        </RouterLink>
      </div>
    </nav>

    <footer>GAC116 · Programação Web</footer>
  </aside>
</template>

<style scoped>
.barra {
  position: sticky;
  top: 0;
  height: 100vh;
  width: 250px;
  flex: none;
  display: flex;
  flex-direction: column;
  background: var(--sidebar-bg);
  color: var(--sidebar-text);
  padding: 18px 12px;
  overflow-y: auto;
}
.marca {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 8px 18px;
  color: #fff;
  text-decoration: none;
}
.marca strong {
  display: block;
  font-family: var(--font-titulo);
  font-size: 1.3rem;
  line-height: 1.1;
}
.marca small {
  font-size: 0.75rem;
  color: var(--sidebar-text);
  opacity: 0.8;
}
.grupo {
  margin-bottom: 14px;
}
.grupo p {
  margin: 0 0 4px;
  padding: 0 10px;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.55;
}
.item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  color: var(--sidebar-text);
  font-weight: 500;
  font-size: 0.92rem;
  text-decoration: none;
}
.item:hover {
  background: var(--sidebar-active);
  color: #fff;
}
.item.router-link-exact-active {
  background: var(--sidebar-active);
  color: #fff;
  box-shadow: inset 3px 0 0 var(--accent);
}
.item span {
  flex: 1;
}
.qtd {
  font-size: 0.72rem;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
}
footer {
  margin-top: auto;
  padding: 12px 10px 0;
  font-size: 0.72rem;
  opacity: 0.5;
}
.sobreposicao {
  display: none;
}

@media (max-width: 960px) {
  .barra {
    position: fixed;
    z-index: 90;
    left: 0;
    transform: translateX(-100%);
    transition: transform 0.2s ease;
    box-shadow: var(--shadow-lg);
  }
  .barra.aberto {
    transform: none;
  }
  .sobreposicao {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 80;
    background: rgb(0 0 0 / 40%);
  }
}
</style>

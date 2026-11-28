<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import JanelaModal from './JanelaModal.vue'
import Icone from './Icone.vue'
import StatusBadge from './StatusBadge.vue'
import { useBuscaGlobal } from '../composables/useBuscaGlobal'
import { useCatalogo } from '../store/catalogo'
import { contem } from '../utils/texto'

/*
 * Busca em todas as entidades de uma vez (atalho Ctrl+K ou "/").
 * Navegação pelo teclado: ↑ ↓ para escolher, Enter para abrir.
 */
const { aberta, abrir, fechar } = useBuscaGlobal()
const c = useCatalogo()
const router = useRouter()
const termo = ref('')
const ativo = ref(0)
const campo = ref(null)

const LIMITE = 5

const grupos = computed(() => {
  const q = termo.value.trim()
  if (q.length < 2) return []
  const e = c.estado
  const lista = [
    {
      titulo: 'TCCs',
      icone: 'livro',
      itens: e.tccs
        .filter((t) => contem(`${t.titulo} ${t.palavras_chave} ${c.nomeAluno(t.aluno)}`, q))
        .map((t) => ({ chave: `t${t.id}`, rotulo: t.titulo, detalhe: c.nomeAluno(t.aluno), status: t.status, para: `/tccs/${t.id}` })),
    },
    {
      titulo: 'Alunos',
      icone: 'aluno',
      itens: e.alunos
        .filter((a) => contem(`${a.nome} ${a.matricula}`, q))
        .map((a) => {
          const tcc = c.tccsDoAluno(a.id)[0]
          return {
            chave: `a${a.id}`,
            rotulo: a.nome,
            detalhe: `${a.matricula} · ${c.curso(a.curso)?.sigla ?? ''}`,
            para: tcc ? `/tccs/${tcc.id}` : { path: '/alunos', query: { q: a.nome } },
          }
        }),
    },
    {
      titulo: 'Professores',
      icone: 'professor',
      itens: e.professores
        .filter((p) => contem(p.nome, q))
        .map((p) => ({ chave: `p${p.id}`, rotulo: p.nome, detalhe: c.departamento(p.departamento)?.sigla, para: `/professores/${p.id}` })),
    },
    {
      titulo: 'Cursos',
      icone: 'curso',
      itens: e.cursos
        .filter((x) => contem(`${x.nome} ${x.sigla} ${x.codigo}`, q))
        .map((x) => ({ chave: `c${x.id}`, rotulo: x.nome, detalhe: x.sigla, para: { path: '/tccs', query: { curso: x.id } } })),
    },
    {
      titulo: 'Departamentos',
      icone: 'departamento',
      itens: e.departamentos
        .filter((d) => contem(`${d.nome} ${d.sigla}`, q))
        .map((d) => ({ chave: `d${d.id}`, rotulo: d.nome, detalhe: d.sigla, para: { path: '/estrutura', query: { abrir: d.unidade_academica } } })),
    },
    {
      titulo: 'Unidades acadêmicas',
      icone: 'unidade',
      itens: e.unidades
        .filter((u) => contem(`${u.nome} ${u.sigla}`, q))
        .map((u) => ({ chave: `u${u.id}`, rotulo: u.nome, detalhe: u.sigla, para: { path: '/estrutura', query: { abrir: u.id } } })),
    },
  ]
  return lista
    .map((g) => ({ ...g, total: g.itens.length, itens: g.itens.slice(0, LIMITE) }))
    .filter((g) => g.itens.length)
})

const plano = computed(() => grupos.value.flatMap((g) => g.itens))

watch(termo, () => (ativo.value = 0))
watch(aberta, (v) => {
  if (v) {
    termo.value = ''
    nextTick(() => campo.value?.focus())
  }
})

function ir(item) {
  fechar()
  router.push(item.para)
}

function teclaCampo(e) {
  const n = plano.value.length
  if (e.key === 'ArrowDown' && n) {
    e.preventDefault()
    ativo.value = (ativo.value + 1) % n
  } else if (e.key === 'ArrowUp' && n) {
    e.preventDefault()
    ativo.value = (ativo.value - 1 + n) % n
  } else if (e.key === 'Enter' && plano.value[ativo.value]) {
    ir(plano.value[ativo.value])
  }
  nextTick(() => document.querySelector('.resultado.ativo')?.scrollIntoView({ block: 'nearest' }))
}

function atalho(e) {
  const digitando = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    aberta.value ? fechar() : abrir()
  } else if (e.key === '/' && !digitando && !aberta.value) {
    e.preventDefault()
    abrir()
  }
}
onMounted(() => document.addEventListener('keydown', atalho))
onBeforeUnmount(() => document.removeEventListener('keydown', atalho))
</script>

<template>
  <JanelaModal v-if="aberta" sem-cabecalho largura="640px" @fechar="fechar">
    <div class="topo-busca">
      <Icone nome="busca" :tamanho="20" />
      <input
        ref="campo"
        v-model="termo"
        type="search"
        placeholder="Buscar TCCs, alunos, professores, cursos…"
        aria-label="Buscar em todo o sistema"
        @keydown="teclaCampo"
      />
      <kbd>Esc</kbd>
    </div>

    <div class="resultados">
      <p v-if="termo.trim().length < 2" class="ajuda">
        Digite ao menos 2 letras. A busca ignora acentos e maiúsculas.
      </p>
      <p v-else-if="!grupos.length" class="ajuda">Nada encontrado para "{{ termo }}".</p>

      <section v-for="g in grupos" :key="g.titulo">
        <h3>
          {{ g.titulo }}
          <span v-if="g.total > g.itens.length">mostrando {{ g.itens.length }} de {{ g.total }}</span>
        </h3>
        <button
          v-for="item in g.itens"
          :key="item.chave"
          class="resultado"
          :class="{ ativo: plano[ativo] === item }"
          @mouseenter="ativo = plano.indexOf(item)"
          @click="ir(item)"
        >
          <Icone :nome="g.icone" />
          <span class="texto">
            <strong>{{ item.rotulo }}</strong>
            <small v-if="item.detalhe">{{ item.detalhe }}</small>
          </span>
          <StatusBadge v-if="item.status" :status="item.status" />
        </button>
      </section>
    </div>

    <footer>
      <span><kbd>↑</kbd> <kbd>↓</kbd> navegar</span>
      <span><kbd>Enter</kbd> abrir</span>
      <span><kbd>Ctrl</kbd> + <kbd>K</kbd> abre/fecha</span>
    </footer>
  </JanelaModal>
</template>

<style scoped>
.topo-busca {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
  color: var(--text-soft);
}
.topo-busca input {
  flex: 1;
  border: 0;
  background: none;
  font-size: 1.05rem;
  outline: none;
  color: var(--text);
}
.resultados {
  overflow-y: auto;
  max-height: min(60vh, 480px);
  padding: 6px 8px 10px;
}
.ajuda {
  color: var(--text-soft);
  text-align: center;
  padding: 24px 12px;
  margin: 0;
}
h3 {
  font-family: var(--font);
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-faint);
  padding: 10px 10px 4px;
  display: flex;
  justify-content: space-between;
}
h3 span {
  text-transform: none;
  letter-spacing: 0;
  font-weight: 400;
}
.resultado {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 10px;
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  text-align: left;
  cursor: pointer;
  color: var(--text-soft);
}
.resultado.ativo {
  background: var(--primary-soft);
  color: var(--primary);
}
.texto {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.texto strong {
  color: var(--text);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.texto small {
  color: var(--text-soft);
  font-size: 0.8rem;
}
footer {
  display: flex;
  gap: 16px;
  padding: 10px 16px;
  border-top: 1px solid var(--border);
  font-size: 0.78rem;
  color: var(--text-faint);
}
kbd {
  font-family: var(--font);
  font-size: 0.72rem;
  padding: 1px 6px;
  border: 1px solid var(--border);
  border-bottom-width: 2px;
  border-radius: 4px;
  background: var(--surface-2);
  color: var(--text-soft);
}
@media (max-width: 600px) {
  footer {
    display: none;
  }
}
</style>

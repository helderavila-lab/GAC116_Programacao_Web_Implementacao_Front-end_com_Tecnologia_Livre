<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Icone from '../components/Icone.vue'
import BlocoCarregando from '../components/BlocoCarregando.vue'
import { useCatalogo } from '../store/catalogo'
import { contem } from '../utils/texto'

/*
 * Navegador em árvore: Unidade acadêmica → Departamentos → Professores.
 * A API não tem esse endpoint "aninhado"; a árvore é montada cruzando as listas.
 */
const c = useCatalogo()
const route = useRoute()
const termo = ref('')
const abertas = ref(new Set(route.query.abrir ? [Number(route.query.abrir)] : []))

watch(
  () => route.query.abrir,
  (id) => id && (abertas.value = new Set([...abertas.value, Number(id)])),
)

const arvore = computed(() => {
  const e = c.estado
  const q = termo.value.trim()
  return e.unidades
    .map((u) => {
      const departamentos = e.departamentos
        .filter((d) => d.unidade_academica === u.id)
        .map((d) => {
          const professores = e.professores
            .filter((p) => p.departamento === d.id)
            .map((p) => ({
              ...p,
              orientacoes: e.tccs.filter((t) => t.orientador === p.id).length,
            }))
            .sort((a, b) => a.nome.localeCompare(b.nome))
          return { ...d, professores }
        })
      const totalProfessores = departamentos.reduce((s, d) => s + d.professores.length, 0)
      const totalTccs = departamentos.reduce((s, d) => s + d.professores.reduce((x, p) => x + p.orientacoes, 0), 0)
      return { ...u, departamentos, totalProfessores, totalTccs }
    })
    .map((u) => {
      if (!q) return u
      // Na busca, mantém só o que combina (e o caminho até lá).
      if (contem(`${u.nome} ${u.sigla}`, q)) return { ...u, combinou: true }
      const departamentos = u.departamentos
        .map((d) =>
          contem(`${d.nome} ${d.sigla}`, q) ? d : { ...d, professores: d.professores.filter((p) => contem(p.nome, q)) },
        )
        .filter((d) => contem(`${d.nome} ${d.sigla}`, q) || d.professores.length)
      return departamentos.length ? { ...u, departamentos, combinou: true } : null
    })
    .filter(Boolean)
    .sort((a, b) => b.totalProfessores - a.totalProfessores || a.nome.localeCompare(b.nome))
})

const estaAberta = (u) => abertas.value.has(u.id) || (termo.value.trim() && u.combinou)

function alternar(id) {
  const s = new Set(abertas.value)
  s.has(id) ? s.delete(id) : s.add(id)
  abertas.value = s
}
</script>

<template>
  <div class="pagina">
    <header class="cabecalho-pagina">
      <div>
        <div class="sobretitulo">Explorar</div>
        <h1>Estrutura acadêmica</h1>
        <p>Unidades, seus departamentos e os professores de cada um.</p>
      </div>
      <div class="acoes">
        <button class="botao" @click="abertas = new Set(c.estado.unidades.map((u) => u.id))">Expandir tudo</button>
        <button class="botao" @click="abertas = new Set()">Recolher</button>
      </div>
    </header>

    <div class="barra-filtros">
      <label class="busca">
        <span class="sr-only">Filtrar</span>
        <Icone nome="busca" :tamanho="16" />
        <input v-model="termo" type="search" class="campo" placeholder="Filtrar unidade, departamento ou professor…" />
      </label>
    </div>

    <div v-if="!c.estado.carregado" class="cartao"><BlocoCarregando :linhas="5" /></div>

    <div v-else-if="!arvore.length" class="cartao vazio">
      <Icone nome="estrutura" :tamanho="36" />
      <h3>Nada encontrado</h3>
    </div>

    <div v-else class="lista">
      <section v-for="u in arvore" :key="u.id" class="cartao unidade" :class="{ vazia: !u.departamentos.length }">
        <button class="cabeca" :aria-expanded="!!estaAberta(u)" @click="alternar(u.id)">
          <span class="sigla">{{ u.sigla }}</span>
          <span class="nome">
            <strong>{{ u.nome }}</strong>
            <small>
              {{ u.departamentos.length }} departamento(s) · {{ u.totalProfessores }} professor(es) ·
              {{ u.totalTccs }} orientação(ões)
            </small>
          </span>
          <Icone :nome="estaAberta(u) ? 'cima' : 'baixo'" />
        </button>

        <div v-if="estaAberta(u)" class="corpo">
          <p v-if="!u.departamentos.length" class="dica">Nenhum departamento cadastrado nesta unidade.</p>
          <div v-for="d in u.departamentos" :key="d.id" class="departamento">
            <h3>
              <Icone nome="departamento" :tamanho="16" />
              {{ d.nome }} <span class="etiqueta">{{ d.sigla }}</span>
            </h3>
            <p v-if="!d.professores.length" class="dica">Sem professores cadastrados.</p>
            <ul v-else>
              <li v-for="p in d.professores" :key="p.id">
                <RouterLink :to="`/professores/${p.id}`">
                  <span class="avatar">{{ p.nome.split(' ').map((n) => n[0]).slice(0, 2).join('') }}</span>
                  <span class="nome-prof">{{ p.nome }}</span>
                  <small>{{ p.orientacoes }} orient.</small>
                </RouterLink>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.lista {
  display: grid;
  gap: 12px;
}
.unidade.vazia {
  opacity: 0.7;
}
.cabeca {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  background: none;
  border: 0;
  cursor: pointer;
  text-align: left;
}
.sigla {
  flex: none;
  min-width: 64px;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  background: var(--primary-soft);
  color: var(--primary);
  font-weight: 600;
  font-size: 0.82rem;
  text-align: center;
}
.nome {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.nome small {
  color: var(--text-soft);
}
.corpo {
  border-top: 1px solid var(--border);
  padding: 8px 18px 18px;
}
.departamento {
  padding-top: 14px;
}
.departamento h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.98rem;
  margin-bottom: 8px;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 8px;
}
li a {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  color: var(--text);
  text-decoration: none;
}
li a:hover {
  border-color: var(--primary);
  background: var(--primary-soft);
}
.avatar {
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 0.75rem;
  font-weight: 600;
}
.nome-prof {
  flex: 1;
  font-size: 0.9rem;
}
li small {
  color: var(--text-faint);
  font-size: 0.75rem;
  white-space: nowrap;
}
</style>

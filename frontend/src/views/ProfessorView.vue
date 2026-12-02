<script setup>
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Icone from '../components/Icone.vue'
import ListaTccs from '../components/ListaTccs.vue'
import BlocoCarregando from '../components/BlocoCarregando.vue'
import { useCatalogo } from '../store/catalogo'
import { STATUS } from '../config/constantes'
import { porcentagem } from '../utils/texto'

/*
 * Perfil do professor: tudo o que ele orienta, coorienta e as bancas de que participa.
 * A API não tem esse endpoint; os dados são cruzados a partir da lista de TCCs.
 */
const route = useRoute()
const c = useCatalogo()
const id = computed(() => Number(route.params.id))
const professor = computed(() => c.professor(id.value))
const departamento = computed(() => c.departamento(professor.value?.departamento))
const unidade = computed(() => c.unidade(departamento.value?.unidade_academica))

const aba = ref('orientacoes')

const papeis = computed(() => {
  const tccs = c.estado.tccs
  const pid = id.value
  return {
    orientacoes: tccs.filter((t) => t.orientador === pid),
    coorientacoes: tccs.filter((t) => t.coorientador === pid),
    bancas: tccs.filter((t) => [t.presidente, t.primeiro_membro, t.segundo_membro].includes(pid)),
  }
})

const papelNaBanca = (t) =>
  t.presidente === id.value ? 'Presidente' : t.primeiro_membro === id.value ? '1º membro' : '2º membro'

// Distribuição de status das orientações e taxa de aprovação (aprovados / decididos).
const distribuicao = computed(() =>
  STATUS.map((s) => ({ ...s, qtd: papeis.value.orientacoes.filter((t) => t.status === s.valor).length })),
)
const taxaAprovacao = computed(() => {
  const aprov = distribuicao.value[2].qtd
  const reprov = distribuicao.value[3].qtd
  return aprov + reprov ? porcentagem(aprov, aprov + reprov) : null
})

const iniciais = computed(() =>
  (professor.value?.nome ?? '')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join(''),
)

const abas = computed(() => [
  { chave: 'orientacoes', rotulo: 'Orientações', qtd: papeis.value.orientacoes.length },
  { chave: 'coorientacoes', rotulo: 'Coorientações', qtd: papeis.value.coorientacoes.length },
  { chave: 'bancas', rotulo: 'Bancas', qtd: papeis.value.bancas.length },
])
</script>

<template>
  <div class="pagina">
    <RouterLink to="/professores" class="voltar"><Icone nome="voltar" :tamanho="16" /> Professores</RouterLink>

    <div v-if="!c.estado.carregado" class="cartao"><BlocoCarregando :linhas="4" /></div>

    <div v-else-if="!professor" class="cartao vazio">
      <Icone nome="professor" :tamanho="36" />
      <h3>Professor não encontrado</h3>
    </div>

    <template v-else>
      <header class="perfil cartao">
        <span class="avatar">{{ iniciais }}</span>
        <div class="dados">
          <div class="sobretitulo">Professor(a)</div>
          <h1>{{ professor.nome }}</h1>
          <p>
            {{ departamento?.nome }} ({{ departamento?.sigla }})
            <template v-if="unidade"> · {{ unidade.nome }}</template>
          </p>
        </div>
        <RouterLink :to="{ path: '/tccs', query: { orientador: professor.id } }" class="botao">
          Ver na lista de TCCs <Icone nome="direita" :tamanho="16" />
        </RouterLink>
      </header>

      <div class="numeros">
        <div class="cartao numero">
          <span>Orientações</span><strong>{{ papeis.orientacoes.length }}</strong>
        </div>
        <div class="cartao numero">
          <span>Coorientações</span><strong>{{ papeis.coorientacoes.length }}</strong>
        </div>
        <div class="cartao numero">
          <span>Participações em banca</span><strong>{{ papeis.bancas.length }}</strong>
        </div>
        <div class="cartao numero">
          <span>Taxa de aprovação</span>
          <strong>{{ taxaAprovacao === null ? '—' : taxaAprovacao + '%' }}</strong>
          <small>dos orientandos já avaliados</small>
        </div>
      </div>

      <div v-if="papeis.orientacoes.length" class="cartao barra-status">
        <h2>Situação dos orientandos</h2>
        <div class="barra" role="img" :aria-label="distribuicao.map((d) => `${d.rotulo}: ${d.qtd}`).join(', ')">
          <span
            v-for="d in distribuicao.filter((x) => x.qtd)"
            :key="d.valor"
            :class="'seg-' + d.classe"
            :style="{ flexGrow: d.qtd }"
            :title="`${d.rotulo}: ${d.qtd}`"
          ></span>
        </div>
        <div class="legenda">
          <span v-for="d in distribuicao" :key="d.valor" class="status" :class="d.classe">{{ d.rotulo }}: {{ d.qtd }}</span>
        </div>
      </div>

      <section class="cartao">
        <div class="abas" role="tablist">
          <button
            v-for="a in abas"
            :key="a.chave"
            role="tab"
            :aria-selected="aba === a.chave"
            :class="{ ativa: aba === a.chave }"
            @click="aba = a.chave"
          >
            {{ a.rotulo }} <span>{{ a.qtd }}</span>
          </button>
        </div>
        <ListaTccs
          v-if="aba === 'orientacoes'"
          :tccs="papeis.orientacoes"
          vazio="Este professor não orienta nenhum TCC."
        />
        <ListaTccs
          v-else-if="aba === 'coorientacoes'"
          :tccs="papeis.coorientacoes"
          vazio="Este professor não coorienta nenhum TCC."
        />
        <ListaTccs v-else :tccs="papeis.bancas" :papel="papelNaBanca" vazio="Nenhuma participação em banca." />
      </section>
    </template>
  </div>
</template>

<style scoped>
.voltar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 16px;
  color: var(--text-soft);
  font-size: 0.9rem;
}
.perfil {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
  padding: 22px;
  margin-bottom: 16px;
}
.avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--primary);
  color: var(--on-primary);
  font-family: var(--font-titulo);
  font-size: 1.5rem;
}
.dados {
  flex: 1;
  min-width: 220px;
}
.dados p {
  margin: 4px 0 0;
  color: var(--text-soft);
}
.numeros {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.numero {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
}
.numero span {
  font-size: 0.82rem;
  color: var(--text-soft);
}
.numero strong {
  font-family: var(--font-titulo);
  font-size: 1.9rem;
}
.numero small {
  color: var(--text-faint);
  font-size: 0.78rem;
}
.barra-status {
  padding: 18px;
  margin-bottom: 16px;
}
.barra-status h2 {
  font-size: 1rem;
  margin-bottom: 12px;
}
.barra {
  display: flex;
  height: 14px;
  border-radius: 999px;
  overflow: hidden;
  gap: 2px;
  margin-bottom: 12px;
}
.seg-elab {
  background: var(--st-elab);
}
.seg-enviado {
  background: var(--st-enviado);
}
.seg-aprovado {
  background: var(--st-aprovado);
}
.seg-reprovado {
  background: var(--st-reprovado);
}
.legenda {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.abas {
  display: flex;
  gap: 4px;
  padding: 8px 10px 0;
  border-bottom: 1px solid var(--border);
  overflow-x: auto;
}
.abas button {
  border: 0;
  background: none;
  padding: 10px 12px;
  cursor: pointer;
  font-weight: 500;
  color: var(--text-soft);
  border-bottom: 2px solid transparent;
  white-space: nowrap;
}
.abas button.ativa {
  color: var(--primary);
  border-bottom-color: var(--primary);
}
.abas button span {
  font-size: 0.75rem;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--surface-2);
  margin-left: 4px;
}
</style>

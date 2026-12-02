<script setup>
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Icone from '../components/Icone.vue'
import BlocoCarregando from '../components/BlocoCarregando.vue'
import { useCatalogo } from '../store/catalogo'
import { useAlterarStatus } from '../composables/useAlterarStatus'
import { SEMESTRES, STATUS, rotuloTipo } from '../config/constantes'
import { contem } from '../utils/texto'

/*
 * Quadro Kanban: cada coluna é um status. Arrastar um cartão para outra
 * coluna faz um PATCH { status } na API. Para quem usa teclado ou celular,
 * cada cartão também tem um menu "Mover para".
 */
const c = useCatalogo()
const { alterarStatus, salvando } = useAlterarStatus()

const termo = ref('')
const semestre = ref('')
const orientador = ref('')
const LIMITE_INICIAL = 25
const expandidas = ref(new Set())

const filtrados = computed(() =>
  c.estado.tccs.filter((t) => {
    if (semestre.value && t.semestre_letivo_defesa !== semestre.value) return false
    if (orientador.value && t.orientador !== Number(orientador.value)) return false
    if (termo.value.trim() && !contem(`${t.titulo} ${c.nomeAluno(t.aluno)} ${t.palavras_chave}`, termo.value.trim()))
      return false
    return true
  }),
)

const colunas = computed(() =>
  STATUS.map((s) => {
    const itens = filtrados.value.filter((t) => t.status === s.valor).sort((a, b) => a.titulo.localeCompare(b.titulo))
    const mostrarTudo = expandidas.value.has(s.valor)
    return { ...s, total: itens.length, itens: mostrarTudo ? itens : itens.slice(0, LIMITE_INICIAL) }
  }),
)

const professores = computed(() => [...c.estado.professores].sort((a, b) => a.nome.localeCompare(b.nome)))

// ---------- arrastar e soltar (HTML5 Drag and Drop) ----------
const arrastando = ref(null)
const colunaAlvo = ref(null)

function iniciarArraste(evento, tcc) {
  arrastando.value = tcc
  evento.dataTransfer.effectAllowed = 'move'
  evento.dataTransfer.setData('text/plain', String(tcc.id))
}
function terminarArraste() {
  arrastando.value = null
  colunaAlvo.value = null
}
function sobreColuna(status) {
  if (arrastando.value) colunaAlvo.value = status
}
async function soltar(status) {
  const tcc = arrastando.value
  terminarArraste()
  if (tcc) await alterarStatus(tcc, status)
}

function mostrarTudo(status) {
  expandidas.value = new Set(expandidas.value).add(status)
}
</script>

<template>
  <div class="pagina larga">
    <header class="cabecalho-pagina">
      <div>
        <div class="sobretitulo">Trabalhos</div>
        <h1>Quadro de status</h1>
        <p>Arraste um cartão para outra coluna para mudar o status do TCC.</p>
      </div>
    </header>

    <div class="barra-filtros">
      <label class="busca">
        <span class="sr-only">Filtrar cartões</span>
        <Icone nome="busca" :tamanho="16" />
        <input v-model="termo" type="search" class="campo" placeholder="Filtrar por título, aluno ou palavra-chave…" />
      </label>
      <select v-model="semestre" class="campo" aria-label="Semestre">
        <option value="">Qualquer semestre</option>
        <option v-for="s in [...SEMESTRES].reverse()" :key="s" :value="s">{{ s }}</option>
      </select>
      <select v-model="orientador" class="campo" aria-label="Orientador">
        <option value="">Qualquer orientador</option>
        <option v-for="p in professores" :key="p.id" :value="String(p.id)">{{ p.nome }}</option>
      </select>
    </div>

    <div v-if="!c.estado.carregado" class="cartao"><BlocoCarregando /></div>

    <div v-else class="quadro">
      <section
        v-for="col in colunas"
        :key="col.valor"
        class="coluna"
        :class="[col.classe, { alvo: colunaAlvo === col.valor && arrastando?.status !== col.valor }]"
        :aria-label="`${col.rotulo}: ${col.total} TCCs`"
        @dragover.prevent="sobreColuna(col.valor)"
        @dragenter.prevent="sobreColuna(col.valor)"
        @drop.prevent="soltar(col.valor)"
      >
        <header class="topo-coluna">
          <span class="status" :class="col.classe">{{ col.rotulo }}</span>
          <span class="total">{{ col.total }}</span>
        </header>
        <p class="descricao">{{ col.descricao }}</p>

        <div class="cartoes">
          <article
            v-for="t in col.itens"
            :key="t.id"
            class="cartao-tcc"
            :class="{ arrastando: arrastando?.id === t.id, salvando: salvando.has(t.id) }"
            draggable="true"
            @dragstart="iniciarArraste($event, t)"
            @dragend="terminarArraste"
          >
            <div class="linha-topo">
              <span class="tipo">{{ rotuloTipo(t.tipo) }}</span>
              <Icone v-if="salvando.has(t.id)" nome="carregando" :tamanho="14" class="girando" />
              <Icone v-else nome="arrastar" :tamanho="14" class="pegador" />
            </div>
            <RouterLink :to="`/tccs/${t.id}`" class="titulo" draggable="false">{{ t.titulo }}</RouterLink>
            <p class="aluno"><Icone nome="aluno" :tamanho="13" /> {{ c.nomeAluno(t.aluno) }}</p>
            <p class="aluno"><Icone nome="professor" :tamanho="13" /> {{ c.nomeProfessor(t.orientador) }}</p>
            <footer>
              <span v-if="t.semestre_letivo_defesa" class="etiqueta">{{ t.semestre_letivo_defesa }}</span>
              <span v-if="t.arquivo" class="etiqueta pdf" title="Possui PDF"><Icone nome="pdf" :tamanho="12" /> PDF</span>
              <span v-else class="etiqueta sem-pdf" title="Sem PDF">sem PDF</span>
              <select
                class="mover"
                :value="t.status"
                :disabled="salvando.has(t.id)"
                :aria-label="`Mover ${t.titulo} para outro status`"
                @change="alterarStatus(t, $event.target.value).then(() => ($event.target.value = t.status))"
              >
                <option v-for="s in STATUS" :key="s.valor" :value="s.valor">{{ s.valor === t.status ? 'Mover para…' : s.rotulo }}</option>
              </select>
            </footer>
          </article>

          <p v-if="!col.total" class="coluna-vazia">Nenhum TCC aqui.</p>
          <button v-if="col.total > col.itens.length" class="botao pequeno fantasma mais" @click="mostrarTudo(col.valor)">
            Mostrar mais {{ col.total - col.itens.length }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.pagina.larga {
  max-width: 1500px;
}
.quadro {
  display: grid;
  grid-template-columns: repeat(4, minmax(250px, 1fr));
  gap: 14px;
  align-items: start;
  overflow-x: auto;
  padding-bottom: 8px;
}
.coluna {
  display: flex;
  flex-direction: column;
  background: var(--surface-2);
  border: 2px solid transparent;
  border-radius: var(--radius);
  padding: 12px;
  min-height: 300px;
  transition: border-color 0.15s, background 0.15s;
}
.coluna.alvo {
  border-style: dashed;
  border-color: var(--primary);
  background: var(--primary-soft);
}
.coluna.elab {
  border-top: 4px solid var(--st-elab);
}
.coluna.enviado {
  border-top: 4px solid var(--st-enviado);
}
.coluna.aprovado {
  border-top: 4px solid var(--st-aprovado);
}
.coluna.reprovado {
  border-top: 4px solid var(--st-reprovado);
}
.topo-coluna {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.total {
  font-family: var(--font-titulo);
  font-size: 1.2rem;
  font-weight: 650;
}
.descricao {
  font-size: 0.78rem;
  color: var(--text-soft);
  margin: 6px 0 12px;
}
.cartoes {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: calc(100vh - 300px);
  min-height: 120px;
  overflow-y: auto;
  padding: 2px;
}
.cartao-tcc {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 10px 12px;
  box-shadow: var(--shadow-sm);
  cursor: grab;
  transition: transform 0.1s, box-shadow 0.1s, opacity 0.1s;
}
.cartao-tcc:hover {
  box-shadow: var(--shadow);
}
.cartao-tcc:active {
  cursor: grabbing;
}
.cartao-tcc.arrastando {
  opacity: 0.4;
  transform: rotate(2deg);
}
.cartao-tcc.salvando {
  opacity: 0.7;
}
.linha-topo {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}
.tipo {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-faint);
  font-weight: 600;
}
.pegador {
  color: var(--text-faint);
}
.titulo {
  display: block;
  color: var(--text);
  font-weight: 600;
  font-size: 0.9rem;
  line-height: 1.35;
  margin-bottom: 6px;
}
.titulo:hover {
  color: var(--primary);
}
.aluno {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0;
  font-size: 0.8rem;
  color: var(--text-soft);
}
footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
}
.etiqueta.pdf {
  color: var(--danger);
}
.sem-pdf {
  opacity: 0.6;
}
.mover {
  margin-left: auto;
  font-size: 0.75rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 2px 4px;
  background: var(--surface);
  cursor: pointer;
}
.coluna-vazia {
  text-align: center;
  color: var(--text-faint);
  font-size: 0.85rem;
  padding: 24px 0;
}
.mais {
  align-self: center;
}
@media (max-width: 760px) {
  .quadro {
    grid-template-columns: repeat(4, 82vw);
    scroll-snap-type: x mandatory;
  }
  .coluna {
    scroll-snap-align: start;
  }
  .cartoes {
    max-height: none;
  }
}
</style>

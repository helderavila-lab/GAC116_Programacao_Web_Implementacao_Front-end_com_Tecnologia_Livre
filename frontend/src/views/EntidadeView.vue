<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icone from '../components/Icone.vue'
import Paginacao from '../components/Paginacao.vue'
import BlocoCarregando from '../components/BlocoCarregando.vue'
import { ENTIDADES } from '../config/entidades'
import { useCatalogo } from '../store/catalogo'
import { mensagemErro } from '../api/client'
import { baixarCsv, contem, debounce, normalizar } from '../utils/texto'

const props = defineProps({ tipo: { type: String, required: true } })
const route = useRoute()
const router = useRouter()
const c = useCatalogo()

const config = computed(() => ENTIDADES[props.tipo])

const POR_PAGINA = 15
const termo = ref(route.query.q ?? '')
const pagina = ref(1)
const ordem = ref({ chave: 'nome', direcao: 1 })

// Resultado da busca feita na API (?search=) — só para alunos e professores.
const resultadoApi = ref(null)
const buscandoApi = ref(false)
const erroApi = ref(null)

const buscarNaApi = debounce(async (q) => {
  if (!q) {
    resultadoApi.value = null
    buscandoApi.value = false
    return
  }
  try {
    const dados = await config.value.api.listar({ search: q })
    if (q === termo.value.trim()) resultadoApi.value = dados // ignora respostas atrasadas
    erroApi.value = null
  } catch (e) {
    erroApi.value = mensagemErro(e)
  } finally {
    if (q === termo.value.trim()) buscandoApi.value = false
  }
}, 300)

watch(
  termo,
  (valor) => {
    pagina.value = 1
    const q = valor.trim()
    router.replace({ query: { ...route.query, q: q || undefined } })
    if (config.value.buscaNaApi) {
      buscandoApi.value = !!q
      buscarNaApi(q)
    }
  },
)
onMounted(() => {
  if (config.value.buscaNaApi && termo.value.trim()) {
    buscandoApi.value = true
    buscarNaApi(termo.value.trim())
  }
})

const linhas = computed(() => {
  const cfg = config.value
  const q = termo.value.trim()
  let itens
  if (cfg.buscaNaApi && q) {
    itens = resultadoApi.value ?? []
  } else {
    itens = c.estado[cfg.chaveEstado]
    if (q) itens = itens.filter((item) => cfg.colunas.some((col) => contem(col.valor(item, c), q)))
  }
  // Pré-calcula os valores das colunas uma vez por linha.
  const lista = itens.map((item) => ({
    item,
    valores: Object.fromEntries(cfg.colunas.map((col) => [col.chave, col.valor(item, c)])),
  }))
  const { chave, direcao } = ordem.value
  return lista.sort((a, b) => {
    const va = a.valores[chave]
    const vb = b.valores[chave]
    const r = typeof va === 'number' ? va - vb : normalizar(va).localeCompare(normalizar(vb))
    return r * direcao
  })
})

const paginaAtual = computed(() => linhas.value.slice((pagina.value - 1) * POR_PAGINA, pagina.value * POR_PAGINA))

function ordenarPor(chave) {
  ordem.value = { chave, direcao: ordem.value.chave === chave ? -ordem.value.direcao : 1 }
}

function abrir(item) {
  const destino = config.value.link?.(item, c)
  if (destino) router.push(destino)
}

function exportar() {
  const cols = config.value.colunas
  baixarCsv(
    `${props.tipo}.csv`,
    cols.map((col) => col.rotulo),
    linhas.value.map((l) => cols.map((col) => l.valores[col.chave])),
  )
}

const carregando = computed(() => (!c.estado.carregado && c.estado.carregando) || buscandoApi.value)
</script>

<template>
  <div class="pagina">
    <header class="cabecalho-pagina">
      <div>
        <div class="sobretitulo">Cadastros</div>
        <h1>{{ config.titulo }}</h1>
        <p>{{ config.descricao }}</p>
      </div>
      <div class="acoes">
        <button class="botao" :disabled="!linhas.length" @click="exportar">
          <Icone nome="download" :tamanho="16" /> Exportar CSV
        </button>
      </div>
    </header>

    <div class="barra-filtros">
      <label class="busca">
        <span class="sr-only">Buscar</span>
        <Icone nome="busca" :tamanho="16" />
        <input v-model="termo" type="search" class="campo" :placeholder="config.dicaBusca" />
      </label>
      <span class="etiqueta" :title="config.buscaNaApi ? 'Usa o parâmetro ?search= do Django REST Framework' : 'A API não oferece busca para esta entidade'">
        <Icone :nome="config.buscaNaApi ? 'externo' : 'filtro'" :tamanho="12" />
        {{ config.buscaNaApi ? 'Busca feita na API' : 'Busca feita no navegador' }}
      </span>
      <span class="contagem" aria-live="polite">{{ linhas.length }} resultado(s)</span>
    </div>

    <p v-if="erroApi" class="erro-campo">{{ erroApi }}</p>

    <section class="cartao">
      <BlocoCarregando v-if="carregando" />

      <div v-else-if="!linhas.length" class="vazio">
        <Icone :nome="config.icone" :tamanho="36" />
        <h3>Nada encontrado</h3>
        <p v-if="termo">Nenhum resultado para "{{ termo }}". Tente outro termo.</p>
      </div>

      <template v-else>
        <div class="tabela-wrap">
          <table class="tabela responsiva">
            <thead>
              <tr>
                <th v-for="col in config.colunas" :key="col.chave" :class="{ num: col.numero }" :aria-sort="ordem.chave === col.chave ? (ordem.direcao === 1 ? 'ascending' : 'descending') : 'none'">
                  <button @click="ordenarPor(col.chave)">
                    {{ col.rotulo }}
                    <Icone
                      :nome="ordem.chave === col.chave ? (ordem.direcao === 1 ? 'cima' : 'baixo') : 'ordenar'"
                      :tamanho="12"
                    />
                  </button>
                </th>
                <th v-if="config.link" aria-label="Abrir"></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="linha in paginaAtual"
                :key="linha.item.id"
                :class="{ clicavel: config.link?.(linha.item, c) }"
                @click="abrir(linha.item)"
              >
                <td
                  v-for="col in config.colunas"
                  :key="col.chave"
                  :data-rotulo="col.rotulo"
                  :class="{ num: col.numero, principal: col.principal }"
                >
                  <strong v-if="col.principal">{{ linha.valores[col.chave] }}</strong>
                  <span v-else :class="{ secundario: col.secundaria }">{{ linha.valores[col.chave] }}</span>
                </td>
                <td v-if="config.link" class="seta" data-rotulo="">
                  <Icone v-if="config.link(linha.item, c)" nome="direita" :tamanho="16" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Paginacao v-model:pagina="pagina" :total="linhas.length" :por-pagina="POR_PAGINA" />
      </template>
    </section>
  </div>
</template>

<style scoped>
.seta {
  width: 32px;
  color: var(--text-faint);
}
.secundario {
  display: inline !important;
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-block !important;
  vertical-align: middle;
}
</style>

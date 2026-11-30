<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Icone from '../components/Icone.vue'
import StatusBadge from '../components/StatusBadge.vue'
import Paginacao from '../components/Paginacao.vue'
import BlocoCarregando from '../components/BlocoCarregando.vue'
import ModalPdf from '../components/ModalPdf.vue'
import { useCatalogo } from '../store/catalogo'
import { useConfirmacao } from '../composables/useConfirmacao'
import { useToast } from '../composables/useToast'
import { tccsApi } from '../api/recursos'
import { mensagemErro } from '../api/client'
import { IDIOMAS, SEMESTRES, STATUS, TIPOS, rotuloIdioma, rotuloTipo, statusPorValor } from '../config/constantes'
import { baixarCsv, contem, debounce, normalizar } from '../utils/texto'

/*
 * Lista de TCCs com busca, filtros, ordenação e paginação.
 * Os filtros ficam na URL (?status=2&curso=1…), então dá para recarregar a
 * página, voltar no navegador ou compartilhar o link sem perder a busca.
 */
const route = useRoute()
const router = useRouter()
const c = useCatalogo()
const { confirmar } = useConfirmacao()
const toast = useToast()

const POR_PAGINA = 12
const FILTROS = ['status', 'tipo', 'idioma', 'semestre', 'curso', 'orientador', 'aluno']

// Lê/escreve um parâmetro da URL como se fosse uma variável.
const parametro = (nome) =>
  computed({
    get: () => route.query[nome] ?? '',
    set: (valor) => router.replace({ query: { ...route.query, [nome]: valor || undefined, pagina: undefined } }),
  })

const filtros = Object.fromEntries(FILTROS.map((f) => [f, parametro(f)]))
const ordem = parametro('ordem')
const pagina = computed({
  get: () => Number(route.query.pagina) || 1,
  set: (p) => router.replace({ query: { ...route.query, pagina: p > 1 ? p : undefined } }),
})

// O texto digitado só vai para a URL depois de uma pausa (debounce).
const termo = ref(route.query.q ?? '')
const enviarTermo = debounce((q) => router.replace({ query: { ...route.query, q: q || undefined, pagina: undefined } }), 250)
watch(termo, (q) => enviarTermo(q.trim()))
watch(
  () => route.query.q,
  (q) => {
    if ((q ?? '') !== termo.value.trim()) termo.value = q ?? ''
  },
)

const ORDENS = {
  '': { rotulo: 'Título (A–Z)', fn: (a, b) => normalizar(a.titulo).localeCompare(normalizar(b.titulo)) },
  semestre: {
    rotulo: 'Defesa mais recente',
    fn: (a, b) => (b.semestre_letivo_defesa ?? '').localeCompare(a.semestre_letivo_defesa ?? ''),
  },
  status: { rotulo: 'Status', fn: (a, b) => a.status.localeCompare(b.status) },
  aluno: { rotulo: 'Nome do aluno', fn: (a, b) => normalizar(c.nomeAluno(a.aluno)).localeCompare(normalizar(c.nomeAluno(b.aluno))) },
  recentes: { rotulo: 'Cadastrados por último', fn: (a, b) => b.id - a.id },
}

const resultado = computed(() => {
  const f = Object.fromEntries(FILTROS.map((k) => [k, filtros[k].value]))
  const q = (route.query.q ?? '').trim()
  const lista = c.estado.tccs.filter((t) => {
    if (f.status && t.status !== f.status) return false
    if (f.tipo && t.tipo !== f.tipo) return false
    if (f.idioma && t.idioma !== f.idioma) return false
    if (f.semestre && t.semestre_letivo_defesa !== f.semestre) return false
    if (f.curso && c.aluno(t.aluno)?.curso !== Number(f.curso)) return false
    if (f.orientador && t.orientador !== Number(f.orientador)) return false
    if (f.aluno && t.aluno !== Number(f.aluno)) return false
    if (q) {
      const texto = `${t.titulo} ${t.resumo} ${t.palavras_chave} ${c.nomeAluno(t.aluno)} ${c.nomeProfessor(t.orientador)}`
      if (!contem(texto, q)) return false
    }
    return true
  })
  return lista.sort((ORDENS[ordem.value] ?? ORDENS['']).fn)
})

const paginaAtual = computed(() => resultado.value.slice((pagina.value - 1) * POR_PAGINA, pagina.value * POR_PAGINA))

// "Chips" com os filtros ativos, para o usuário ver e remover cada um.
const chips = computed(() => {
  const nomes = {
    status: (v) => statusPorValor(v)?.rotulo,
    tipo: rotuloTipo,
    idioma: rotuloIdioma,
    semestre: (v) => `Defesa ${v}`,
    curso: (v) => c.curso(v)?.nome,
    orientador: (v) => `Orientador: ${c.nomeProfessor(v)}`,
    aluno: (v) => `Aluno: ${c.nomeAluno(v)}`,
  }
  return FILTROS.filter((f) => filtros[f].value).map((f) => ({ chave: f, rotulo: nomes[f](filtros[f].value) }))
})

function limparFiltros() {
  termo.value = ''
  router.replace({ query: {} })
}

const professoresOrdenados = computed(() => [...c.estado.professores].sort((a, b) => a.nome.localeCompare(b.nome)))
const cursosOrdenados = computed(() => [...c.estado.cursos].sort((a, b) => a.nome.localeCompare(b.nome)))

const pdfAberto = ref(null)

async function excluir(tcc) {
  const ok = await confirmar({
    titulo: 'Excluir TCC?',
    mensagem: `"${tcc.titulo}" será removido permanentemente, junto com o PDF. Essa ação não pode ser desfeita.`,
    textoConfirmar: 'Excluir',
    perigo: true,
  })
  if (!ok) return
  try {
    await tccsApi.remover(tcc.id)
    c.removerTccLocal(tcc.id)
    toast.sucesso('TCC excluído.')
  } catch (e) {
    toast.erro(mensagemErro(e))
  }
}

function exportar() {
  baixarCsv(
    'tccs.csv',
    ['ID', 'Título', 'Aluno', 'Curso', 'Orientador', 'Tipo', 'Idioma', 'Semestre', 'Status', 'Palavras-chave', 'PDF'],
    resultado.value.map((t) => [
      t.id,
      t.titulo,
      c.nomeAluno(t.aluno),
      c.cursoDoAluno(t.aluno)?.nome,
      c.nomeProfessor(t.orientador),
      rotuloTipo(t.tipo),
      rotuloIdioma(t.idioma),
      t.semestre_letivo_defesa,
      t.status_display,
      t.palavras_chave,
      t.arquivo ?? '',
    ]),
  )
}

const contagemStatus = computed(() =>
  STATUS.map((s) => ({ ...s, qtd: c.estado.tccs.filter((t) => t.status === s.valor).length })),
)
</script>

<template>
  <div class="pagina">
    <header class="cabecalho-pagina">
      <div>
        <div class="sobretitulo">Trabalhos</div>
        <h1>Trabalhos de Conclusão de Curso</h1>
        <p>Busque, filtre e gerencie todos os TCCs cadastrados.</p>
      </div>
      <div class="acoes">
        <button class="botao" :disabled="!resultado.length" @click="exportar">
          <Icone nome="download" :tamanho="16" /> Exportar CSV
        </button>
        <RouterLink to="/tccs/novo" class="botao primario"><Icone nome="mais" :tamanho="16" /> Cadastrar TCC</RouterLink>
      </div>
    </header>

    <!-- Atalhos por status -->
    <div class="atalhos" role="group" aria-label="Filtrar por status">
      <button class="atalho" :class="{ ativo: !filtros.status.value }" @click="filtros.status.value = ''">
        Todos <span>{{ c.estado.tccs.length }}</span>
      </button>
      <button
        v-for="s in contagemStatus"
        :key="s.valor"
        class="atalho"
        :class="[s.classe, { ativo: filtros.status.value === s.valor }]"
        @click="filtros.status.value = filtros.status.value === s.valor ? '' : s.valor"
      >
        {{ s.rotulo }} <span>{{ s.qtd }}</span>
      </button>
    </div>

    <div class="barra-filtros">
      <label class="busca">
        <span class="sr-only">Buscar TCC</span>
        <Icone nome="busca" :tamanho="16" />
        <input v-model="termo" type="search" class="campo" placeholder="Título, resumo, palavra-chave, aluno ou orientador…" />
      </label>
      <select v-model="filtros.tipo.value" class="campo" aria-label="Tipo">
        <option value="">Todos os tipos</option>
        <option v-for="t in TIPOS" :key="t.valor" :value="t.valor">{{ t.rotulo }}</option>
      </select>
      <select v-model="filtros.semestre.value" class="campo" aria-label="Semestre de defesa">
        <option value="">Qualquer semestre</option>
        <option v-for="s in [...SEMESTRES].reverse()" :key="s" :value="s">{{ s }}</option>
      </select>
      <select v-model="filtros.curso.value" class="campo" aria-label="Curso">
        <option value="">Todos os cursos</option>
        <option v-for="cu in cursosOrdenados" :key="cu.id" :value="String(cu.id)">{{ cu.nome }}</option>
      </select>
      <select v-model="filtros.orientador.value" class="campo" aria-label="Orientador">
        <option value="">Qualquer orientador</option>
        <option v-for="p in professoresOrdenados" :key="p.id" :value="String(p.id)">{{ p.nome }}</option>
      </select>
      <select v-model="filtros.idioma.value" class="campo" aria-label="Idioma">
        <option value="">Qualquer idioma</option>
        <option v-for="i in IDIOMAS" :key="i.valor" :value="i.valor">{{ i.rotulo }}</option>
      </select>
    </div>

    <div class="linha-resumo">
      <span class="contagem" aria-live="polite">
        <strong>{{ resultado.length }}</strong> TCC(s) encontrado(s)
      </span>
      <span v-for="chip in chips" :key="chip.chave" class="etiqueta">
        {{ chip.rotulo }}
        <button :aria-label="`Remover filtro ${chip.rotulo}`" @click="filtros[chip.chave].value = ''">
          <Icone nome="fechar" :tamanho="12" />
        </button>
      </span>
      <button v-if="chips.length || termo" class="botao pequeno fantasma" @click="limparFiltros">Limpar tudo</button>
      <label class="ordem">
        <span>Ordenar:</span>
        <select v-model="ordem" class="campo">
          <option v-for="(o, chave) in ORDENS" :key="chave" :value="chave">{{ o.rotulo }}</option>
        </select>
      </label>
    </div>

    <section class="cartao">
      <BlocoCarregando v-if="!c.estado.carregado" :linhas="8" />

      <div v-else-if="!resultado.length" class="vazio">
        <Icone nome="livro" :tamanho="36" />
        <h3>Nenhum TCC encontrado</h3>
        <p>Ajuste a busca ou os filtros.</p>
        <button v-if="chips.length || termo" class="botao" @click="limparFiltros">Limpar filtros</button>
      </div>

      <template v-else>
        <div class="tabela-wrap">
          <table class="tabela responsiva">
            <thead>
              <tr>
                <th>Trabalho</th>
                <th>Orientador</th>
                <th>Tipo</th>
                <th>Defesa</th>
                <th>Status</th>
                <th><span class="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in paginaAtual" :key="t.id">
                <td class="principal">
                  <RouterLink :to="`/tccs/${t.id}`" class="titulo">{{ t.titulo }}</RouterLink>
                  <span class="secundario">
                    {{ c.nomeAluno(t.aluno) }}
                    <template v-if="c.cursoDoAluno(t.aluno)"> · {{ c.cursoDoAluno(t.aluno).sigla }}</template>
                  </span>
                </td>
                <td data-rotulo="Orientador">
                  <RouterLink :to="`/professores/${t.orientador}`" class="discreto">{{ c.nomeProfessor(t.orientador) }}</RouterLink>
                </td>
                <td data-rotulo="Tipo">{{ rotuloTipo(t.tipo) }}</td>
                <td data-rotulo="Defesa">{{ t.semestre_letivo_defesa || '—' }}</td>
                <td data-rotulo="Status"><StatusBadge :status="t.status" /></td>
                <td data-rotulo="" class="col-acoes">
                  <div class="acoes-linha">
                    <button
                      class="botao icone pequeno fantasma pdf"
                      :disabled="!t.arquivo"
                      :title="t.arquivo ? 'Ver PDF' : 'Sem PDF'"
                      :aria-label="t.arquivo ? 'Ver PDF' : 'Sem PDF'"
                      @click="pdfAberto = t"
                    >
                      <Icone nome="pdf" :tamanho="16" />
                    </button>
                    <RouterLink :to="`/tccs/${t.id}/editar`" class="botao icone pequeno fantasma" title="Editar" aria-label="Editar">
                      <Icone nome="editar" :tamanho="16" />
                    </RouterLink>
                    <button class="botao icone pequeno fantasma perigo-texto" title="Excluir" aria-label="Excluir" @click="excluir(t)">
                      <Icone nome="lixo" :tamanho="16" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Paginacao v-model:pagina="pagina" :total="resultado.length" :por-pagina="POR_PAGINA" />
      </template>
    </section>

    <ModalPdf v-if="pdfAberto" :url="pdfAberto.arquivo" :titulo="pdfAberto.titulo" @fechar="pdfAberto = null" />
  </div>
</template>

<style scoped>
.atalhos {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.atalho {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  cursor: pointer;
  font-weight: 500;
  font-size: 0.88rem;
}
.atalho span {
  font-size: 0.75rem;
  color: var(--text-soft);
  font-variant-numeric: tabular-nums;
}
.atalho.ativo {
  background: var(--primary);
  border-color: var(--primary);
  color: var(--on-primary);
}
.atalho.ativo span {
  color: inherit;
  opacity: 0.8;
}
.atalho.elab.ativo {
  background: var(--st-elab);
  border-color: var(--st-elab);
}
.atalho.enviado.ativo {
  background: var(--st-enviado);
  border-color: var(--st-enviado);
}
.atalho.aprovado.ativo {
  background: var(--st-aprovado);
  border-color: var(--st-aprovado);
}
.atalho.reprovado.ativo {
  background: var(--st-reprovado);
  border-color: var(--st-reprovado);
}
[data-tema='escuro'] .atalho.ativo {
  color: #0d1a14;
}
.linha-resumo {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.ordem {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--text-soft);
}
.ordem .campo {
  width: auto;
  min-height: 34px;
  padding: 4px 10px;
}
.titulo {
  color: var(--text);
  font-weight: 600;
}
.titulo:hover {
  color: var(--primary);
}
.discreto {
  color: var(--text);
}
.acoes-linha {
  display: flex;
  gap: 2px;
  justify-content: flex-end;
}
.col-acoes {
  width: 1%;
}
.pdf:not(:disabled) {
  color: var(--danger);
}
.perigo-texto:hover {
  color: var(--danger);
}
@media (max-width: 760px) {
  .ordem {
    margin-left: 0;
  }
  .barra-filtros select.campo {
    flex: 1 1 45%;
    min-width: 0;
  }
}
</style>

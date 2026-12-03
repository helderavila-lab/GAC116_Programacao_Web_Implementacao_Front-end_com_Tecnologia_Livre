<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import Icone from '../components/Icone.vue'
import SeletorBusca from '../components/SeletorBusca.vue'
import UploadPdf from '../components/UploadPdf.vue'
import StatusBadge from '../components/StatusBadge.vue'
import BlocoCarregando from '../components/BlocoCarregando.vue'
import { useCatalogo } from '../store/catalogo'
import { useToast } from '../composables/useToast'
import { useConfirmacao } from '../composables/useConfirmacao'
import { tccsApi } from '../api/recursos'
import { errosPorCampo, mensagemErro } from '../api/client'
import { IDIOMAS, SEMESTRES, STATUS, TIPOS, rotuloIdioma, rotuloTipo } from '../config/constantes'
import { formatarBytes, normalizar } from '../utils/texto'

/*
 * Cadastro/edição de TCC dividido em etapas (wizard).
 * Cada etapa é validada antes de avançar, com regras que a API não verifica
 * (ex.: o mesmo professor não pode ocupar duas vagas na banca).
 */
const route = useRoute()
const router = useRouter()
const c = useCatalogo()
const toast = useToast()
const { confirmar } = useConfirmacao()

const id = computed(() => (route.params.id ? Number(route.params.id) : null))
const editando = computed(() => id.value !== null)

const VAZIO = {
  titulo: '',
  resumo: '',
  palavras_chave: '',
  tipo: '',
  idioma: 'PT',
  semestre_letivo_defesa: '',
  status: '0',
  aluno: null,
  orientador: null,
  coorientador: null,
  presidente: null,
  primeiro_membro: null,
  segundo_membro: null,
}

const ETAPAS = [
  { titulo: 'Informações', descricao: 'Título, resumo e classificação', campos: ['titulo', 'resumo', 'palavras_chave', 'tipo', 'idioma', 'semestre_letivo_defesa', 'status'] },
  { titulo: 'Orientação', descricao: 'Aluno, orientador e coorientador', campos: ['aluno', 'orientador', 'coorientador'] },
  { titulo: 'Banca', descricao: 'Presidente e membros avaliadores', campos: ['presidente', 'primeiro_membro', 'segundo_membro'] },
  { titulo: 'Arquivo', descricao: 'PDF do trabalho', campos: ['arquivo'] },
  { titulo: 'Revisão', descricao: 'Confira e salve', campos: [] },
]

const form = reactive({ ...VAZIO })
const palavras = ref([])
const novaPalavra = ref('')
const arquivo = ref(null)
const arquivoAtual = ref(null)
const erros = ref({})
const etapa = ref(0)
const maiorEtapa = ref(0)
const carregando = ref(true)
const naoEncontrado = ref(false)
const enviando = ref(false)
const progresso = ref(null)
const salvo = ref(false)
const original = ref('')

// ---------- carregar dados ----------
const fotografia = () => JSON.stringify({ form, arquivo: arquivo.value?.name ?? null })

onMounted(async () => {
  await c.carregarTudo()
  if (editando.value) {
    let tcc = c.tcc(id.value)
    if (!tcc) {
      try {
        tcc = await tccsApi.obter(id.value)
      } catch {
        naoEncontrado.value = true
        carregando.value = false
        return
      }
    }
    for (const campo of Object.keys(VAZIO)) form[campo] = tcc[campo] ?? VAZIO[campo]
    palavras.value = (tcc.palavras_chave ?? '').split(',').map((p) => p.trim()).filter(Boolean)
    arquivoAtual.value = tcc.arquivo
    maiorEtapa.value = ETAPAS.length - 1 // na edição, todas as etapas ficam liberadas
  }
  await nextTick() // deixa os "watch" acima ajustarem o formulário antes da foto
  original.value = fotografia()
  carregando.value = false
})

watch(palavras, (lista) => (form.palavras_chave = lista.join(', ')), { deep: true })

// Sugestão comum: o orientador preside a banca.
watch(
  () => form.orientador,
  (novo, antigo) => {
    if (!form.presidente || form.presidente === antigo) form.presidente = novo
  },
)

// ---------- palavras-chave ----------
function adicionarPalavras() {
  const novas = novaPalavra.value.split(',').map((p) => p.trim()).filter(Boolean)
  for (const p of novas) {
    if (!palavras.value.some((x) => normalizar(x) === normalizar(p))) palavras.value.push(p)
  }
  novaPalavra.value = ''
}
function teclaPalavra(e) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault()
    adicionarPalavras()
  } else if (e.key === 'Backspace' && !novaPalavra.value && palavras.value.length) {
    palavras.value.pop()
  }
}

// ---------- opções dos seletores ----------
const porNome = (a, b) => a.nome.localeCompare(b.nome)

const opcoesAluno = computed(() =>
  [...c.estado.alunos].sort(porNome).map((a) => {
    const outro = c.tccsDoAluno(a.id).find((t) => t.id !== id.value)
    return {
      valor: a.id,
      rotulo: a.nome,
      detalhe: `${a.matricula} · ${c.curso(a.curso)?.sigla ?? ''}${outro ? ' · já tem TCC' : ''}`,
    }
  }),
)

/** Opções de professor; `bloqueios` = { idProfessor: 'motivo' } desabilita alguns. */
function opcoesProfessor(bloqueios = {}) {
  return [...c.estado.professores].sort(porNome).map((p) => ({
    valor: p.id,
    rotulo: p.nome,
    detalhe: c.departamento(p.departamento)?.sigla,
    desabilitado: bloqueios[p.id] || null,
  }))
}

const BANCA = ['presidente', 'primeiro_membro', 'segundo_membro']
const ROTULOS = {
  presidente: 'Presidente',
  primeiro_membro: '1º membro',
  segundo_membro: '2º membro',
}

function bloqueiosBanca(campo) {
  const b = {}
  for (const outro of BANCA) {
    if (outro !== campo && form[outro]) b[form[outro]] = `já é ${ROTULOS[outro].toLowerCase()}`
  }
  return b
}

const outroTccDoAluno = computed(() => form.aluno && c.tccsDoAluno(form.aluno).find((t) => t.id !== id.value))

// ---------- validação ----------
function validar(indice) {
  const e = {}
  if (indice === 0) {
    if (form.titulo.trim().length < 5) e.titulo = 'Informe um título com pelo menos 5 caracteres.'
    else if (form.titulo.length > 255) e.titulo = 'O título pode ter no máximo 255 caracteres.'
    if (form.resumo.trim().length < 20) e.resumo = 'O resumo precisa ter pelo menos 20 caracteres.'
    if (!palavras.value.length) e.palavras_chave = 'Adicione ao menos uma palavra-chave (Enter para adicionar).'
    else if (form.palavras_chave.length > 255) e.palavras_chave = 'As palavras-chave passaram do limite de 255 caracteres.'
    if (!form.tipo) e.tipo = 'Escolha o tipo do trabalho.'
    if (!form.idioma) e.idioma = 'Escolha o idioma.'
  }
  if (indice === 1) {
    if (!form.aluno) e.aluno = 'Selecione o aluno autor do trabalho.'
    if (!form.orientador) e.orientador = 'Selecione o orientador.'
    if (form.coorientador && form.coorientador === form.orientador)
      e.coorientador = 'O coorientador não pode ser o próprio orientador.'
  }
  if (indice === 2) {
    for (const campo of BANCA) if (!form[campo]) e[campo] = `Selecione o ${ROTULOS[campo].toLowerCase()} da banca.`
    const escolhidos = BANCA.map((k) => form[k]).filter(Boolean)
    if (new Set(escolhidos).size !== escolhidos.length) e.banca = 'Um mesmo professor não pode ocupar duas vagas na banca.'
  }
  return e
}

// Quando o usuário corrige um campo, a mensagem de erro dele some na hora
// (mas não aparecem erros novos em campos que ele ainda nem tocou).
watch(
  [form, palavras],
  () => {
    const atuais = Object.keys(erros.value)
    if (!atuais.length) return
    const novos = validar(etapa.value)
    erros.value = Object.fromEntries(atuais.filter((k) => novos[k]).map((k) => [k, novos[k]]))
  },
  { deep: true },
)

async function focarPrimeiroErro() {
  await nextTick()
  document.querySelector('.invalido, .erro-campo')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function avancar() {
  erros.value = validar(etapa.value)
  if (Object.keys(erros.value).length) return focarPrimeiroErro()
  etapa.value++
  maiorEtapa.value = Math.max(maiorEtapa.value, etapa.value)
}

function irPara(indice) {
  if (indice <= etapa.value) {
    erros.value = {}
    etapa.value = indice
    return
  }
  if (indice > maiorEtapa.value) return
  // Para pular para frente, as etapas do meio precisam estar válidas.
  for (let i = etapa.value; i < indice; i++) {
    const e = validar(i)
    if (Object.keys(e).length) {
      etapa.value = i
      erros.value = e
      return focarPrimeiroErro()
    }
  }
  erros.value = {}
  etapa.value = indice
}

// ---------- salvar ----------
async function salvar() {
  for (let i = 0; i < 3; i++) {
    const e = validar(i)
    if (Object.keys(e).length) {
      etapa.value = i
      erros.value = e
      toast.erro('Há campos a corrigir antes de salvar.')
      return focarPrimeiroErro()
    }
  }
  enviando.value = true
  progresso.value = arquivo.value ? 0 : null
  try {
    const tcc = await tccsApi.salvar(
      { ...form },
      { id: id.value, arquivo: arquivo.value, aoProgredir: (p) => (progresso.value = p) },
    )
    c.salvarTccLocal(tcc)
    salvo.value = true
    toast.sucesso(editando.value ? 'TCC atualizado com sucesso.' : 'TCC cadastrado com sucesso!')
    router.push(`/tccs/${tcc.id}`)
  } catch (erro) {
    const porCampo = errosPorCampo(erro)
    if (porCampo) {
      erros.value = porCampo
      const indice = ETAPAS.findIndex((et) => et.campos.some((campo) => porCampo[campo]))
      if (indice >= 0) etapa.value = indice
      toast.erro(`A API recusou os dados: ${mensagemErro(erro)}`)
    } else {
      toast.erro(mensagemErro(erro))
    }
  } finally {
    enviando.value = false
    progresso.value = null
  }
}

// ---------- aviso de alterações não salvas ----------
const sujo = computed(() => !carregando.value && !salvo.value && fotografia() !== original.value)

onBeforeRouteLeave(() => {
  if (!sujo.value) return true
  return confirmar({
    titulo: 'Descartar alterações?',
    mensagem: 'Você preencheu dados que ainda não foram salvos.',
    textoConfirmar: 'Descartar',
    perigo: true,
  })
})
function antesDeSair(e) {
  if (sujo.value) e.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', antesDeSair))
onBeforeUnmount(() => window.removeEventListener('beforeunload', antesDeSair))

const resumoBanca = computed(() => BANCA.map((k) => ({ rotulo: ROTULOS[k], nome: c.nomeProfessor(form[k]) })))
</script>

<template>
  <div class="pagina">
    <RouterLink :to="editando ? `/tccs/${id}` : '/tccs'" class="voltar">
      <Icone nome="voltar" :tamanho="16" /> {{ editando ? 'Voltar ao TCC' : 'TCCs' }}
    </RouterLink>

    <header class="cabecalho-pagina">
      <div>
        <div class="sobretitulo">{{ editando ? 'Edição' : 'Novo cadastro' }}</div>
        <h1>{{ editando ? 'Editar TCC' : 'Cadastrar TCC' }}</h1>
        <p>Preencha as etapas. Você pode voltar a qualquer etapa já visitada.</p>
      </div>
    </header>

    <div v-if="carregando" class="cartao"><BlocoCarregando :linhas="6" /></div>

    <div v-else-if="naoEncontrado" class="cartao vazio">
      <Icone nome="livro" :tamanho="36" />
      <h3>TCC não encontrado</h3>
      <RouterLink to="/tccs" class="botao">Voltar para a lista</RouterLink>
    </div>

    <div v-else class="assistente">
      <!-- Indicador de etapas -->
      <ol class="etapas" aria-label="Etapas do cadastro">
        <li
          v-for="(et, i) in ETAPAS"
          :key="et.titulo"
          :class="{ atual: i === etapa, feita: i < etapa || (i <= maiorEtapa && i !== etapa), bloqueada: i > maiorEtapa }"
        >
          <button type="button" :disabled="i > maiorEtapa" :aria-current="i === etapa ? 'step' : undefined" @click="irPara(i)">
            <span class="bolinha">
              <Icone v-if="i < etapa" nome="check" :tamanho="14" />
              <template v-else>{{ i + 1 }}</template>
            </span>
            <span class="texto">
              <strong>{{ et.titulo }}</strong>
              <small>{{ et.descricao }}</small>
            </span>
          </button>
        </li>
      </ol>

      <form class="cartao formulario" novalidate @submit.prevent="etapa === ETAPAS.length - 1 ? salvar() : avancar()">
        <!-- Etapa 1: informações -->
        <section v-if="etapa === 0" class="secao">
          <h2>Informações do trabalho</h2>

          <div class="grupo-campo">
            <label for="titulo">Título</label>
            <input id="titulo" v-model="form.titulo" class="campo" :class="{ invalido: erros.titulo }" maxlength="255" placeholder="Ex.: Sistema Web para Gestão de TCCs" />
            <div class="linha-dica">
              <span v-if="erros.titulo" class="erro-campo">{{ erros.titulo }}</span>
              <span class="dica contador">{{ form.titulo.length }}/255</span>
            </div>
          </div>

          <div class="grupo-campo">
            <label for="resumo">Resumo</label>
            <textarea id="resumo" v-model="form.resumo" class="campo" :class="{ invalido: erros.resumo }" rows="6" placeholder="Descreva o objetivo, o método e os resultados do trabalho…"></textarea>
            <div class="linha-dica">
              <span v-if="erros.resumo" class="erro-campo">{{ erros.resumo }}</span>
              <span class="dica contador">{{ form.resumo.trim().split(/\s+/).filter(Boolean).length }} palavras</span>
            </div>
          </div>

          <div class="grupo-campo">
            <label for="palavra">Palavras-chave</label>
            <div class="campo tags" :class="{ invalido: erros.palavras_chave }" @click="$refs.inputPalavra.focus()">
              <span v-for="(p, i) in palavras" :key="p" class="etiqueta">
                {{ p }}
                <button type="button" :aria-label="`Remover ${p}`" @click.stop="palavras.splice(i, 1)">
                  <Icone nome="fechar" :tamanho="12" />
                </button>
              </span>
              <input
                id="palavra"
                ref="inputPalavra"
                v-model="novaPalavra"
                :placeholder="palavras.length ? '' : 'Digite e pressione Enter'"
                @keydown="teclaPalavra"
                @blur="adicionarPalavras"
              />
            </div>
            <span v-if="erros.palavras_chave" class="erro-campo">{{ erros.palavras_chave }}</span>
            <span v-else class="dica">Pressione Enter ou vírgula para adicionar cada palavra.</span>
          </div>

          <fieldset class="grupo-campo">
            <legend class="rotulo">Tipo de trabalho</legend>
            <div class="opcoes-cartao">
              <label v-for="t in TIPOS" :key="t.valor" class="opcao" :class="{ marcada: form.tipo === t.valor }">
                <input v-model="form.tipo" type="radio" name="tipo" :value="t.valor" />
                {{ t.rotulo }}
              </label>
            </div>
            <span v-if="erros.tipo" class="erro-campo">{{ erros.tipo }}</span>
          </fieldset>

          <div class="tres-colunas">
            <fieldset class="grupo-campo">
              <legend class="rotulo">Idioma</legend>
              <div class="segmentado">
                <label v-for="i in IDIOMAS" :key="i.valor" :class="{ marcada: form.idioma === i.valor }">
                  <input v-model="form.idioma" type="radio" name="idioma" :value="i.valor" />
                  {{ i.rotulo }}
                </label>
              </div>
            </fieldset>
            <div class="grupo-campo">
              <label for="semestre">Semestre de defesa <span class="opcional">(opcional)</span></label>
              <select id="semestre" v-model="form.semestre_letivo_defesa" class="campo">
                <option value="">Ainda não definido</option>
                <option v-for="s in [...SEMESTRES].reverse()" :key="s" :value="s">{{ s }}</option>
              </select>
            </div>
            <div class="grupo-campo">
              <label for="status">Status inicial</label>
              <select id="status" v-model="form.status" class="campo">
                <option v-for="s in STATUS" :key="s.valor" :value="s.valor">{{ s.rotulo }}</option>
              </select>
            </div>
          </div>
        </section>

        <!-- Etapa 2: orientação -->
        <section v-else-if="etapa === 1" class="secao">
          <h2>Aluno e orientação</h2>
          <div class="grupo-campo">
            <label for="aluno">Aluno</label>
            <SeletorBusca id="aluno" v-model="form.aluno" :opcoes="opcoesAluno" placeholder="Buscar aluno por nome ou matrícula…" :invalido="!!erros.aluno" />
            <span v-if="erros.aluno" class="erro-campo">{{ erros.aluno }}</span>
            <span v-else-if="outroTccDoAluno" class="aviso">
              <Icone nome="alerta" :tamanho="14" />
              Este aluno já tem o TCC "{{ outroTccDoAluno.titulo }}". Confira se não é um cadastro duplicado.
            </span>
            <span v-else-if="form.aluno" class="dica">Curso: {{ c.cursoDoAluno(form.aluno)?.nome }}</span>
          </div>
          <div class="grupo-campo">
            <label for="orientador">Orientador</label>
            <SeletorBusca id="orientador" v-model="form.orientador" :opcoes="opcoesProfessor({ [form.coorientador]: 'é o coorientador' })" placeholder="Buscar professor…" :invalido="!!erros.orientador" />
            <span v-if="erros.orientador" class="erro-campo">{{ erros.orientador }}</span>
          </div>
          <div class="grupo-campo">
            <label for="coorientador">Coorientador <span class="opcional">(opcional)</span></label>
            <SeletorBusca id="coorientador" v-model="form.coorientador" :opcoes="opcoesProfessor({ [form.orientador]: 'é o orientador' })" placeholder="Sem coorientador" limpavel :invalido="!!erros.coorientador" />
            <span v-if="erros.coorientador" class="erro-campo">{{ erros.coorientador }}</span>
          </div>
        </section>

        <!-- Etapa 3: banca -->
        <section v-else-if="etapa === 2" class="secao">
          <h2>Banca examinadora</h2>
          <p class="dica bloco-dica">
            <Icone nome="info" :tamanho="14" />
            Normalmente o orientador preside a banca, por isso ele já vem sugerido como presidente. Cada professor só pode ocupar uma vaga.
          </p>
          <div v-for="campo in BANCA" :key="campo" class="grupo-campo">
            <label :for="campo">{{ ROTULOS[campo] }}</label>
            <SeletorBusca :id="campo" v-model="form[campo]" :opcoes="opcoesProfessor(bloqueiosBanca(campo))" placeholder="Buscar professor…" :invalido="!!erros[campo]" />
            <span v-if="erros[campo]" class="erro-campo">{{ erros[campo] }}</span>
            <span v-else-if="form[campo] && form[campo] === form.orientador" class="dica">É o orientador do trabalho.</span>
          </div>
          <p v-if="erros.banca" class="erro-campo">{{ erros.banca }}</p>
        </section>

        <!-- Etapa 4: arquivo -->
        <section v-else-if="etapa === 3" class="secao">
          <h2>Arquivo do trabalho</h2>
          <p class="dica">
            O PDF é opcional enquanto o TCC está em elaboração, mas é necessário para a banca avaliar.
          </p>
          <UploadPdf v-model="arquivo" :arquivo-atual="arquivoAtual" :progresso="progresso" />
          <span v-if="erros.arquivo" class="erro-campo">{{ erros.arquivo }}</span>
        </section>

        <!-- Etapa 5: revisão -->
        <section v-else class="secao">
          <h2>Revise antes de salvar</h2>

          <div v-if="form.status !== '0' && !arquivo && !arquivoAtual" class="aviso bloco-aviso">
            <Icone nome="alerta" :tamanho="16" />
            O status será "{{ STATUS[form.status].rotulo }}", mas nenhum PDF foi anexado.
            <button type="button" class="botao pequeno" @click="irPara(3)">Anexar PDF</button>
          </div>

          <dl class="revisao">
            <div class="bloco">
              <div class="cabeca"><h3>Informações</h3><button type="button" class="botao pequeno fantasma" @click="irPara(0)"><Icone nome="editar" :tamanho="14" /> Editar</button></div>
              <dt>Título</dt><dd>{{ form.titulo }}</dd>
              <dt>Resumo</dt><dd class="resumo">{{ form.resumo }}</dd>
              <dt>Palavras-chave</dt><dd><span v-for="p in palavras" :key="p" class="etiqueta">{{ p }}</span></dd>
              <dt>Tipo · Idioma · Defesa</dt>
              <dd>{{ rotuloTipo(form.tipo) }} · {{ rotuloIdioma(form.idioma) }} · {{ form.semestre_letivo_defesa || 'não definido' }}</dd>
              <dt>Status</dt><dd><StatusBadge :status="form.status" /></dd>
            </div>
            <div class="bloco">
              <div class="cabeca"><h3>Orientação</h3><button type="button" class="botao pequeno fantasma" @click="irPara(1)"><Icone nome="editar" :tamanho="14" /> Editar</button></div>
              <dt>Aluno</dt><dd>{{ c.nomeAluno(form.aluno) }} <small>({{ c.aluno(form.aluno)?.matricula }})</small></dd>
              <dt>Orientador</dt><dd>{{ c.nomeProfessor(form.orientador) }}</dd>
              <dt>Coorientador</dt><dd>{{ form.coorientador ? c.nomeProfessor(form.coorientador) : '—' }}</dd>
            </div>
            <div class="bloco">
              <div class="cabeca"><h3>Banca</h3><button type="button" class="botao pequeno fantasma" @click="irPara(2)"><Icone nome="editar" :tamanho="14" /> Editar</button></div>
              <template v-for="m in resumoBanca" :key="m.rotulo">
                <dt>{{ m.rotulo }}</dt><dd>{{ m.nome }}</dd>
              </template>
            </div>
            <div class="bloco">
              <div class="cabeca"><h3>Arquivo</h3><button type="button" class="botao pequeno fantasma" @click="irPara(3)"><Icone nome="editar" :tamanho="14" /> Editar</button></div>
              <dd v-if="arquivo"><Icone nome="pdf" :tamanho="14" /> {{ arquivo.name }} ({{ formatarBytes(arquivo.size) }}) — será enviado</dd>
              <dd v-else-if="arquivoAtual"><Icone nome="check" :tamanho="14" /> Mantém o PDF atual</dd>
              <dd v-else class="dica">Nenhum PDF anexado.</dd>
            </div>
          </dl>

          <div v-if="progresso !== null" class="progresso">
            <div class="trilho"><div class="preenchido" :style="{ width: progresso + '%' }"></div></div>
            <small>{{ progresso < 100 ? `Enviando PDF… ${progresso}%` : 'Salvando…' }}</small>
          </div>
        </section>

        <footer class="rodape">
          <button v-if="etapa > 0" type="button" class="botao" :disabled="enviando" @click="irPara(etapa - 1)">
            <Icone nome="esquerda" :tamanho="16" /> Voltar
          </button>
          <span class="passo">Etapa {{ etapa + 1 }} de {{ ETAPAS.length }}</span>
          <button v-if="etapa < ETAPAS.length - 1" type="submit" class="botao primario">
            Próximo <Icone nome="direita" :tamanho="16" />
          </button>
          <button v-else type="submit" class="botao primario" :disabled="enviando">
            <Icone :nome="enviando ? 'carregando' : 'check'" :tamanho="16" :class="{ girando: enviando }" />
            {{ enviando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Cadastrar TCC' }}
          </button>
        </footer>
      </form>
    </div>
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
.assistente {
  display: grid;
  grid-template-columns: 250px 1fr;
  gap: 20px;
  align-items: start;
}
.etapas {
  list-style: none;
  margin: 0;
  padding: 0;
  position: sticky;
  top: 80px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.etapas button {
  width: 100%;
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 12px;
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  text-align: left;
  cursor: pointer;
}
.etapas button:disabled {
  cursor: default;
  opacity: 0.5;
}
.etapas li.atual button {
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}
.bolinha {
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-weight: 600;
  font-size: 0.85rem;
  border: 2px solid var(--border);
  color: var(--text-soft);
  background: var(--surface);
}
.atual .bolinha {
  border-color: var(--primary);
  color: var(--primary);
}
.feita .bolinha {
  background: var(--primary);
  border-color: var(--primary);
  color: var(--on-primary);
}
.texto {
  display: flex;
  flex-direction: column;
}
.texto strong {
  font-size: 0.92rem;
}
.texto small {
  font-size: 0.76rem;
  color: var(--text-soft);
}
.formulario {
  min-width: 0;
}
.secao {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
fieldset {
  border: 0;
  padding: 0;
  margin: 0;
}
.linha-dica {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.contador {
  margin-left: auto;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  cursor: text;
  height: auto;
}
.tags input {
  flex: 1;
  min-width: 140px;
  border: 0;
  outline: none;
  background: none;
  padding: 2px 0;
}
.tags:focus-within {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-soft);
}
.opcoes-cartao {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
}
.opcao,
.segmentado label {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-weight: 500;
  font-size: 0.9rem;
  text-align: center;
}
.opcao input,
.segmentado input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.opcao:has(input:focus-visible),
.segmentado label:has(input:focus-visible) {
  outline: 2px solid var(--accent);
}
.opcao.marcada,
.segmentado label.marcada {
  border-color: var(--primary);
  background: var(--primary-soft);
  color: var(--primary);
}
.segmentado {
  display: flex;
  gap: 6px;
}
.segmentado label {
  flex: 1;
}
.tres-colunas {
  display: grid;
  /* Em telas médias as colunas ficavam estreitas e cortavam o texto dos selects;
     assim cada campo tem no mínimo 200px e o que não cabe desce para a linha de baixo. */
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.aviso {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.85rem;
  color: var(--st-elab);
}
.bloco-aviso {
  flex-wrap: wrap;
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  background: var(--st-elab-bg);
}
.bloco-dica {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
}
.bloco-dica svg {
  flex: none;
  margin-top: 3px;
}
.revisao {
  margin: 0;
  display: grid;
  gap: 14px;
}
.bloco {
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 14px 16px;
}
.bloco .cabeca {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
dt {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-faint);
  margin-top: 8px;
}
dd {
  margin: 2px 0 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
dd.resumo {
  display: block;
  white-space: pre-line;
  color: var(--text-soft);
}
.rodape {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 24px;
  border-top: 1px solid var(--border);
}
.passo {
  margin-left: auto;
  font-size: 0.85rem;
  color: var(--text-soft);
}
.progresso {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.trilho {
  height: 8px;
  border-radius: 999px;
  background: var(--surface-2);
  overflow: hidden;
}
.preenchido {
  height: 100%;
  background: var(--primary);
  transition: width 0.2s;
}

@media (max-width: 960px) {
  .assistente {
    grid-template-columns: 1fr;
  }
  .etapas {
    position: static;
    flex-direction: row;
    overflow-x: auto;
  }
  .etapas li {
    flex: 1;
  }
  .etapas .texto small {
    display: none;
  }
}
@media (max-width: 640px) {
  .tres-colunas {
    grid-template-columns: 1fr;
  }
  .etapas .texto {
    display: none;
  }
  .etapas li.atual .texto {
    display: flex;
  }
  .secao {
    padding: 18px;
  }
  .rodape {
    padding: 14px 18px;
  }
}
</style>

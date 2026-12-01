<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Icone from '../components/Icone.vue'
import StatusBadge from '../components/StatusBadge.vue'
import UploadPdf from '../components/UploadPdf.vue'
import VisualizadorPdf from '../components/VisualizadorPdf.vue'
import BlocoCarregando from '../components/BlocoCarregando.vue'
import { useCatalogo } from '../store/catalogo'
import { useAlterarStatus } from '../composables/useAlterarStatus'
import { useConfirmacao } from '../composables/useConfirmacao'
import { useToast } from '../composables/useToast'
import { tccsApi } from '../api/recursos'
import { mensagemErro } from '../api/client'
import { STATUS, rotuloIdioma, rotuloTipo } from '../config/constantes'

const route = useRoute()
const router = useRouter()
const c = useCatalogo()
const toast = useToast()
const { confirmar } = useConfirmacao()
const { alterarStatus, salvando } = useAlterarStatus()

const id = computed(() => Number(route.params.id))
const tcc = computed(() => c.tcc(id.value))
const naoEncontrado = ref(false)

// Se o TCC não estiver no catálogo (ex.: link direto), busca na API.
onMounted(async () => {
  await c.carregarTudo()
  if (!c.tcc(id.value)) {
    try {
      c.salvarTccLocal(await tccsApi.obter(id.value))
    } catch {
      naoEncontrado.value = true
    }
  }
})

const aluno = computed(() => c.aluno(tcc.value?.aluno))
const curso = computed(() => c.curso(aluno.value?.curso))
const palavras = computed(() => (tcc.value?.palavras_chave ?? '').split(',').map((p) => p.trim()).filter(Boolean))

const pessoas = computed(() => {
  const t = tcc.value
  if (!t) return []
  return [
    { papel: 'Orientador', id: t.orientador },
    { papel: 'Coorientador', id: t.coorientador },
    { papel: 'Presidente da banca', id: t.presidente },
    { papel: '1º membro da banca', id: t.primeiro_membro },
    { papel: '2º membro da banca', id: t.segundo_membro },
  ]
    .filter((p) => p.id)
    .map((p) => ({ ...p, nome: c.nomeProfessor(p.id), depto: c.departamentoDoProfessor(p.id)?.sigla }))
})

// Linha do tempo do status: Em Elaboração → Enviado → (Aprovado | Reprovado)
const passos = computed(() => {
  const s = tcc.value?.status
  const final = s === '3' ? STATUS[3] : STATUS[2]
  const ordem = { 0: 0, 1: 1, 2: 2, 3: 2 }[s] ?? 0
  return [STATUS[0], STATUS[1], final].map((p, i) => ({ ...p, feito: i < ordem, atual: i === ordem }))
})

// ---------- PDF ----------
const novoArquivo = ref(null)
const progresso = ref(null)
const trocandoPdf = ref(false)

async function enviarPdf() {
  if (!novoArquivo.value) return
  progresso.value = 0
  try {
    const atualizado = await tccsApi.enviarArquivo(id.value, novoArquivo.value, (p) => (progresso.value = p))
    c.salvarTccLocal(atualizado)
    novoArquivo.value = null
    trocandoPdf.value = false
    toast.sucesso('PDF enviado com sucesso.')
  } catch (e) {
    toast.erro(`Falha no envio do PDF. ${mensagemErro(e)}`)
  } finally {
    progresso.value = null
  }
}

async function excluir() {
  const ok = await confirmar({
    titulo: 'Excluir TCC?',
    mensagem: `"${tcc.value.titulo}" será removido permanentemente, junto com o PDF. Essa ação não pode ser desfeita.`,
    textoConfirmar: 'Excluir',
    perigo: true,
  })
  if (!ok) return
  try {
    await tccsApi.remover(id.value)
    c.removerTccLocal(id.value)
    toast.sucesso('TCC excluído.')
    router.push('/tccs')
  } catch (e) {
    toast.erro(mensagemErro(e))
  }
}
</script>

<template>
  <div class="pagina">
    <RouterLink to="/tccs" class="voltar"><Icone nome="voltar" :tamanho="16" /> TCCs</RouterLink>

    <div v-if="naoEncontrado" class="cartao vazio">
      <Icone nome="livro" :tamanho="36" />
      <h3>TCC não encontrado</h3>
      <p>Ele pode ter sido excluído.</p>
      <RouterLink to="/tccs" class="botao">Voltar para a lista</RouterLink>
    </div>

    <div v-else-if="!tcc" class="cartao"><BlocoCarregando :linhas="6" /></div>

    <template v-else>
      <header class="cabecalho-pagina">
        <div class="titulo">
          <div class="sobretitulo">{{ rotuloTipo(tcc.tipo) }} · {{ rotuloIdioma(tcc.idioma) }}</div>
          <h1>{{ tcc.titulo }}</h1>
          <p>
            <RouterLink :to="{ path: '/tccs', query: { aluno: tcc.aluno } }">{{ aluno?.nome }}</RouterLink>
            · {{ aluno?.matricula }} · {{ curso?.nome }}
          </p>
        </div>
        <div class="acoes">
          <RouterLink :to="`/tccs/${tcc.id}/editar`" class="botao"><Icone nome="editar" :tamanho="16" /> Editar</RouterLink>
          <button class="botao perigo-contorno" @click="excluir"><Icone nome="lixo" :tamanho="16" /> Excluir</button>
        </div>
      </header>

      <!-- Status: linha do tempo + troca -->
      <section class="cartao status-cartao">
        <div class="linha-tempo">
          <div v-for="(p, i) in passos" :key="p.valor" class="passo" :class="[p.classe, { feito: p.feito, atual: p.atual }]">
            <span class="ponto"><Icone v-if="p.feito" nome="check" :tamanho="12" /></span>
            <span class="nome">{{ p.rotulo }}</span>
            <span v-if="i < passos.length - 1" class="trilha"></span>
          </div>
        </div>
        <div class="trocar">
          <span class="rotulo">Alterar status:</span>
          <div class="botoes-status" role="group" aria-label="Alterar status">
            <button
              v-for="s in STATUS"
              :key="s.valor"
              class="botao pequeno"
              :class="{ escolhido: tcc.status === s.valor, [s.classe]: true }"
              :disabled="salvando.has(tcc.id)"
              :aria-pressed="tcc.status === s.valor"
              :title="s.descricao"
              @click="alterarStatus(tcc, s.valor)"
            >
              {{ s.rotulo }}
            </button>
          </div>
          <Icone v-if="salvando.has(tcc.id)" nome="carregando" :tamanho="16" class="girando" />
        </div>
      </section>

      <div class="colunas">
        <div class="coluna-principal">
          <section class="cartao cartao-corpo">
            <h2>Resumo</h2>
            <p class="resumo">{{ tcc.resumo }}</p>
            <div class="palavras">
              <span v-for="p in palavras" :key="p" class="etiqueta">{{ p }}</span>
            </div>
          </section>

          <section class="cartao pdf-cartao">
            <div class="cabeca-pdf">
              <h2>Arquivo PDF</h2>
              <button v-if="tcc.arquivo && !trocandoPdf" class="botao pequeno" @click="trocandoPdf = true">
                <Icone nome="upload" :tamanho="14" /> Substituir
              </button>
              <button v-if="trocandoPdf" class="botao pequeno fantasma" :disabled="progresso !== null" @click="trocandoPdf = false; novoArquivo = null">
                Cancelar
              </button>
            </div>

            <div v-if="!tcc.arquivo || trocandoPdf" class="envio">
              <p v-if="!tcc.arquivo" class="dica">Este TCC ainda não tem PDF. Envie o arquivo do trabalho:</p>
              <UploadPdf v-model="novoArquivo" :progresso="progresso" />
              <button v-if="novoArquivo" class="botao primario" :disabled="progresso !== null" @click="enviarPdf">
                <Icone nome="upload" :tamanho="16" /> Enviar PDF
              </button>
            </div>
            <VisualizadorPdf v-else :url="tcc.arquivo" altura="640px" />
          </section>
        </div>

        <aside class="coluna-lateral">
          <section class="cartao cartao-corpo">
            <h2>Dados</h2>
            <dl class="dados">
              <dt>Semestre de defesa</dt>
              <dd>{{ tcc.semestre_letivo_defesa || 'Não definido' }}</dd>
              <dt>Tipo</dt>
              <dd>{{ tcc.tipo_display }}</dd>
              <dt>Idioma</dt>
              <dd>{{ tcc.idioma_display }}</dd>
              <dt>Status</dt>
              <dd><StatusBadge :status="tcc.status" /></dd>
              <dt>Curso</dt>
              <dd>
                <RouterLink :to="{ path: '/tccs', query: { curso: curso?.id } }">{{ curso?.nome }}</RouterLink>
              </dd>
            </dl>
          </section>

          <section class="cartao cartao-corpo">
            <h2>Orientação e banca</h2>
            <ul class="pessoas">
              <li v-for="p in pessoas" :key="p.papel">
                <span class="avatar">{{ p.nome.split(' ').map((n) => n[0]).slice(0, 2).join('') }}</span>
                <span>
                  <small>{{ p.papel }}</small>
                  <RouterLink :to="`/professores/${p.id}`">{{ p.nome }}</RouterLink>
                  <small v-if="p.depto"> · {{ p.depto }}</small>
                </span>
              </li>
            </ul>
          </section>
        </aside>
      </div>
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
.titulo {
  flex: 1 1 500px;
}
.perigo-contorno {
  color: var(--danger);
}
.perigo-contorno:hover {
  background: var(--danger-soft);
}
.status-cartao {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px;
  margin-bottom: 16px;
}
.linha-tempo {
  display: flex;
  align-items: center;
  flex: 1 1 360px;
}
.passo {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  color: var(--text-faint);
  font-size: 0.88rem;
}
.passo:last-child {
  flex: none;
}
.ponto {
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid var(--border);
  display: grid;
  place-items: center;
  background: var(--surface);
}
.passo.feito .ponto {
  background: var(--primary);
  border-color: var(--primary);
  color: var(--on-primary);
}
.passo.feito {
  color: var(--text-soft);
}
.passo.atual {
  color: var(--text);
  font-weight: 600;
}
.passo.atual .ponto {
  border-width: 6px;
}
.passo.atual.elab .ponto {
  border-color: var(--st-elab);
}
.passo.atual.enviado .ponto {
  border-color: var(--st-enviado);
}
.passo.atual.aprovado .ponto {
  border-color: var(--st-aprovado);
}
.passo.atual.reprovado .ponto {
  border-color: var(--st-reprovado);
}
.nome {
  white-space: nowrap;
}
.trilha {
  flex: 1;
  height: 2px;
  min-width: 20px;
  background: var(--border);
  margin: 0 6px;
}
.passo.feito .trilha {
  background: var(--primary);
}
.trocar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.botoes-status {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.botoes-status .escolhido.elab {
  background: var(--st-elab-bg);
  color: var(--st-elab);
  border-color: var(--st-elab);
}
.botoes-status .escolhido.enviado {
  background: var(--st-enviado-bg);
  color: var(--st-enviado);
  border-color: var(--st-enviado);
}
.botoes-status .escolhido.aprovado {
  background: var(--st-aprovado-bg);
  color: var(--st-aprovado);
  border-color: var(--st-aprovado);
}
.botoes-status .escolhido.reprovado {
  background: var(--st-reprovado-bg);
  color: var(--st-reprovado);
  border-color: var(--st-reprovado);
}
.colunas {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  align-items: start;
}
.coluna-principal,
.coluna-lateral {
  display: grid;
  gap: 16px;
  min-width: 0;
}
h2 {
  font-size: 1.05rem;
  margin-bottom: 10px;
}
.resumo {
  margin: 0 0 14px;
  white-space: pre-line;
  color: var(--text-soft);
  line-height: 1.65;
}
.palavras {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pdf-cartao {
  overflow: hidden;
}
.cabeca-pdf {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 16px 20px 6px;
}
.cabeca-pdf h2 {
  margin: 0;
}
.envio {
  padding: 8px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.envio .dica {
  margin: 0;
}
.envio .botao {
  align-self: flex-start;
}
.dados {
  margin: 0;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 10px 14px;
  font-size: 0.9rem;
}
.dados dt {
  color: var(--text-soft);
}
.dados dd {
  margin: 0;
  text-align: right;
}
.pessoas {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 12px;
}
.pessoas li {
  display: flex;
  gap: 10px;
  align-items: center;
}
.pessoas li > span:last-child {
  display: flex;
  flex-direction: column;
  font-size: 0.92rem;
}
.pessoas small {
  color: var(--text-soft);
  font-size: 0.75rem;
}
.pessoas a {
  color: var(--text);
  font-weight: 500;
}
.avatar {
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 0.78rem;
  font-weight: 600;
}
@media (max-width: 960px) {
  .colunas {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 600px) {
  .linha-tempo .nome {
    font-size: 0.78rem;
  }
}
</style>

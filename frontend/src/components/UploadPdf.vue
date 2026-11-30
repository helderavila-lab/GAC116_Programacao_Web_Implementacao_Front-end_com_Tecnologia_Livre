<script setup>
import { ref } from 'vue'
import Icone from './Icone.vue'
import ModalPdf from './ModalPdf.vue'
import { TAMANHO_MAX_PDF } from '../config/constantes'
import { formatarBytes, nomeDoArquivo } from '../utils/texto'

/*
 * Área de upload de PDF: arrastar e soltar ou clicar para escolher.
 * Validações feitas antes de enviar:
 *  1. extensão/tipo .pdf
 *  2. tamanho máximo
 *  3. "assinatura" do arquivo: todo PDF real começa com os bytes "%PDF"
 */
const props = defineProps({
  modelValue: { type: Object, default: null }, // File
  arquivoAtual: { type: String, default: null }, // URL do PDF já enviado
  progresso: { type: Number, default: null }, // 0–100 durante o envio
})
const emit = defineEmits(['update:modelValue'])

const sobre = ref(false)
const erro = ref(null)
const entrada = ref(null)
const previa = ref(null) // { arquivo } ou { url }

async function validar(arquivo) {
  const ehPdf = arquivo.type === 'application/pdf' || arquivo.name.toLowerCase().endsWith('.pdf')
  if (!ehPdf) return 'O arquivo precisa ser um PDF.'
  if (arquivo.size > TAMANHO_MAX_PDF) return `O PDF tem ${formatarBytes(arquivo.size)}; o máximo é ${formatarBytes(TAMANHO_MAX_PDF)}.`
  if (arquivo.size === 0) return 'O arquivo está vazio.'
  const inicio = await arquivo.slice(0, 5).text()
  if (!inicio.startsWith('%PDF')) return 'Este arquivo tem extensão .pdf, mas o conteúdo não é um PDF válido.'
  return null
}

async function receber(lista) {
  const arquivo = lista?.[0]
  if (!arquivo) return
  if (lista.length > 1) {
    erro.value = 'Envie apenas um arquivo.'
    return
  }
  erro.value = await validar(arquivo)
  if (!erro.value) emit('update:modelValue', arquivo)
}

function soltar(e) {
  sobre.value = false
  receber(e.dataTransfer.files)
}

function escolher(e) {
  receber(e.target.files)
  e.target.value = '' // permite escolher o mesmo arquivo de novo
}
</script>

<template>
  <div class="upload">
    <div
      v-if="!modelValue"
      class="zona"
      :class="{ sobre }"
      role="button"
      tabindex="0"
      aria-label="Escolher arquivo PDF"
      @click="entrada.click()"
      @keydown.enter.prevent="entrada.click()"
      @keydown.space.prevent="entrada.click()"
      @dragover.prevent="sobre = true"
      @dragleave.prevent="sobre = false"
      @drop.prevent="soltar"
    >
      <Icone nome="upload" :tamanho="30" />
      <strong>{{ sobre ? 'Solte o arquivo aqui' : 'Arraste o PDF aqui ou clique para escolher' }}</strong>
      <small>Apenas PDF · até {{ formatarBytes(TAMANHO_MAX_PDF) }}</small>
      <input ref="entrada" type="file" accept="application/pdf,.pdf" hidden @change="escolher" />
    </div>

    <div v-else class="arquivo">
      <span class="icone-pdf"><Icone nome="pdf" :tamanho="22" /></span>
      <span class="info">
        <strong>{{ modelValue.name }}</strong>
        <small>{{ formatarBytes(modelValue.size) }} · pronto para enviar</small>
      </span>
      <button type="button" class="botao pequeno" @click="previa = { arquivo: modelValue }">
        <Icone nome="olho" :tamanho="14" /> Pré-visualizar
      </button>
      <button
        type="button"
        class="botao pequeno fantasma icone"
        aria-label="Remover arquivo"
        :disabled="progresso !== null"
        @click="emit('update:modelValue', null)"
      >
        <Icone nome="fechar" :tamanho="16" />
      </button>
    </div>

    <div v-if="progresso !== null" class="progresso" role="progressbar" :aria-valuenow="progresso" aria-valuemin="0" aria-valuemax="100">
      <div class="trilho"><div class="preenchido" :style="{ width: progresso + '%' }"></div></div>
      <small>{{ progresso < 100 ? `Enviando… ${progresso}%` : 'Processando no servidor…' }}</small>
    </div>

    <p v-if="erro" class="erro-campo"><Icone nome="alerta" :tamanho="14" /> {{ erro }}</p>

    <p v-if="arquivoAtual && !modelValue" class="atual">
      <Icone nome="check" :tamanho="14" />
      Arquivo atual: <button type="button" class="link" @click="previa = { url: arquivoAtual }">{{ nomeDoArquivo(arquivoAtual) }}</button>
      — escolha outro para substituir.
    </p>

    <ModalPdf v-if="previa" :url="previa.url" :arquivo="previa.arquivo" titulo="Pré-visualização" @fechar="previa = null" />
  </div>
</template>

<style scoped>
.upload {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.zona {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 32px 20px;
  border: 2px dashed var(--border);
  border-radius: var(--radius);
  background: var(--surface-2);
  color: var(--text-soft);
  text-align: center;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.zona:hover,
.zona.sobre {
  border-color: var(--primary);
  background: var(--primary-soft);
  color: var(--primary);
}
.zona strong {
  color: var(--text);
}
.arquivo {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
}
.icone-pdf {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: var(--radius-sm);
  background: var(--danger-soft);
  color: var(--danger);
}
.info {
  flex: 1;
  min-width: 160px;
  display: flex;
  flex-direction: column;
}
.info strong {
  word-break: break-all;
}
.info small {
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
  transition: width 0.2s ease;
}
.progresso small {
  color: var(--text-soft);
}
.erro-campo,
.atual {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 0;
  font-size: 0.88rem;
}
.atual {
  color: var(--text-soft);
}
.link {
  border: 0;
  background: none;
  padding: 0;
  color: var(--primary);
  cursor: pointer;
  text-decoration: underline;
}
</style>

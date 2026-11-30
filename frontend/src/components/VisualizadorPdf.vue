<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import Icone from './Icone.vue'
import { baixarPdf } from '../api/recursos'
import { mensagemErro } from '../api/client'
import { formatarBytes, nomeDoArquivo } from '../utils/texto'

/*
 * Mostra um PDF dentro da página.
 * - `url`: PDF que já está no servidor (baixado como blob, pois o Django
 *   bloqueia <iframe> de outra origem com X-Frame-Options).
 * - `arquivo`: PDF escolhido no computador e ainda não enviado (pré-visualização).
 */
const props = defineProps({
  url: { type: String, default: null },
  arquivo: { type: Object, default: null },
  altura: { type: String, default: '70vh' },
})

const endereco = ref(null)
const tamanho = ref(0)
const carregando = ref(false)
const erro = ref(null)

function liberar() {
  if (endereco.value) URL.revokeObjectURL(endereco.value)
  endereco.value = null
}

async function carregar() {
  liberar()
  erro.value = null
  if (props.arquivo) {
    endereco.value = URL.createObjectURL(props.arquivo)
    tamanho.value = props.arquivo.size
    return
  }
  if (!props.url) return
  carregando.value = true
  try {
    const blob = await baixarPdf(props.url)
    endereco.value = URL.createObjectURL(blob)
    tamanho.value = blob.size
  } catch (e) {
    erro.value = mensagemErro(e)
  } finally {
    carregando.value = false
  }
}

watch(() => [props.url, props.arquivo], carregar, { immediate: true })
onBeforeUnmount(liberar)

const nome = () => (props.arquivo ? props.arquivo.name : nomeDoArquivo(props.url))
</script>

<template>
  <div class="visualizador">
    <div class="barra">
      <Icone nome="pdf" :tamanho="16" />
      <span class="nome" :title="nome()">{{ nome() }}</span>
      <small v-if="tamanho">{{ formatarBytes(tamanho) }}</small>
      <a v-if="endereco" :href="endereco" target="_blank" rel="noopener" class="botao pequeno fantasma">
        <Icone nome="externo" :tamanho="14" /> Nova aba
      </a>
      <a v-if="endereco" :href="endereco" :download="nome()" class="botao pequeno">
        <Icone nome="download" :tamanho="14" /> Baixar
      </a>
    </div>

    <div class="area" :style="{ height: altura }">
      <div v-if="carregando" class="mensagem">
        <Icone nome="carregando" :tamanho="26" class="girando" />
        <span>Carregando PDF…</span>
      </div>
      <div v-else-if="erro" class="mensagem erro">
        <Icone nome="alerta" :tamanho="26" />
        <span>Não foi possível abrir o PDF. {{ erro }}</span>
        <button class="botao pequeno" @click="carregar">Tentar de novo</button>
      </div>
      <iframe v-else-if="endereco" :src="endereco" title="Visualização do PDF"></iframe>
    </div>
  </div>
</template>

<style scoped>
.visualizador {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.barra {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--danger);
}
.nome {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text);
  font-weight: 500;
  font-size: 0.9rem;
}
.barra small {
  color: var(--text-soft);
}
.area {
  position: relative;
  background: #525659;
}
iframe {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
}
.mensagem {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #e7e7e7;
  text-align: center;
  padding: 20px;
}
.mensagem.erro {
  color: #ffb4ab;
}
</style>

<script setup>
import JanelaModal from './JanelaModal.vue'
import VisualizadorPdf from './VisualizadorPdf.vue'

defineProps({
  titulo: { type: String, default: 'Arquivo PDF' },
  url: { type: String, default: null },
  arquivo: { type: Object, default: null },
})
const emit = defineEmits(['fechar'])
</script>

<template>
  <JanelaModal :titulo="titulo" largura="980px" @fechar="emit('fechar')">
    <VisualizadorPdf :url="url" :arquivo="arquivo" altura="min(78vh, 900px)" />
  </JanelaModal>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Icone from './Icone.vue'
import { contem } from '../utils/texto'

/*
 * Caixa de seleção com busca (combobox). Útil porque há dezenas de alunos e
 * professores — um <select> comum ficaria difícil de usar.
 * opcoes: [{ valor, rotulo, detalhe?, desabilitado?: string (motivo) }]
 */
const props = defineProps({
  modelValue: { type: [Number, String, null], default: null },
  opcoes: { type: Array, required: true },
  placeholder: { type: String, default: 'Selecione…' },
  limpavel: Boolean,
  invalido: Boolean,
  id: { type: String, default: undefined },
})
const emit = defineEmits(['update:modelValue'])

const aberto = ref(false)
const termo = ref('')
const ativo = ref(0)
const raiz = ref(null)
const campo = ref(null)

const selecionada = computed(() => props.opcoes.find((o) => o.valor === props.modelValue))
const filtradas = computed(() => {
  const q = termo.value.trim()
  const lista = q ? props.opcoes.filter((o) => contem(`${o.rotulo} ${o.detalhe ?? ''}`, q)) : props.opcoes
  return lista.slice(0, 60)
})

function abrir() {
  aberto.value = true
  termo.value = ''
  const i = filtradas.value.findIndex((o) => o.valor === props.modelValue)
  ativo.value = Math.max(0, i)
  nextTick(() => {
    campo.value?.focus()
    rolarAteAtivo()
  })
}
function fechar() {
  aberto.value = false
}
function escolher(o) {
  if (!o || o.desabilitado) return
  emit('update:modelValue', o.valor)
  fechar()
}
function rolarAteAtivo() {
  nextTick(() => raiz.value?.querySelector('li.ativo')?.scrollIntoView({ block: 'nearest' }))
}
function tecla(e) {
  const n = filtradas.value.length
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    ativo.value = (ativo.value + 1) % Math.max(n, 1)
    rolarAteAtivo()
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    ativo.value = (ativo.value - 1 + n) % Math.max(n, 1)
    rolarAteAtivo()
  } else if (e.key === 'Enter') {
    e.preventDefault()
    escolher(filtradas.value[ativo.value])
  } else if (e.key === 'Escape') {
    e.stopPropagation()
    fechar()
  } else if (e.key === 'Tab') {
    fechar()
  }
}
function cliqueFora(e) {
  if (aberto.value && raiz.value && !raiz.value.contains(e.target)) fechar()
}
onMounted(() => document.addEventListener('mousedown', cliqueFora))
onBeforeUnmount(() => document.removeEventListener('mousedown', cliqueFora))
</script>

<template>
  <div ref="raiz" class="seletor">
    <button
      :id="id"
      type="button"
      class="campo gatilho"
      :class="{ invalido }"
      aria-haspopup="listbox"
      :aria-expanded="aberto"
      @click="aberto ? fechar() : abrir()"
    >
      <span v-if="selecionada" class="escolhido">
        {{ selecionada.rotulo }} <small v-if="selecionada.detalhe">{{ selecionada.detalhe }}</small>
      </span>
      <span v-else class="placeholder">{{ placeholder }}</span>
      <span
        v-if="limpavel && selecionada"
        class="limpar"
        role="button"
        aria-label="Limpar seleção"
        @click.stop="emit('update:modelValue', null)"
      >
        <Icone nome="fechar" :tamanho="14" />
      </span>
      <Icone nome="baixo" :tamanho="16" class="seta" />
    </button>

    <div v-if="aberto" class="painel">
      <div class="filtro">
        <Icone nome="busca" :tamanho="14" />
        <input ref="campo" v-model="termo" placeholder="Digite para filtrar…" @input="ativo = 0" @keydown="tecla" />
      </div>
      <ul role="listbox">
        <li
          v-for="(o, i) in filtradas"
          :key="o.valor"
          role="option"
          :aria-selected="o.valor === modelValue"
          :aria-disabled="!!o.desabilitado"
          :class="{ ativo: i === ativo, desabilitado: o.desabilitado, marcado: o.valor === modelValue }"
          @mousedown.prevent="escolher(o)"
          @mouseenter="ativo = i"
        >
          <span>{{ o.rotulo }}</span>
          <small>{{ o.desabilitado || o.detalhe }}</small>
          <Icone v-if="o.valor === modelValue" nome="check" :tamanho="14" />
        </li>
        <li v-if="!filtradas.length" class="nada">Nada encontrado</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.seletor {
  position: relative;
}
.gatilho {
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  cursor: pointer;
}
.escolhido,
.placeholder {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.escolhido small {
  color: var(--text-soft);
  margin-left: 4px;
}
.placeholder {
  color: var(--text-faint);
}
.limpar {
  display: inline-flex;
  padding: 2px;
  border-radius: 4px;
  color: var(--text-faint);
}
.limpar:hover {
  background: var(--surface-2);
  color: var(--text);
}
.seta {
  color: var(--text-faint);
  flex: none;
}
.painel {
  position: absolute;
  z-index: 30;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow);
  overflow: hidden;
}
.filtro {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
  color: var(--text-faint);
}
.filtro input {
  flex: 1;
  border: 0;
  outline: none;
  background: none;
  color: var(--text);
}
ul {
  list-style: none;
  margin: 0;
  padding: 4px;
  max-height: 260px;
  overflow-y: auto;
}
li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  cursor: pointer;
}
li span {
  flex: 1;
}
li small {
  color: var(--text-soft);
  font-size: 0.78rem;
}
li.ativo {
  background: var(--primary-soft);
}
li.marcado {
  color: var(--primary);
  font-weight: 500;
}
li.desabilitado {
  opacity: 0.5;
  cursor: not-allowed;
}
li.nada {
  color: var(--text-soft);
  cursor: default;
}
</style>

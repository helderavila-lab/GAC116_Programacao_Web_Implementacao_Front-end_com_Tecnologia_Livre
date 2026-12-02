<script setup>
import { RouterLink } from 'vue-router'
import StatusBadge from './StatusBadge.vue'
import Icone from './Icone.vue'
import { useCatalogo } from '../store/catalogo'
import { rotuloTipo } from '../config/constantes'

// Lista compacta de TCCs (usada no perfil do professor).
defineProps({
  tccs: { type: Array, required: true },
  papel: { type: Function, default: null }, // texto extra por TCC (ex.: "Presidente")
  vazio: { type: String, default: 'Nenhum TCC.' },
})
const c = useCatalogo()
</script>

<template>
  <p v-if="!tccs.length" class="vazio-lista">{{ vazio }}</p>
  <ul v-else class="lista-tccs">
    <li v-for="t in tccs" :key="t.id">
      <RouterLink :to="`/tccs/${t.id}`">
        <span class="info">
          <strong>{{ t.titulo }}</strong>
          <small>
            {{ c.nomeAluno(t.aluno) }} · {{ rotuloTipo(t.tipo) }}
            <template v-if="t.semestre_letivo_defesa"> · {{ t.semestre_letivo_defesa }}</template>
          </small>
        </span>
        <span v-if="papel" class="etiqueta">{{ papel(t) }}</span>
        <Icone v-if="t.arquivo" nome="pdf" :tamanho="16" class="pdf" title="Possui PDF" />
        <StatusBadge :status="t.status" />
      </RouterLink>
    </li>
  </ul>
</template>

<style scoped>
.lista-tccs {
  list-style: none;
  margin: 0;
  padding: 0;
}
.lista-tccs li + li {
  border-top: 1px solid var(--border);
}
.lista-tccs a {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px;
  color: var(--text);
  text-decoration: none;
}
.lista-tccs a:hover {
  background: var(--surface-2);
}
.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.info strong {
  font-weight: 500;
}
.info small {
  color: var(--text-soft);
  font-size: 0.82rem;
}
.pdf {
  color: var(--danger);
  flex: none;
}
.vazio-lista {
  padding: 24px 18px;
  margin: 0;
  color: var(--text-soft);
}
@media (max-width: 600px) {
  .lista-tccs a {
    flex-wrap: wrap;
  }
  .info {
    flex-basis: 100%;
  }
}
</style>

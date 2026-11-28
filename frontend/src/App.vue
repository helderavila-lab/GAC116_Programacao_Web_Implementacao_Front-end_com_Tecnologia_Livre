<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import BarraLateral from './components/BarraLateral.vue'
import BuscaGlobal from './components/BuscaGlobal.vue'
import JanelaConfirmacao from './components/JanelaConfirmacao.vue'
import ToastContainer from './components/ToastContainer.vue'
import Icone from './components/Icone.vue'
import { useCatalogo } from './store/catalogo'
import { useTema } from './composables/useTema'
import { useBuscaGlobal } from './composables/useBuscaGlobal'
import { API_URL } from './api/client'

const catalogo = useCatalogo()
const { tema, alternar } = useTema()
const { abrir: abrirBusca } = useBuscaGlobal()
const menuAberto = ref(false)

onMounted(() => catalogo.carregarTudo())
</script>

<template>
  <div class="app">
    <BarraLateral :aberto="menuAberto" @fechar="menuAberto = false" />

    <div class="principal">
      <header class="topo">
        <button class="botao fantasma icone so-celular" aria-label="Abrir menu" @click="menuAberto = true">
          <Icone nome="menu" />
        </button>

        <button class="busca-falsa" @click="abrirBusca">
          <Icone nome="busca" :tamanho="16" />
          <span>Buscar em tudo…</span>
          <kbd>Ctrl K</kbd>
        </button>

        <div class="acoes">
          <button
            class="botao fantasma icone"
            :aria-label="tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'"
            :title="tema === 'escuro' ? 'Tema claro' : 'Tema escuro'"
            @click="alternar"
          >
            <Icone :nome="tema === 'escuro' ? 'sol' : 'lua'" />
          </button>
          <RouterLink to="/tccs/novo" class="botao primario">
            <Icone nome="mais" :tamanho="16" />
            <span class="some-celular">Novo TCC</span>
          </RouterLink>
        </div>
      </header>

      <div v-if="catalogo.estado.erro" class="aviso-api" role="alert">
        <Icone nome="alerta" />
        <div>
          <strong>Sem conexão com a API.</strong>
          <span>
            Confira se o backend Django está rodando em <code>{{ API_URL }}</code>
            (<code>python manage.py runserver</code>).
          </span>
        </div>
        <button class="botao pequeno" :disabled="catalogo.estado.carregando" @click="catalogo.carregarTudo({ forcar: true })">
          <Icone nome="atualizar" :tamanho="14" :class="{ girando: catalogo.estado.carregando }" />
          Tentar de novo
        </button>
      </div>

      <main>
        <RouterView v-slot="{ Component, route }">
          <Transition name="pagina" mode="out-in">
            <component :is="Component" :key="route.path" />
          </Transition>
        </RouterView>
      </main>
    </div>

    <BuscaGlobal />
    <JanelaConfirmacao />
    <ToastContainer />
  </div>
</template>

<style scoped>
.app {
  display: flex;
  min-height: 100vh;
}
.principal {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.topo {
  position: sticky;
  top: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 28px;
  background: color-mix(in srgb, var(--bg) 85%, transparent);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--border);
}
.busca-falsa {
  flex: 0 1 380px;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 38px;
  padding: 6px 10px 6px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text-faint);
  cursor: pointer;
  text-align: left;
}
.busca-falsa span {
  flex: 1;
}
.busca-falsa:hover {
  border-color: var(--primary);
}
kbd {
  font-family: var(--font);
  font-size: 0.72rem;
  padding: 1px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface-2);
}
.topo .acoes {
  margin-left: auto;
  flex-wrap: nowrap;
  flex: none;
}
.busca-falsa {
  min-width: 0;
}
.so-celular {
  display: none;
}
.aviso-api {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin: 16px 28px 0;
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  background: var(--danger-soft);
  color: var(--danger);
}
.aviso-api div {
  flex: 1;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  color: var(--text);
}
.aviso-api code {
  font-size: 0.85em;
}
.pagina-enter-active,
.pagina-leave-active {
  transition: opacity 0.12s ease, transform 0.12s ease;
}
.pagina-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.pagina-leave-to {
  opacity: 0;
}

@media (max-width: 960px) {
  .so-celular {
    display: inline-flex;
  }
}
@media (max-width: 760px) {
  .topo {
    padding: 10px 16px;
  }
  .busca-falsa kbd,
  .some-celular {
    display: none;
  }
  .aviso-api {
    margin: 12px 16px 0;
  }
}
</style>

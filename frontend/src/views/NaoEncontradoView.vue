<script setup>
import { RouterLink } from 'vue-router'
import Icone from '../components/Icone.vue'
</script>

<template>
  <div class="pagina">
    <div class="cartao vazio">
      <Icone nome="livro" :tamanho="44" />
      <h3>Página não encontrada</h3>
      <p>O endereço acessado não existe neste acervo.</p>
      <RouterLink to="/" class="botao primario">Voltar ao início</RouterLink>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js'
import { Bar, Doughnut, Line } from 'vue-chartjs'
import Icone from '../components/Icone.vue'
import { tccsApi } from '../api/recursos'
import { mensagemErro } from '../api/client'
import { useCatalogo } from '../store/catalogo'
import { useTema } from '../composables/useTema'
import { STATUS, statusPorRotulo } from '../config/constantes'
import { porcentagem } from '../utils/texto'

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, LineElement, PointElement, Filler, Tooltip, Legend)

/*
 * Dashboard: consome o endpoint /api/tccs/estatisticas/ e mostra os dados em gráficos.
 * Clicar em uma fatia/barra de status abre a lista de TCCs já filtrada.
 */
const router = useRouter()
const c = useCatalogo()
const { tema } = useTema()

const stats = ref(null)
const carregando = ref(true)
const erro = ref(null)
const atualizadoEm = ref(null)

async function carregar() {
  carregando.value = true
  erro.value = null
  try {
    stats.value = await tccsApi.estatisticas()
    atualizadoEm.value = new Date()
  } catch (e) {
    erro.value = mensagemErro(e)
  } finally {
    carregando.value = false
  }
}
onMounted(carregar)

// Cores dos gráficos (precisam ser valores reais; o Chart.js não lê variáveis CSS).
const PALETAS = {
  claro: {
    texto: '#5f6b66',
    grade: '#e8e3d8',
    status: { 'Em Elaboração': '#d39a2c', Enviado: '#3b74bf', Aprovado: '#2f8f62', Reprovado: '#c4463d' },
    serie: ['#1f5c4a', '#c98a1f', '#3b74bf', '#9b5ba8', '#2f8f8a', '#c4463d', '#6b7a3a', '#a0603a'],
    principal: '#1f5c4a',
    area: 'rgba(31, 92, 74, 0.12)',
  },
  escuro: {
    texto: '#a5b1ab',
    grade: '#2f3b35',
    status: { 'Em Elaboração': '#e8b456', Enviado: '#79a8ea', Aprovado: '#6fd19f', Reprovado: '#f08a80' },
    serie: ['#5fbf98', '#e2ac4a', '#79a8ea', '#c79ad3', '#5cc7c0', '#f08a80', '#b5c46e', '#d99a6c'],
    principal: '#5fbf98',
    area: 'rgba(95, 191, 152, 0.15)',
  },
}
const cores = computed(() => PALETAS[tema.value])

// ---------- números de destaque ----------
const porStatus = computed(() => stats.value?.por_status ?? {})
const total = computed(() => stats.value?.total_geral ?? 0)
const aprovados = computed(() => porStatus.value['Aprovado'] ?? 0)
const reprovados = computed(() => porStatus.value['Reprovado'] ?? 0)
const emAndamento = computed(() => (porStatus.value['Em Elaboração'] ?? 0) + (porStatus.value['Enviado'] ?? 0))
const aguardando = computed(() => porStatus.value['Enviado'] ?? 0)
const comPdf = computed(() => c.estado.tccs.filter((t) => t.arquivo).length)

const destaques = computed(() => [
  { rotulo: 'TCCs cadastrados', valor: total.value, detalhe: `${c.estado.alunos.length} alunos · ${c.estado.professores.length} professores`, icone: 'livro', para: '/tccs' },
  {
    rotulo: 'Taxa de aprovação',
    valor: aprovados.value + reprovados.value ? `${porcentagem(aprovados.value, aprovados.value + reprovados.value)}%` : '—',
    detalhe: `${aprovados.value} aprovados de ${aprovados.value + reprovados.value} avaliados`,
    icone: 'check',
    para: { path: '/tccs', query: { status: '2' } },
  },
  {
    rotulo: 'Aguardando avaliação',
    valor: aguardando.value,
    detalhe: 'TCCs enviados à banca',
    icone: 'banca',
    para: { path: '/tccs', query: { status: '1' } },
  },
  {
    rotulo: 'Em andamento',
    valor: emAndamento.value,
    detalhe: `${porcentagem(emAndamento.value, total.value)}% do total`,
    icone: 'kanban',
    para: '/quadro',
  },
  {
    rotulo: 'Com PDF anexado',
    valor: comPdf.value,
    detalhe: `${porcentagem(comPdf.value, c.estado.tccs.length)}% dos trabalhos`,
    icone: 'pdf',
    para: '/tccs',
  },
])

// ---------- helpers dos gráficos ----------
const ordenarDesc = (obj) => Object.entries(obj ?? {}).sort((a, b) => b[1] - a[1])

function opcoesBase({ horizontal = false, legenda = false } = {}) {
  const cor = cores.value
  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: horizontal ? 'y' : 'x',
    plugins: {
      legend: { display: legenda, position: 'bottom', labels: { color: cor.texto, usePointStyle: true, boxWidth: 8, padding: 14 } },
      tooltip: { padding: 10, cornerRadius: 8 },
    },
    scales: {
      x: { beginAtZero: true, ticks: { color: cor.texto, precision: 0 }, grid: { color: horizontal ? cor.grade : 'transparent' }, border: { display: false } },
      y: { beginAtZero: true, ticks: { color: cor.texto, precision: 0 }, grid: { color: horizontal ? 'transparent' : cor.grade }, border: { display: false } },
    },
  }
}

function opcoesRosca() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '64%',
    plugins: {
      legend: { position: 'bottom', labels: { color: cores.value.texto, usePointStyle: true, boxWidth: 8, padding: 14 } },
    },
  }
}

// Status (rosca) — clicável
const graficoStatus = computed(() => {
  const nomes = STATUS.map((s) => s.rotulo)
  return {
    data: {
      labels: nomes,
      datasets: [
        {
          data: nomes.map((n) => porStatus.value[n] ?? 0),
          backgroundColor: nomes.map((n) => cores.value.status[n]),
          borderColor: tema.value === 'escuro' ? '#1a221e' : '#ffffff',
          borderWidth: 3,
        },
      ],
    },
    options: {
      ...opcoesRosca(),
      onClick: (_evento, elementos) => {
        if (!elementos.length) return
        const status = statusPorRotulo(nomes[elementos[0].index])
        if (status) router.push({ path: '/tccs', query: { status: status.valor } })
      },
      onHover: (evento, elementos) => (evento.native.target.style.cursor = elementos.length ? 'pointer' : 'default'),
    },
  }
})

// Semestre (linha com área)
const graficoSemestre = computed(() => {
  const entradas = Object.entries(stats.value?.por_semestre ?? {}).sort((a, b) => a[0].localeCompare(b[0]))
  return {
    data: {
      labels: entradas.map((e) => e[0]),
      datasets: [
        {
          label: 'TCCs defendidos',
          data: entradas.map((e) => e[1]),
          borderColor: cores.value.principal,
          backgroundColor: cores.value.area,
          fill: true,
          cubicInterpolationMode: 'monotone', // curva suave sem "passar" abaixo de zero
          pointRadius: 3,
          pointHoverRadius: 6,
          pointBackgroundColor: cores.value.principal,
        },
      ],
    },
    options: opcoesBase(),
  }
})

function graficoBarras(objeto, { horizontal = false, limite = 10, cor } = {}) {
  const entradas = ordenarDesc(objeto).slice(0, limite)
  return {
    data: {
      labels: entradas.map((e) => e[0]),
      datasets: [
        {
          label: 'TCCs',
          data: entradas.map((e) => e[1]),
          backgroundColor: cor ?? entradas.map((_, i) => cores.value.serie[i % cores.value.serie.length]),
          borderRadius: 6,
          maxBarThickness: 34,
        },
      ],
    },
    options: opcoesBase({ horizontal }),
  }
}

const graficoOrientadores = computed(() => graficoBarras(stats.value?.por_orientador, { horizontal: true, cor: cores.value.principal }))
const graficoTipo = computed(() => graficoBarras(stats.value?.por_tipo))
const graficoCurso = computed(() => graficoBarras(stats.value?.por_curso, { horizontal: true }))
const graficoDepartamento = computed(() => graficoBarras(stats.value?.por_departamento, { horizontal: true }))
const graficoUnidade = computed(() => graficoBarras(stats.value?.por_unidade_academica, { horizontal: true }))
const graficoCoorientadores = computed(() =>
  graficoBarras(stats.value?.por_coorientador, { horizontal: true, cor: cores.value.serie[1] }),
)
const graficoIdioma = computed(() => {
  const entradas = ordenarDesc(stats.value?.por_idioma)
  return {
    data: {
      labels: entradas.map((e) => e[0]),
      datasets: [
        {
          data: entradas.map((e) => e[1]),
          backgroundColor: [cores.value.serie[0], cores.value.serie[1]],
          borderColor: tema.value === 'escuro' ? '#1a221e' : '#ffffff',
          borderWidth: 3,
        },
      ],
    },
    options: opcoesRosca(),
  }
})

const qtdOrientadores = computed(() => Object.keys(stats.value?.por_orientador ?? {}).length)
const qtdCoorientadores = computed(() => Object.keys(stats.value?.por_coorientador ?? {}).length)
</script>

<template>
  <div class="pagina">
    <header class="cabecalho-pagina">
      <div>
        <div class="sobretitulo">Visão geral</div>
        <h1>Painel do acervo</h1>
        <p>
          Indicadores calculados pela API de estatísticas.
          <span v-if="atualizadoEm" class="hora">Atualizado às {{ atualizadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }}.</span>
        </p>
      </div>
      <div class="acoes">
        <button class="botao" :disabled="carregando" @click="carregar">
          <Icone nome="atualizar" :tamanho="16" :class="{ girando: carregando }" /> Atualizar
        </button>
        <RouterLink to="/tccs/novo" class="botao primario"><Icone nome="mais" :tamanho="16" /> Cadastrar TCC</RouterLink>
      </div>
    </header>

    <div v-if="erro" class="cartao vazio">
      <Icone nome="alerta" :tamanho="36" />
      <h3>Não foi possível carregar as estatísticas</h3>
      <p>{{ erro }}</p>
      <button class="botao" @click="carregar">Tentar de novo</button>
    </div>

    <template v-else>
      <!-- Números de destaque -->
      <div class="destaques">
        <RouterLink v-for="d in destaques" :key="d.rotulo" :to="d.para" class="cartao destaque">
          <span class="icone"><Icone :nome="d.icone" :tamanho="18" /></span>
          <span class="rotulo-destaque">{{ d.rotulo }}</span>
          <strong v-if="!carregando">{{ d.valor }}</strong>
          <span v-else class="esqueleto valor-esqueleto"></span>
          <small>{{ d.detalhe }}</small>
        </RouterLink>
      </div>

      <div class="graficos">
        <section class="cartao grafico">
          <header>
            <h2>Por status</h2>
            <small>Clique numa fatia para ver os TCCs</small>
          </header>
          <div class="area"><Doughnut v-if="stats" :key="tema" :data="graficoStatus.data" :options="graficoStatus.options" /></div>
        </section>

        <section class="cartao grafico largo">
          <header>
            <h2>Defesas por semestre</h2>
            <small>Semestre letivo de defesa informado no cadastro</small>
          </header>
          <div class="area"><Line v-if="stats" :key="tema" :data="graficoSemestre.data" :options="graficoSemestre.options" /></div>
        </section>

        <section class="cartao grafico largo alto">
          <header>
            <h2>Orientadores com mais TCCs</h2>
            <small>Top 10 de {{ qtdOrientadores }} orientadores</small>
          </header>
          <div class="area"><Bar v-if="stats" :key="tema" :data="graficoOrientadores.data" :options="graficoOrientadores.options" /></div>
        </section>

        <section class="cartao grafico alto">
          <header>
            <h2>Por tipo de trabalho</h2>
          </header>
          <div class="area"><Bar v-if="stats" :key="tema" :data="graficoTipo.data" :options="graficoTipo.options" /></div>
        </section>

        <section class="cartao grafico">
          <header><h2>Por idioma</h2></header>
          <div class="area"><Doughnut v-if="stats" :key="tema" :data="graficoIdioma.data" :options="graficoIdioma.options" /></div>
        </section>

        <section class="cartao grafico">
          <header><h2>Por curso do aluno</h2></header>
          <div class="area"><Bar v-if="stats" :key="tema" :data="graficoCurso.data" :options="graficoCurso.options" /></div>
        </section>

        <section class="cartao grafico">
          <header>
            <h2>Coorientadores</h2>
            <small>Top 10 de {{ qtdCoorientadores }}</small>
          </header>
          <div class="area"><Bar v-if="stats" :key="tema" :data="graficoCoorientadores.data" :options="graficoCoorientadores.options" /></div>
        </section>

        <section class="cartao grafico metade">
          <header>
            <h2>Por departamento do orientador</h2>
          </header>
          <div class="area"><Bar v-if="stats" :key="tema" :data="graficoDepartamento.data" :options="graficoDepartamento.options" /></div>
        </section>

        <section class="cartao grafico metade">
          <header>
            <h2>Por unidade acadêmica</h2>
          </header>
          <div class="area"><Bar v-if="stats" :key="tema" :data="graficoUnidade.data" :options="graficoUnidade.options" /></div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.hora {
  color: var(--text-faint);
}
.destaques {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.destaque {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 16px 18px;
  color: var(--text);
  text-decoration: none;
  transition: border-color 0.15s, transform 0.15s;
}
.destaque:hover {
  border-color: var(--primary);
  transform: translateY(-2px);
  text-decoration: none;
}
.icone {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--primary-soft);
  color: var(--primary);
}
.rotulo-destaque {
  font-size: 0.82rem;
  color: var(--text-soft);
  padding-right: 40px;
}
.destaque strong {
  font-family: var(--font-titulo);
  font-size: 2.1rem;
  line-height: 1.15;
  margin: 4px 0 2px;
}
.valor-esqueleto {
  display: block;
  width: 70px;
  height: 34px;
  margin: 6px 0 4px;
}
.destaque small {
  color: var(--text-faint);
  font-size: 0.78rem;
}
.graficos {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.grafico {
  padding: 16px 18px 18px;
  display: flex;
  flex-direction: column;
}
.grafico.largo {
  grid-column: span 2;
}
.grafico.metade {
  grid-column: span 3;
}
.grafico header {
  margin-bottom: 12px;
}
.grafico h2 {
  font-size: 1rem;
}
.grafico small {
  color: var(--text-faint);
  font-size: 0.78rem;
}
.area {
  position: relative;
  height: 260px;
}
.alto .area {
  height: 340px;
}
@media (max-width: 1100px) {
  .graficos {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .grafico.metade,
  .grafico.largo {
    grid-column: span 2;
  }
}
@media (max-width: 700px) {
  .graficos {
    grid-template-columns: 1fr;
  }
  .grafico.metade,
  .grafico.largo {
    grid-column: auto;
  }
}
</style>

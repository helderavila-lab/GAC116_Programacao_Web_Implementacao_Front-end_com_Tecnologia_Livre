import { ref } from 'vue'
import { tccsApi } from '../api/recursos'
import { mensagemErro } from '../api/client'
import { statusPorValor } from '../config/constantes'
import { useCatalogo } from '../store/catalogo'
import { useConfirmacao } from './useConfirmacao'
import { useToast } from './useToast'

/*
 * Regras de troca de status, usadas pelo Quadro (Kanban) e pela página do TCC:
 *  - Aprovar ou reprovar pede confirmação (é uma decisão da banca).
 *  - Avançar um TCC sem PDF anexado pede confirmação.
 *  - A tela muda na hora ("atualização otimista") e volta atrás se a API falhar.
 */
export function useAlterarStatus() {
  const catalogo = useCatalogo()
  const { confirmar } = useConfirmacao()
  const toast = useToast()
  const salvando = ref(new Set())

  async function alterarStatus(tcc, novoStatus) {
    novoStatus = String(novoStatus)
    if (!tcc || tcc.status === novoStatus || salvando.value.has(tcc.id)) return false
    const novo = statusPorValor(novoStatus)

    if (novoStatus !== '0' && !tcc.arquivo) {
      const ok = await confirmar({
        titulo: 'TCC sem arquivo PDF',
        mensagem: `"${tcc.titulo}" ainda não tem o PDF anexado. Deseja marcar como "${novo.rotulo}" mesmo assim?`,
        textoConfirmar: 'Continuar',
      })
      if (!ok) return false
    } else if (novoStatus === '2' || novoStatus === '3') {
      const ok = await confirmar({
        titulo: novoStatus === '2' ? 'Aprovar TCC?' : 'Reprovar TCC?',
        mensagem: `Registrar a decisão da banca para "${tcc.titulo}".`,
        textoConfirmar: novoStatus === '2' ? 'Aprovar' : 'Reprovar',
        perigo: novoStatus === '3',
      })
      if (!ok) return false
    }

    const anterior = { ...tcc }
    catalogo.salvarTccLocal({ ...tcc, status: novoStatus, status_display: novo.rotulo })
    salvando.value = new Set(salvando.value).add(tcc.id)
    try {
      const atualizado = await tccsApi.alterarStatus(tcc.id, novoStatus)
      catalogo.salvarTccLocal(atualizado)
      toast.sucesso(`Status alterado para "${novo.rotulo}".`)
      return true
    } catch (erro) {
      catalogo.salvarTccLocal(anterior)
      toast.erro(`Não foi possível alterar o status. ${mensagemErro(erro)}`)
      return false
    } finally {
      const s = new Set(salvando.value)
      s.delete(tcc.id)
      salvando.value = s
    }
  }

  return { alterarStatus, salvando }
}

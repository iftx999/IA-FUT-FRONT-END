import { LesaoResposta, PedidoDoTitularResposta, SecaoDeDadosResposta } from '../../api/models';
import { dataBr, hojeIso } from '../elenco/rotulos';
import { SITUACOES_LESAO, diasEntre } from '../medico/rotulos';

export type TipoDePedido = PedidoDoTitularResposta['tipo'];

export const ROTULO_PEDIDO: Record<TipoDePedido, string> = {
  ACESSO: 'Cópia dos dados',
  CORRECAO: 'Correção',
};

/** Quanto falta para responder: "vence em 3 dias", "vence hoje", "vencido há 1 dia". */
export function rotuloPrazo(prazo: string, hoje = hojeIso()): string {
  const dias = diasEntre(hoje, prazo);
  if (dias === 0) return 'vence hoje';
  const quantos = `${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'dia' : 'dias'}`;
  return dias > 0 ? `vence em ${quantos}` : `vencido há ${quantos}`;
}

/** Parte clínica da cópia, no mesmo formato das outras seções. */
export function secoesClinicas(lesoes: readonly LesaoResposta[]): SecaoDeDadosResposta[] {
  return [
    {
      titulo: 'Lesões',
      finalidade: 'Tratar o atleta e planejar o retorno aos jogos.',
      colunas: ['Data', 'Lesão', 'Situação', 'Previsão de retorno', 'Alta'],
      linhas: lesoes.map((l) => [
        dataBr(l.data),
        l.tipo,
        SITUACOES_LESAO[l.situacao].rotulo,
        dataOuTraco(l.previsaoRetorno),
        dataOuTraco(l.liberadaEm),
      ]),
    },
    {
      titulo: 'Tratamentos',
      finalidade: 'Registrar o cuidado dado a cada lesão.',
      colunas: ['Lesão', 'Tratamento', 'Início', 'Fim', 'Responsável'],
      linhas: lesoes.flatMap((l) =>
        l.tratamentos.map((t) => [
          l.tipo,
          t.protocolo,
          dataBr(t.inicio),
          dataOuTraco(t.fim),
          t.responsavel,
        ]),
      ),
    },
  ];
}

function dataOuTraco(iso: string | null): string {
  return iso ? dataBr(iso) : '—';
}

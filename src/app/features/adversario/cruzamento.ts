import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { Icone } from '../../compartilhado/icone';
import { dataPorExtenso } from '../calendario/datas';
import {
  MOTIVOS_DO_DESCARTE,
  MotivoDoDescarte,
  ROTULO_DA_MUDANCA,
  Sugestao,
  TIPOS_DO_CRUZAMENTO,
} from './relatorio-modelo';
import { SeloDaAfirmacaoComponente } from './selo-da-afirmacao';

/**
 * Cruzamento com o seu time no relatório (T030): riscos, pontos de atenção e vantagens, cada sugestão com
 * selo e fontes. A comissão descarta o que não serve, com o motivo, e pode desfazer. Apresentação pura.
 */
@Component({
  selector: 'app-cruzamento',
  imports: [Icone, MatButton, MatMenu, MatMenuItem, MatMenuTrigger, SeloDaAfirmacaoComponente],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cruzamento.html',
  styleUrl: './cruzamento.scss',
})
export class Cruzamento {
  readonly sugestoes = input.required<readonly Sugestao[]>();
  readonly podeDescartar = input(false);
  readonly descartar = output<{ posicao: number; motivo: MotivoDoDescarte }>();
  readonly restaurar = output<number>();

  protected readonly motivos = MOTIVOS_DO_DESCARTE;
  protected readonly rotuloDaMudanca = ROTULO_DA_MUDANCA;
  protected readonly dataPorExtenso = dataPorExtenso;

  private readonly ativas = computed(() => this.sugestoes().filter((s) => s.descarte === null));
  protected readonly descartadas = computed(() =>
    this.sugestoes().filter((s) => s.descarte !== null),
  );
  /** Relatório anterior à T030 não tem tipo: fica numa lista só. */
  protected readonly grupos = computed(() => {
    const semTipo = this.ativas().filter((s) => s.tipo === null);
    if (semTipo.length > 0) {
      return [{ tipo: 'SEM_TIPO', titulo: 'Seu time', nada: '', sugestoes: this.ativas() }];
    }
    return TIPOS_DO_CRUZAMENTO.map((t) => ({
      ...t,
      sugestoes: this.ativas().filter((s) => s.tipo === t.tipo),
    }));
  });

  protected rotuloDoMotivo(motivo: MotivoDoDescarte): string {
    return MOTIVOS_DO_DESCARTE.find((m) => m.motivo === motivo)?.rotulo ?? motivo;
  }
}

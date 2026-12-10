import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { ApiConfiguration } from '../../api/api-configuration';
import { importarCarga } from '../../api/fn/carga/importar-carga';
import { ImportacaoDeCargaResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { modeloDePlanilha } from './periodo';

/** Planilhas maiores que isso o servidor recusa (limite de upload). */
export const TAMANHO_MAXIMO_BYTES = 2 * 1024 * 1024;

/**
 * Importa a planilha de carga (CSV). O back grava as linhas válidas e devolve os erros por linha,
 * que ficam na tela para o preparador corrigir só o que falhou.
 */
@Component({
  selector: 'app-importacao-de-planilha',
  imports: [MatButton, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './importacao-de-planilha.html',
  styleUrl: './importacao-de-planilha.scss',
})
export class ImportacaoDePlanilha {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  /** Nome de um atleta do elenco, usado na linha de exemplo do modelo. */
  readonly exemploAtleta = input('Nome do Atleta');
  readonly importado = output<void>();
  readonly fechar = output<void>();

  protected readonly arquivo = signal<File | null>(null);
  protected readonly enviando = signal(false);
  protected readonly resultado = signal<ImportacaoDeCargaResposta | null>(null);
  protected readonly erro = signal<string | null>(null);

  protected escolher(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0] ?? null;
    this.resultado.set(null);
    this.erro.set(null);
    if (arquivo && arquivo.size > TAMANHO_MAXIMO_BYTES) {
      this.erro.set('A planilha passa de 2 MB. Divida em arquivos menores.');
      this.arquivo.set(null);
      entrada.value = '';
      return;
    }
    this.arquivo.set(arquivo);
  }

  protected baixarModelo(): void {
    // BOM para o Excel abrir em UTF-8 com os acentos certos.
    const blob = new Blob(['﻿' + modeloDePlanilha(this.exemploAtleta())], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'modelo-carga-de-treino.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  protected importar(): void {
    const arquivo = this.arquivo();
    if (!arquivo) {
      this.erro.set('Escolha a planilha.');
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    importarCarga(this.http, this.raiz, { body: { arquivo } }).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.resultado.set(r.body);
        if (r.body.importadas > 0) {
          this.importado.emit();
        }
      },
      error: () => {
        this.enviando.set(false);
        this.erro.set('Não foi possível importar a planilha. Tente de novo.');
      },
    });
  }
}

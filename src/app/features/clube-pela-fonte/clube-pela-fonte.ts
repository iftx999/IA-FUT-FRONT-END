import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatAnchor, MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { buscarEquipesNaFonte } from '../../api/fn/clube-pela-fonte/buscar-equipes-na-fonte';
import { listarCampeonatosNaFonte } from '../../api/fn/clube-pela-fonte/listar-campeonatos-na-fonte';
import { obterVinculoComAFonte } from '../../api/fn/clube-pela-fonte/obter-vinculo-com-a-fonte';
import { vincularClubeAFonte } from '../../api/fn/clube-pela-fonte/vincular-clube-a-fonte';
import {
  CampeonatoNaFonteResposta,
  CampeonatoVinculadoResposta,
  EquipeNaFonteResposta,
  VinculoComAFonteResposta,
} from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { periodo } from './rotulos';

/**
 * Montar o clube a partir da fonte (T035): o gestor escolhe a equipe na API-Football, a temporada e os
 * campeonatos; o sistema cria competições e fontes e a primeira coleta monta o calendário.
 */
@Component({
  selector: 'app-clube-pela-fonte',
  imports: [
    FormsModule,
    MatAnchor,
    MatButton,
    MatCheckbox,
    MatFormField,
    MatHint,
    MatInput,
    MatLabel,
    RouterLink,
    Icone,
  ],
  templateUrl: './clube-pela-fonte.html',
  styleUrl: './clube-pela-fonte.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ClubePelaFonte {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;

  protected readonly periodo = periodo;

  protected readonly vinculo = signal<VinculoComAFonteResposta | null>(null);
  protected readonly termo = signal('');
  protected readonly buscando = signal(false);
  protected readonly equipes = signal<EquipeNaFonteResposta[] | null>(null);
  protected readonly equipe = signal<EquipeNaFonteResposta | null>(null);
  protected readonly temporada = signal(new Date().getFullYear());
  protected readonly carregandoCampeonatos = signal(false);
  protected readonly campeonatos = signal<CampeonatoNaFonteResposta[] | null>(null);
  protected readonly escolhidos = signal<ReadonlySet<string>>(new Set());
  protected readonly vinculando = signal(false);
  protected readonly resultado = signal<CampeonatoVinculadoResposta[] | null>(null);
  protected readonly erro = signal<string | null>(null);

  protected readonly podeBuscar = computed(
    () => this.termo().trim().length >= 3 && !this.buscando(),
  );
  protected readonly podeVincular = computed(
    () => this.escolhidos().size > 0 && !this.vinculando() && this.equipe() !== null,
  );

  constructor() {
    obterVinculoComAFonte(this.http, this.raiz).subscribe({
      next: (r) => {
        const v = r.body;
        this.vinculo.set(v);
        if (v.equipeId && v.equipe) {
          this.equipe.set({ id: v.equipeId, nome: v.equipe, pais: null });
          const maisRecente = v.competicoes[0]?.temporada;
          if (maisRecente) this.temporada.set(maisRecente);
        }
      },
    });
  }

  protected buscar(): void {
    if (!this.podeBuscar()) return;
    this.buscando.set(true);
    this.erro.set(null);
    buscarEquipesNaFonte(this.http, this.raiz, { nome: this.termo().trim() }).subscribe({
      next: (r) => {
        this.equipes.set(r.body);
        this.buscando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.buscando.set(false);
        this.erro.set(mensagem(e));
      },
    });
  }

  protected escolherEquipe(e: EquipeNaFonteResposta): void {
    this.equipe.set(e);
    this.campeonatos.set(null);
    this.escolhidos.set(new Set());
    this.resultado.set(null);
    this.verCampeonatos();
  }

  protected trocarEquipe(): void {
    this.equipe.set(null);
    this.campeonatos.set(null);
    this.resultado.set(null);
  }

  protected verCampeonatos(): void {
    const equipe = this.equipe();
    if (!equipe) return;
    this.carregandoCampeonatos.set(true);
    this.erro.set(null);
    listarCampeonatosNaFonte(this.http, this.raiz, {
      equipeId: equipe.id,
      temporada: this.temporada(),
    }).subscribe({
      next: (r) => {
        this.campeonatos.set(r.body);
        this.escolhidos.set(new Set());
        this.carregandoCampeonatos.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.carregandoCampeonatos.set(false);
        this.erro.set(mensagem(e));
      },
    });
  }

  protected jaVinculado(c: CampeonatoNaFonteResposta): boolean {
    const v = this.vinculo();
    return !!v && v.competicoes.some((x) => x.nome === c.nome && x.temporada === this.temporada());
  }

  protected alternar(id: string, marcado: boolean): void {
    const novos = new Set(this.escolhidos());
    if (marcado) novos.add(id);
    else novos.delete(id);
    this.escolhidos.set(novos);
  }

  protected vincular(): void {
    const equipe = this.equipe();
    if (!equipe || !this.podeVincular()) return;
    this.vinculando.set(true);
    this.erro.set(null);
    vincularClubeAFonte(this.http, this.raiz, {
      body: {
        equipeId: equipe.id,
        equipe: equipe.nome,
        temporada: this.temporada(),
        campeonatos: [...this.escolhidos()],
      },
    }).subscribe({
      next: (r) => {
        this.resultado.set(r.body);
        this.vinculando.set(false);
        obterVinculoComAFonte(this.http, this.raiz).subscribe({
          next: (v) => this.vinculo.set(v.body),
        });
      },
      error: (e: HttpErrorResponse) => {
        this.vinculando.set(false);
        this.erro.set(mensagem(e));
      },
    });
  }
}

function mensagem(e: HttpErrorResponse): string {
  const detalhe = (e.error as { detail?: string } | null)?.detail;
  if (e.status === 502) return 'A API-Football não respondeu agora. Tente de novo em instantes.';
  return detalhe ?? 'Não foi possível concluir. Tente de novo.';
}

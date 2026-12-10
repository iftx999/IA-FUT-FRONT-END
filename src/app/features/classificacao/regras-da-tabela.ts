import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiConfiguration } from '../../api/api-configuration';
import { obterCompeticao } from '../../api/fn/calendario/obter-competicao';
import { obterRegrasDaClassificacao } from '../../api/fn/classificacao/obter-regras-da-classificacao';
import { salvarRegrasDaClassificacao } from '../../api/fn/classificacao/salvar-regras-da-classificacao';
import { CompeticaoResposta, CriterioResposta, ZonaResposta } from '../../api/models';
import { Icone } from '../../compartilhado/icone';
import { CORES_DA_ZONA, corCss } from './rotulos';

type Criterio = CriterioResposta['criterio'];

/** Edita a ordem dos critérios de desempate e as zonas da tabela de uma competição. */
@Component({
  selector: 'app-regras-da-tabela',
  imports: [
    FormsModule,
    RouterLink,
    MatButton,
    MatIconButton,
    MatFormField,
    MatLabel,
    MatInput,
    MatSelect,
    MatOption,
    MatTooltip,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './regras-da-tabela.html',
  styleUrl: './regras-da-tabela.scss',
})
export default class RegrasDaTabela implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly raiz = inject(ApiConfiguration).rootUrl;
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly avisos = inject(MatSnackBar);

  protected readonly cores = CORES_DA_ZONA;
  protected readonly corCss = corCss;

  protected readonly competicaoId = signal<string | null>(null);
  protected readonly competicao = signal<CompeticaoResposta | null>(null);
  protected readonly disponiveis = signal<CriterioResposta[]>([]);
  protected readonly padrao = signal<Criterio[]>([]);
  protected readonly criterios = signal<Criterio[] | null>(null);
  protected readonly zonas = signal<ZonaResposta[]>([]);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly naoUsados = computed(() =>
    this.disponiveis().filter((d) => !(this.criterios() ?? []).includes(d.criterio)),
  );

  ngOnInit(): void {
    const id = this.rota.snapshot.queryParamMap.get('competicao');
    if (!id) {
      void this.router.navigate(['/calendario/classificacao']);
      return;
    }
    this.competicaoId.set(id);
    obterCompeticao(this.http, this.raiz, { id }).subscribe({
      next: (r) => this.competicao.set(r.body),
    });
    obterRegrasDaClassificacao(this.http, this.raiz, { competicaoId: id }).subscribe({
      next: (r) => {
        this.disponiveis.set(r.body.disponiveis);
        this.padrao.set(r.body.padrao);
        this.criterios.set(r.body.criterios.map((c) => c.criterio));
        this.zonas.set(r.body.zonas);
      },
      error: () => this.erro.set('Não foi possível carregar as regras.'),
    });
  }

  protected rotulo(c: Criterio): string {
    return this.disponiveis().find((d) => d.criterio === c)?.rotulo ?? c;
  }

  protected mover(indice: number, passo: -1 | 1): void {
    this.criterios.update((lista) => {
      const nova = [...(lista ?? [])];
      const destino = indice + passo;
      if (destino < 0 || destino >= nova.length) return nova;
      [nova[indice], nova[destino]] = [nova[destino], nova[indice]];
      return nova;
    });
  }

  protected remover(indice: number): void {
    this.criterios.update((lista) => (lista ?? []).filter((_, i) => i !== indice));
  }

  protected adicionar(c: Criterio): void {
    this.criterios.update((lista) => [...(lista ?? []), c]);
  }

  protected restaurarPadrao(): void {
    this.criterios.set([...this.padrao()]);
  }

  protected adicionarZona(): void {
    const fim = Math.max(0, ...this.zonas().map((z) => z.fim));
    this.zonas.update((z) => [...z, { inicio: fim + 1, fim: fim + 1, nome: '', cor: 'PRINCIPAL' }]);
  }

  protected mudarZona(indice: number, campo: keyof ZonaResposta, valor: string | number): void {
    this.zonas.update((lista) =>
      lista.map((z, i) => (i === indice ? ({ ...z, [campo]: valor } as ZonaResposta) : z)),
    );
  }

  protected removerZona(indice: number): void {
    this.zonas.update((lista) => lista.filter((_, i) => i !== indice));
  }

  protected salvar(): void {
    const id = this.competicaoId();
    if (!id) return;
    const invalida = this.zonas().find((z) => !z.nome.trim() || z.inicio < 1 || z.fim < z.inicio);
    if (invalida) {
      this.erro.set('Cada zona precisa de nome e de posições válidas (início até o fim).');
      return;
    }
    this.erro.set(null);
    this.salvando.set(true);
    salvarRegrasDaClassificacao(this.http, this.raiz, {
      competicaoId: id,
      body: {
        criterios: this.criterios() ?? [],
        zonas: this.zonas().map((z) => ({ ...z, nome: z.nome.trim() })),
      },
    }).subscribe({
      next: () => {
        this.salvando.set(false);
        this.avisos.open('Regras da tabela salvas.', undefined, { duration: 3000 });
        void this.router.navigate(['/calendario/classificacao'], {
          queryParams: { competicao: id },
        });
      },
      error: (e: { error?: { detail?: string } }) => {
        this.salvando.set(false);
        this.erro.set(e.error?.detail ?? 'Não foi possível salvar as regras.');
      },
    });
  }
}

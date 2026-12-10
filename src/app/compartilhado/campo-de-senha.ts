import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconButton } from '@angular/material/button';
import { MatError, MatFormField, MatHint, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Icone } from './icone';

/** Campo de senha com botão de mostrar e ocultar. */
@Component({
  selector: 'app-campo-de-senha',
  imports: [
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatHint,
    MatError,
    MatSuffix,
    MatInput,
    MatIconButton,
    Icone,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-form-field>
      <mat-label>{{ rotulo() }}</mat-label>
      <input
        matInput
        [type]="visivel() ? 'text' : 'password'"
        [formControl]="controle()"
        [attr.autocomplete]="preenchimento()"
      />
      <button
        mat-icon-button
        matSuffix
        type="button"
        [attr.aria-label]="visivel() ? 'Ocultar senha' : 'Mostrar senha'"
        [attr.aria-pressed]="visivel()"
        (click)="visivel.set(!visivel())"
      >
        <app-icone [nome]="visivel() ? 'olho-fechado' : 'olho'" />
      </button>
      @if (dica(); as d) {
        <mat-hint>{{ d }}</mat-hint>
      }
      <mat-error>{{ erro() }}</mat-error>
    </mat-form-field>
  `,
  styles: `
    :host,
    mat-form-field {
      display: block;
      width: 100%;
    }
  `,
})
export class CampoDeSenha {
  readonly rotulo = input('Senha');
  readonly controle = input.required<FormControl<string>>();
  readonly preenchimento = input<'current-password' | 'new-password'>('current-password');
  readonly dica = input<string | null>(null);
  readonly erro = input('Informe a senha.');

  protected readonly visivel = signal(false);
}

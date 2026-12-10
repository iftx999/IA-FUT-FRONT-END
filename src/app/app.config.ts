import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { provideApiConfiguration } from './api/api-configuration';
import { routes } from './app.routes';
import { autenticacaoInterceptor } from './core/auth/interceptor';
import { Sessao } from './core/auth/sessao';
import { PaginacaoEmPortugues } from './compartilhado/paginacao';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Mesma origem: em dev o proxy do ng serve encaminha /api para o back-end.
    provideApiConfiguration(''),
    provideHttpClient(withInterceptors([autenticacaoInterceptor])),
    provideRouter(routes, withComponentInputBinding()),
    {
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: { appearance: 'outline', subscriptSizing: 'dynamic', hideRequiredMarker: true },
    },
    { provide: MatPaginatorIntl, useClass: PaginacaoEmPortugues },
    // Retoma a sessão pelo cookie de renovação antes da primeira navegação.
    provideAppInitializer(() => inject(Sessao).restaurar()),
  ],
};

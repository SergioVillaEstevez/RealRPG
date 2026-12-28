import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withNavigationErrorHandler } from '@angular/router';
import { routes } from './app.routes';
import { outdated, refresh } from './core/fresh';
import { GameService } from './core/game.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withNavigationErrorHandler((e) => {
        if (outdated(e.error) && !refresh(e.url))
          inject(GameService).notify('No se puede cargar. Revisa tu conexión', '#ff8fa3');
      }),
    ),
  ],
};

import { bootstrapApplication } from '@angular/platform-browser';
import { NavigationEnd, NavigationError, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { sound } from './app/audio/sound';

/** Starts the game, and ends once there is something to see. */
export async function boot() {
  const { injector } = await bootstrapApplication(App, appConfig);
  const router = injector.get(Router);
  if (router.navigated) return;
  await firstValueFrom(
    router.events.pipe(filter((e) => e instanceof NavigationEnd || e instanceof NavigationError)),
  );
}
/** The mark of the studio, where the browser lets something sound before being touched. */
export const sting = () => sound.sting('estudio');

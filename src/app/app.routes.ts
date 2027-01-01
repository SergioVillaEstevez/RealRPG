import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  Routes,
} from '@angular/router';
import { FIRST_LOOK } from './core/figure';
import { ARMS } from './core/data';
import { GameService } from './core/game.service';

const hasHero: CanActivateFn = async () => {
  const save = inject(GameService).save();
  if (!save) return inject(Router).parseUrl('/crear');
  // Every screen builds the hunter at once, so its pieces come first.
  await import('./art/vroid').then((m) => m.bring(save.hero.look));
  return true;
};
const noHero: CanActivateFn = async () => {
  if (inject(GameService).save()) return inject(Router).parseUrl('/');
  await import('./art/vroid').then((m) => m.bring(FIRST_LOOK));
  return true;
};
const gifted = () => {
  const s = inject(GameService).save();
  // Without weapons there is no tree of weapons to climb.
  return !ARMS || (!!s?.quirk && !s.equip.arma);
};
const hasFight: CanActivateFn = async () => {
  const enc = inject(GameService).encounter();
  if (!enc) return inject(Router).parseUrl('/jugar');
  const all = [...enc.allies, ...enc.foes.flatMap((f) => f.hunter ?? [])];
  const { bring } = await import('./art/vroid');
  await Promise.all(all.map((h) => bring(h.hero.look)));
  return true;
};
const hasShop: CanActivateFn = () =>
  !!inject(GameService).shop() || inject(Router).parseUrl('/jugar');

const hasVisit: CanActivateFn = () =>
  !!inject(GameService).visit() || inject(Router).parseUrl('/mundo');

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Until what has just changed is on screen. Hidden pages do not paint. */
const painted = () =>
  Promise.race([
    new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    wait(300),
  ]);
/** The world takes a while: its curtain has to be there before it begins. */
const toWorld: CanActivateFn = async (r: ActivatedRouteSnapshot, s: RouterStateSnapshot) => {
  const { loading } = inject(GameService);
  const hero = hasHero(r, s) as Promise<unknown>;
  // Coming out of a house one was already there.
  if (/^\/(dentro|tienda)/.test(inject(Router).url)) return hero as Promise<boolean>;
  loading.set(0);
  // Its picture first, but without waiting for it forever.
  await Promise.all([painted(), wait(650)]);
  const ok = await hero;
  if (ok !== true) {
    loading.set(null);
    return ok as boolean;
  }
  loading.set(0.2);
  await import('./screens/realm');
  loading.set(0.62);
  await painted();
  return true;
};

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [hasHero],
    loadComponent: () => import('./screens/home').then((m) => m.Home),
  },
  {
    path: 'crear',
    canActivate: [noHero],
    data: { bare: true },
    loadComponent: () => import('./screens/create').then((m) => m.Create),
  },
  {
    path: 'aspecto',
    canActivate: [hasHero],
    data: { bare: true, edit: true },
    loadComponent: () => import('./screens/create').then((m) => m.Create),
  },
  {
    path: 'mapa',
    canActivate: [hasHero],
    loadComponent: () => import('./screens/map').then((m) => m.WorldMap),
  },
  {
    path: 'equipo',
    canActivate: [hasHero],
    loadComponent: () => import('./screens/gear').then((m) => m.Gear),
  },
  {
    // Whoever has a gift and no weapon has no tree: there are the powers.
    path: 'habilidades',
    canMatch: [gifted],
    canActivate: [hasHero],
    loadComponent: () => import('./screens/powers').then((m) => m.Powers),
  },
  {
    path: 'poderes',
    canActivate: [hasHero],
    loadComponent: () => import('./screens/powers').then((m) => m.Powers),
  },
  {
    path: 'habilidades',
    canActivate: [hasHero],
    loadComponent: () => import('./screens/skills').then((m) => m.Skills),
  },
  {
    path: 'especialidad',
    canActivate: [hasHero],
    data: { bare: true },
    loadComponent: () => import('./screens/spec').then((m) => m.SpecScreen),
  },
  {
    path: 'espiritus',
    canActivate: [hasHero],
    loadComponent: () => import('./screens/spirits').then((m) => m.Spirits),
  },
  {
    path: 'misiones',
    canActivate: [hasHero],
    loadComponent: () => import('./screens/quests').then((m) => m.Quests),
  },
  {
    path: 'codice',
    canActivate: [hasHero],
    data: { bare: true },
    loadComponent: () => import('./screens/codex').then((m) => m.Codex),
  },
  {
    path: 'tienda',
    canActivate: [hasHero, hasShop],
    data: { bare: true },
    loadComponent: () => import('./screens/shop').then((m) => m.Shop),
  },
  {
    path: 'jugar',
    canActivate: [hasHero],
    loadComponent: () => import('./screens/play').then((m) => m.Play),
  },
  {
    path: 'mundo',
    canActivate: [toWorld],
    data: { bare: true },
    loadComponent: () => import('./screens/realm').then((m) => m.Realm),
  },
  {
    path: 'dentro',
    canActivate: [hasHero, hasVisit],
    data: { bare: true },
    loadComponent: () => import('./screens/inside').then((m) => m.Inside),
  },
  {
    path: 'torre',
    canActivate: [hasHero],
    data: { bare: true },
    loadComponent: () => import('./screens/tower').then((m) => m.TowerScreen),
  },
  {
    path: 'monarca',
    canActivate: [hasHero],
    data: { bare: true },
    loadComponent: () => import('./screens/throne').then((m) => m.Throne),
  },
  {
    path: 'mazmorra',
    canActivate: [hasHero],
    data: { bare: true },
    loadComponent: () => import('./screens/dungeon').then((m) => m.Dungeon),
  },
  {
    path: 'combate',
    canActivate: [hasHero, hasFight],
    data: { bare: true },
    loadComponent: () => import('./screens/fight').then((m) => m.Fight),
  },
  { path: '**', redirectTo: '' },
];

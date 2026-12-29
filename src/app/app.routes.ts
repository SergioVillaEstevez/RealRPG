import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { GameService } from './core/game.service';

const hasHero: CanActivateFn = async () => {
  const save = inject(GameService).save();
  if (!save) return inject(Router).parseUrl('/crear');
  // Every screen builds the hunter at once, so its pieces come first.
  if (save.hero.look.kit) await import('./art/vroid').then((m) => m.bring(save.hero.look));
  return true;
};
const noHero: CanActivateFn = () => !inject(GameService).save() || inject(Router).parseUrl('/');
const hasFight: CanActivateFn = () =>
  !!inject(GameService).encounter() || inject(Router).parseUrl('/jugar');
const hasShop: CanActivateFn = () =>
  !!inject(GameService).shop() || inject(Router).parseUrl('/jugar');

const hasVisit: CanActivateFn = () =>
  !!inject(GameService).visit() || inject(Router).parseUrl('/mundo');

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
    path: 'casa',
    canActivate: [hasHero],
    data: { bare: true },
    loadComponent: () => import('./screens/house').then((m) => m.HouseScreen),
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
    canActivate: [hasHero],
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

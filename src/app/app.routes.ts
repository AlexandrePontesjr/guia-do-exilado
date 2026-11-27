import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'item', loadComponent: () => import('./item/item-info.component').then((m) => m.ItemInfoComponent) },
  { path: 'hud', loadComponent: () => import('./hud/hud.component').then((m) => m.HudComponent) },
  {
    path: '',
    loadComponent: () => import('./shell/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'campanha' },
      { path: 'campanha', loadComponent: () => import('./pages/campaign/campaign.component').then((m) => m.CampaignComponent) },
      { path: 'mapas', loadComponent: () => import('./pages/maps/maps.component').then((m) => m.MapsComponent) },
      { path: 'regex', loadComponent: () => import('./pages/regex/regex.component').then((m) => m.RegexComponent) },
      { path: 'configuracoes', loadComponent: () => import('./pages/settings/settings.component').then((m) => m.SettingsComponent) },
    ],
  },
  { path: '**', redirectTo: 'campanha' },
];

import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'macros', loadComponent: () => import('./macros/macro-menu.component').then((m) => m.MacroMenuComponent) },
  { path: 'regex-quick', loadComponent: () => import('./quick-regex/quick-regex.component').then((m) => m.QuickRegexComponent) },
  { path: 'price', loadComponent: () => import('./price/price-check.component').then((m) => m.PriceCheckComponent) },
  { path: 'item', loadComponent: () => import('./item/item-info.component').then((m) => m.ItemInfoComponent) },
  { path: 'hud', loadComponent: () => import('./hud/hud.component').then((m) => m.HudComponent) },
  {
    path: '',
    loadComponent: () => import('./shell/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'campanha' },
      { path: 'campanha', loadComponent: () => import('./pages/campaign/campaign.component').then((m) => m.CampaignComponent) },
      { path: 'atos', redirectTo: 'campanha' },
      { path: 'mapas', loadComponent: () => import('./pages/maps/maps.component').then((m) => m.MapsComponent) },
      {
        path: 'profit',
        data: { key: 'profit', icon: 'spark' },
        loadComponent: () => import('./pages/coming-soon/coming-soon.component').then((m) => m.ComingSoonComponent),
      },
      {
        path: 'craft',
        data: { key: 'craft', icon: 'sliders' },
        loadComponent: () => import('./pages/coming-soon/coming-soon.component').then((m) => m.ComingSoonComponent),
      },
      { path: 'macros-chat', loadComponent: () => import('./pages/macros/macros.component').then((m) => m.MacrosComponent) },
      { path: 'regex', loadComponent: () => import('./pages/regex/regex.component').then((m) => m.RegexComponent) },
      { path: 'configuracoes', loadComponent: () => import('./pages/settings/settings.component').then((m) => m.SettingsComponent) },
    ],
  },
  { path: '**', redirectTo: 'campanha' },
];

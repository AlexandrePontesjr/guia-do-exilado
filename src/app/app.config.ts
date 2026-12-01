import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { routes } from './app.routes';
import { ConfigService } from './core/config.service';
import { DataService } from './core/data.service';
import { GuideEngine } from './core/guide-engine.service';
import { LogWatcherService } from './core/log-watcher.service';
import { ObsAppViewService } from './core/obs-app-view.service';
import { StateService } from './core/state.service';
import { TimerService } from './core/timer.service';
import { UpdateService } from './core/update.service';

/** Janelas de overlay (HUD e item info) só exibem dados; o estado mora na janela principal. */
export const isHudWindow = () => /^#\/(hud|item|macros|price|widget|regex-quick)/.test(location.hash);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation()),
    provideAppInitializer(async () => {
      const data = inject(DataService);
      const config = inject(ConfigService);
      const state = inject(StateService);
      const guide = inject(GuideEngine);
      const timer = inject(TimerService);
      const log = inject(LogWatcherService);
      const updates = inject(UpdateService);
      const obsView = inject(ObsAppViewService);
      await Promise.all([data.load(), config.load()]);
      // A checagem de preço e a prévia do anúncio também vão para o OBS (gravadas, como o app aberto).
      if (/^#\/price/.test(location.hash)) obsView.start();
      if (isHudWindow()) return; // o HUD só exibe o snapshot enviado pela janela principal
      await state.load();
      guide.init();
      timer.init();
      log.start();
      updates.start();
      obsView.start();
    }),
  ],
};

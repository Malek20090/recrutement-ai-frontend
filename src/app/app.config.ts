import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import {
  provideHttpClient,
  withInterceptors
} from '@angular/common/http';

import { routes } from './app.routes';
import {
  authTokenInterceptor
} from './core/interceptors/auth-token.interceptor';
import {
  authRefreshInterceptor
} from './core/interceptors/auth-refresh.interceptor';
import {
  detectionChangementsInterceptor
} from './core/interceptors/detection-changements.interceptor';

/**
 * Détection de changements : zone.js (voir main.ts / angular.json
 * "polyfills") déclenche automatiquement un rafraîchissement de la vue
 * après chaque opération asynchrone (réponse HTTP, timer...), ce qui
 * correspond au style utilisé partout dans l'appli (mise à jour de
 * champs simples dans un .subscribe(), pas de signaux). Ne PAS ajouter
 * provideZonelessChangeDetection() ici : ce mode ne rafraîchit la vue
 * que pour les signaux / le pipe async, pas pour ce style de code — un
 * essai précédent avec ce provider a justement causé un blocage de
 * l'affichage (Dashboard, Analyse IA, Notifications) tant qu'aucun clic
 * ne forçait un nouveau cycle de détection.
 *
 * detectionChangementsInterceptor est un filet de sécurité en plus :
 * même après avoir activé zone.js, certaines pages restaient bloquées
 * sur leur spinner tant qu'aucun clic ne forçait un rafraîchissement.
 * Cet intercepteur force ce rafraîchissement automatiquement après
 * chaque réponse HTTP (voir ce fichier pour le détail). Il est placé
 * en premier pour ne se déclencher qu'une fois la réponse définitive
 * obtenue (après un éventuel rafraîchissement de token par
 * authRefreshInterceptor).
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([
        detectionChangementsInterceptor,
        authRefreshInterceptor,
        authTokenInterceptor
      ])
    )
  ]
};
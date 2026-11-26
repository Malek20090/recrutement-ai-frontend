// Import explicite en plus de "polyfills": ["zone.js"] dans angular.json :
// double garantie que zone.js est bien chargé avant le bootstrap, quel
// que soit l'ordre de traitement des polyfills par le dev-server Vite.
import 'zone.js';

import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));

import {
  Component,
  inject
} from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { PreferencesService } from './core/services/preferences.service';
import { ThemeService } from './core/services/theme.service';
import { UiPreferencesService } from './core/services/ui-preferences.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  private readonly themeService = inject(ThemeService);
  private readonly uiPreferencesService = inject(UiPreferencesService);
  private readonly preferencesService = inject(PreferencesService);

  constructor() {
    this.themeService.loadSavedTheme();
    this.uiPreferencesService.chargerPreferencesSauvegardees();
    this.preferencesService.chargerPreferencesSauvegardees();
  }
}

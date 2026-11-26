import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  inject,
  Output
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ThemeId } from '../../models/theme.model';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './navbar.html',
  styleUrls: ['./navbar.css']
})
export class Navbar {
  @Output() toggleSidebar = new EventEmitter<void>();

  private readonly authService = inject(AuthService);
  protected readonly themeService = inject(ThemeService);
  protected readonly notificationService = inject(NotificationService);

  readonly themes = this.themeService.getThemes();

  globalSearch = '';
  profileOpen = false;

  selectTheme(id: ThemeId): void {
    this.themeService.setTheme(id);
  }

  isThemeActive(id: ThemeId): boolean {
    return this.themeService.currentTheme().id === id;
  }

  toggleProfile(): void {
    this.profileOpen = !this.profileOpen;
  }

  logout(): void {
    this.authService.logout();
  }

  get initiales(): string {
    const utilisateur = this.authService.utilisateur();

    return utilisateur
      ? `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`
          .toLocaleUpperCase('fr-FR')
      : 'AR';
  }

  get nom(): string {
    const utilisateur = this.authService.utilisateur();

    return utilisateur
      ? utilisateur.prenom || utilisateur.nom
      : 'Admin';
  }

  get role(): string {
    return this.authService.role() ?? 'RECRUTEUR';
  }

  get notificationsRoute(): string | null {
    const role = this.authService.role() ?? 'RECRUTEUR';

    // L'espace admin n'a pas (encore) de centre de notifications dédié :
    // on n'active pas le lien pour éviter une navigation vers une route
    // inexistante.
    if (role === 'ADMIN') {
      return null;
    }

    return `/${role.toLowerCase()}/notifications`;
  }
}

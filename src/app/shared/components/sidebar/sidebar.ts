import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  Output,
  inject
} from '@angular/core';
import {
  RouterLink,
  RouterLinkActive
} from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { RoleUtilisateur } from '../../models/utilisateur.model';

interface NavigationItem {
  label: string;
  route: string;
  icon: string;
  badge?: number;
}

type NavigationByRole = Record<RoleUtilisateur, NavigationItem[]>;

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RouterLinkActive
  ],
  templateUrl: './sidebar.html',
  styleUrls: ['./sidebar.css']
})
export class Sidebar {
  @Input() collapsed = false;
  @Input() mobileOpen = false;

  @Output() closeMobile = new EventEmitter<void>();

  private readonly themeService = inject(ThemeService);
  private readonly authService = inject(AuthService);

  private readonly navigation: NavigationByRole = {
    ADMIN: [
      { label: 'Dashboard', route: '/admin/dashboard', icon: 'home' },
      { label: 'Utilisateurs', route: '/admin/utilisateurs', icon: 'shield' },
      { label: 'Recruteurs', route: '/admin/recruteurs', icon: 'team' },
      { label: 'Statistiques', route: '/admin/statistiques', icon: 'chart' },
      { label: 'Paramètres', route: '/admin/parametres', icon: 'settings' }
    ],
    RECRUTEUR: [
      { label: 'Dashboard', route: '/recruteur/dashboard', icon: 'home' },
      { label: 'Candidats', route: '/recruteur/candidats', icon: 'users' },
      { label: 'Offres', route: '/recruteur/offres', icon: 'briefcase' },
      { label: 'Candidatures', route: '/recruteur/candidatures', icon: 'clipboard' },
      { label: 'Entretiens', route: '/recruteur/entretiens', icon: 'calendar' },
      { label: 'Analyse IA', route: '/recruteur/analyse-ia', icon: 'chart' },
      {
        label: 'Notifications',
        route: '/recruteur/notifications',
        icon: 'bell',
        badge: 8
      }
    ],
    CANDIDAT: [
      { label: 'Mon espace', route: '/candidat/dashboard', icon: 'home' },
      { label: 'Mon profil', route: '/candidat/profil', icon: 'users' },
      {
        label: 'Mes candidatures',
        route: '/candidat/mes-candidatures',
        icon: 'clipboard'
      },
      {
        label: 'Offres disponibles',
        route: '/candidat/offres',
        icon: 'briefcase'
      },
      {
        label: 'Notifications',
        route: '/candidat/notifications',
        icon: 'bell',
        badge: 3
      }
    ],
    MANAGER: [
      { label: 'Dashboard', route: '/manager/dashboard', icon: 'home' },
      { label: 'Candidatures', route: '/manager/candidatures', icon: 'clipboard' },
      { label: 'Décisions', route: '/manager/decisions', icon: 'shield' },
      { label: 'Analyse IA', route: '/manager/analyse-ia', icon: 'chart' },
      {
        label: 'Notifications',
        route: '/manager/notifications',
        icon: 'bell',
        badge: 2
      }
    ]
  };

  get items(): NavigationItem[] {
    const role = this.authService.role() ?? 'RECRUTEUR';

    return this.navigation[role];
  }

  get utilisateurInitiales(): string {
    const utilisateur = this.authService.utilisateur();

    return utilisateur
      ? `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`
          .toLocaleUpperCase('fr-FR')
      : 'AR';
  }

  get utilisateurNom(): string {
    const utilisateur = this.authService.utilisateur();

    return utilisateur
      ? `${utilisateur.prenom} ${utilisateur.nom}`.trim()
      : 'Admin Recruteur';
  }

  get utilisateurEmail(): string {
    return this.authService.utilisateur()?.email ?? 'admin@recrutement-ia.com';
  }

  get darkModeActive(): boolean {
    return this.themeService.currentTheme().id === 'sombre-violet';
  }

  toggleDarkMode(): void {
    this.themeService.setTheme(
      this.darkModeActive ? 'indigo-violet' : 'sombre-violet'
    );
  }

  closeOnNavigation(): void {
    this.closeMobile.emit();
  }
}

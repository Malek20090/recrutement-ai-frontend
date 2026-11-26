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
import { NotificationService } from '../../../core/services/notification.service';
import { ThemeService } from '../../../core/services/theme.service';
import { RoleUtilisateur } from '../../models/utilisateur.model';

interface NavigationItem {
  label: string;
  route: string;
  icon: string;
  badge?: number;
  badgeText?: string;
  section?: string;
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
  protected readonly notificationService = inject(NotificationService);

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
      { label: 'Mon entreprise', route: '/recruteur/entreprise', icon: 'building' },
      { label: 'Candidats', route: '/recruteur/candidats', icon: 'users' },
      { label: 'Offres', route: '/recruteur/offres', icon: 'briefcase' },
      { label: 'Candidatures', route: '/recruteur/candidatures', icon: 'clipboard' },
      { label: 'Entretiens', route: '/recruteur/entretiens', icon: 'calendar' },
      { label: 'Analyse IA', route: '/recruteur/analyse-ia', icon: 'chart' },
      {
        label: 'Notifications',
        route: '/recruteur/notifications',
        icon: 'bell'
      }
    ],
    CANDIDAT: [
      { label: 'Mon espace', route: '/candidat/dashboard', icon: 'home' },
      { label: 'Mon profil', route: '/candidat/profil', icon: 'users' },
      { label: 'Mes candidatures', route: '/candidat/mes-candidatures', icon: 'clipboard' },
      {
        label: 'Offres disponibles',
        route: '/candidat/offres',
        icon: 'briefcase',
        section: "Offres d'emploi"
      },
      {
        label: 'Entreprises',
        route: '/candidat/entreprises',
        icon: 'building',
        section: "Offres d'emploi"
      },
      {
        label: 'Alertes emploi',
        route: '/candidat/alertes',
        icon: 'bell',
        section: "Offres d'emploi"
      },
      {
        label: 'Statistiques',
        route: '/candidat/statistiques',
        icon: 'chart',
        section: 'Analytiques'
      },
      {
        label: 'Tableaux de bord',
        route: '/candidat/tableaux-de-bord',
        icon: 'layout',
        section: 'Analytiques'
      },
      {
        label: 'CV Builder',
        route: '/candidat/profil',
        icon: 'file',
        section: 'Outils'
      },
      {
        label: 'Assistant IA',
        route: '/candidat/profil',
        icon: 'sparkles',
        section: 'Outils',
        badgeText: 'Nouveau'
      },
      {
        label: 'Documents',
        route: '/candidat/documents',
        icon: 'file',
        section: 'Outils'
      },
      {
        label: 'Tests techniques',
        route: '/candidat/tests-techniques',
        icon: 'code',
        section: 'Outils'
      },
      {
        label: 'Signaler un problème',
        route: '/candidat/signaler-probleme',
        icon: 'alert',
        section: 'Outils'
      },
      {
        label: 'Notifications',
        route: '/candidat/notifications',
        icon: 'bell'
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
        icon: 'bell'
      }
    ]
  };

  get items(): NavigationItem[] {
    const role = this.authService.role() ?? 'RECRUTEUR';

    return this.navigation[role];
  }

  /**
   * Le badge "Notifications" est calculé en direct depuis le compteur réel
   * de notifications non lues (NotificationService) plutôt que fixé en dur
   * dans la config de navigation ci-dessus. Les autres badges (ex: "Nouveau"
   * sur Assistant IA) restent statiques.
   */
  badgeForItem(item: NavigationItem): number {
    if (item.route.endsWith('/notifications')) {
      return this.notificationService.unreadCount();
    }

    return item.badge ?? 0;
  }

  estNouvelleSection(index: number): boolean {
    const items = this.items;
    const section = items[index]?.section;

    if (!section) {
      return false;
    }

    return items[index - 1]?.section !== section;
  }

  get estCandidat(): boolean {
    return this.authService.role() === 'CANDIDAT';
  }

  readonly promoCircleCirconference = 2 * Math.PI * 26;

  get promoCircleOffset(): number {
    return this.promoCircleCirconference * (1 - this.profilCompletion / 100);
  }

  get profilCompletion(): number {
    const utilisateur = this.authService.utilisateur();

    if (!utilisateur) {
      return 0;
    }

    const champs = [
      Boolean(utilisateur.prenom?.trim()),
      Boolean(utilisateur.nom?.trim()),
      Boolean(utilisateur.telephone?.trim())
    ];

    return Math.round((champs.filter(Boolean).length / champs.length) * 100);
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

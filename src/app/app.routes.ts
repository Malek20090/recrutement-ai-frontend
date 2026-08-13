import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { themeSelectedGuard } from './core/guards/theme-selected.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/auth/login/login')
        .then(component => component.Login)
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./pages/auth/register/register')
        .then(component => component.Register)
  },
  {
    path: 'splash',
    loadComponent: () =>
      import('./pages/splash/splash.component')
        .then(component => component.SplashComponent)
  },
  {
    path: 'choix-theme',
    loadComponent: () =>
      import(
        './pages/theme-selection/theme-selection.component'
      ).then(component => component.ThemeSelectionComponent)
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'choix-theme'
  },
  {
    path: 'admin',
    canActivate: [
      themeSelectedGuard,
      authGuard,
      roleGuard
    ],
    data: {
      roles: ['ADMIN']
    },
    loadComponent: () =>
      import('./layouts/admin-layout/admin-layout')
        .then(component => component.AdminLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/dashboard')
            .then(component => component.Dashboard)
      },
      {
        path: 'utilisateurs',
        loadComponent: () =>
          import(
            './pages/admin/admin-users/admin-users'
          ).then(component => component.AdminUsers)
      },
      {
        path: 'recruteurs',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Gestion des recruteurs',
          description: 'Administrez les recruteurs et leurs responsabilités.'
        }
      },
      {
        path: 'statistiques',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Statistiques globales',
          description: 'Suivez la santé complète de la plateforme.'
        }
      },
      {
        path: 'parametres',
        loadComponent: () =>
          import('./pages/parametres/parametres')
            .then(component => component.Parametres)
      }
    ]
  },
  {
    path: 'recruteur',
    canActivate: [
      themeSelectedGuard,
      authGuard,
      roleGuard
    ],
    data: {
      roles: ['RECRUTEUR']
    },
    loadComponent: () =>
      import('./layouts/admin-layout/admin-layout')
        .then(component => component.AdminLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/dashboard')
            .then(component => component.Dashboard)
      },
      {
        path: 'candidats',
        loadComponent: () =>
          import(
            './pages/candidats/candidat-list/candidat-list'
          ).then(component => component.CandidatList)
      },
      {
        path: 'candidats/nouveau',
        loadComponent: () =>
          import(
            './pages/candidats/candidat-form/candidat-form'
          ).then(component => component.CandidatForm)
      },
      {
        path: 'candidats/:id/modifier',
        loadComponent: () =>
          import(
            './pages/candidats/candidat-form/candidat-form'
          ).then(component => component.CandidatForm)
      },
      {
        path: 'candidats/:id',
        loadComponent: () =>
          import(
            './pages/candidats/candidat-details/candidat-details'
          ).then(component => component.CandidatDetails)
      },
      {
        path: 'offres',
        loadComponent: () =>
          import(
            './pages/offres/offre-list/offre-list'
          ).then(component => component.OffreList)
      },
      {
        path: 'offres/nouvelle',
        loadComponent: () =>
          import(
            './pages/offres/offre-form/offre-form'
          ).then(component => component.OffreForm)
      },
      {
        path: 'offres/:id/modifier',
        loadComponent: () =>
          import(
            './pages/offres/offre-form/offre-form'
          ).then(component => component.OffreForm)
      },
      {
        path: 'offres/:id',
        loadComponent: () =>
          import(
            './pages/offres/offre-details/offre-details'
          ).then(component => component.OffreDetails)
      },
      {
        path: 'candidatures',
        loadComponent: () =>
          import(
            './pages/candidatures/candidature-list/candidature-list'
          ).then(component => component.CandidatureList)
      },
      {
        path: 'entretiens',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Entretiens',
          description: 'Planifiez les rendez-vous candidats et les échanges.'
        }
      },
      {
        path: 'analyse-ia',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Analyse IA',
          description: 'Préparez les recommandations et scores candidats.'
        }
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Notifications',
          description: 'Consultez les alertes de votre activité recrutement.'
        }
      }
    ]
  },
  {
    path: 'candidat',
    canActivate: [
      themeSelectedGuard,
      authGuard,
      roleGuard
    ],
    data: {
      roles: ['CANDIDAT']
    },
    loadComponent: () =>
      import('./layouts/admin-layout/admin-layout')
        .then(component => component.AdminLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-dashboard/candidat-dashboard'
          ).then(component => component.CandidatDashboard)
      },
      {
        path: 'profil',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-profil/candidat-profil'
          ).then(component => component.CandidatProfil)
      },
      {
        path: 'mes-candidatures',
        loadComponent: () =>
          import(
            './pages/candidatures/candidature-list/candidature-list'
          ).then(component => component.CandidatureList)
      },
      {
        path: 'offres',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-offres/candidat-offres'
          ).then(component => component.CandidatOffres)
      },
      {
        path: 'offres/:id',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-offre-details/candidat-offre-details'
          ).then(component => component.CandidatOffreDetails)
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Mes notifications',
          description: 'Recevez les mises à jour de vos candidatures.'
        }
      },
      {
        path: 'entreprises',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Entreprises',
          description: 'Découvrez bientôt les entreprises qui recrutent sur la plateforme.'
        }
      },
      {
        path: 'alertes',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Alertes emploi',
          description: 'Recevez bientôt une notification dès qu\'une offre correspond à votre profil.'
        }
      },
      {
        path: 'statistiques',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Statistiques',
          description: 'Suivez bientôt vos statistiques de candidature en un coup d\'œil.'
        }
      },
      {
        path: 'tableaux-de-bord',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Tableaux de bord',
          description: 'Des tableaux de bord personnalisés arrivent bientôt.'
        }
      },
      {
        path: 'documents',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Documents',
          description: 'Gérez bientôt vos documents (CV, lettres de motivation, diplômes) au même endroit.'
        }
      },
      {
        path: 'tests-techniques',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Tests techniques',
          description: 'Passez bientôt des tests techniques pour valoriser vos compétences.'
        }
      }
    ]
  },
  {
    path: 'manager',
    canActivate: [
      themeSelectedGuard,
      authGuard,
      roleGuard
    ],
    data: {
      roles: ['MANAGER']
    },
    loadComponent: () =>
      import('./layouts/admin-layout/admin-layout')
        .then(component => component.AdminLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/dashboard')
            .then(component => component.Dashboard)
      },
      {
        path: 'candidatures',
        loadComponent: () =>
          import(
            './pages/candidatures/candidature-list/candidature-list'
          ).then(component => component.CandidatureList)
      },
      {
        path: 'decisions',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Décisions manager',
          description: 'Validez ou refusez les recrutements proposés.'
        }
      },
      {
        path: 'analyse-ia',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Analyse IA',
          description: 'Consultez les scores, risques et recommandations.'
        }
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import(
            './pages/section-placeholder/section-placeholder'
          ).then(component => component.SectionPlaceholder),
        data: {
          title: 'Notifications manager',
          description: 'Suivez les décisions en attente.'
        }
      }
    ]
  },
  {
    path: 'dashboard',
    redirectTo: 'recruteur/dashboard'
  },
  {
    path: 'candidats',
    redirectTo: 'recruteur/candidats'
  },
  {
    path: 'offres',
    redirectTo: 'recruteur/offres'
  },
  {
    path: 'candidatures',
    redirectTo: 'recruteur/candidatures'
  },
  {
    path: '**',
    redirectTo: 'choix-theme'
  }
];



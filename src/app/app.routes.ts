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
    path: 'mot-de-passe-oublie',
    loadComponent: () =>
      import('./pages/auth/mot-de-passe-oublie/mot-de-passe-oublie')
        .then(component => component.MotDePasseOublie)
  },
  {
    path: 'reinitialiser-mot-de-passe',
    loadComponent: () =>
      import('./pages/auth/reinitialiser-mot-de-passe/reinitialiser-mot-de-passe')
        .then(component => component.ReinitialiserMotDePasse)
  },
  {
    path: 'oauth/callback',
    loadComponent: () =>
      import('./pages/auth/oauth-callback/oauth-callback')
        .then(component => component.OauthCallback)
  },
  {
    path: 'legal/:type',
    loadComponent: () =>
      import('./pages/public/legal/legal')
        .then(component => component.Legal)
  },
  {
    path: 'splash',
    loadComponent: () =>
      import('./pages/splash/splash.component')
        .then(component => component.SplashComponent)
  },
  {
    path: 'carrieres/:entrepriseId',
    loadComponent: () =>
      import('./pages/public/carrieres/carrieres')
        .then(component => component.Carrieres)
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
            './pages/admin/admin-recruteurs/admin-recruteurs'
          ).then(component => component.AdminRecruteurs)
      },
      {
        path: 'statistiques',
        loadComponent: () =>
          import(
            './pages/admin/admin-statistiques/admin-statistiques'
          ).then(component => component.AdminStatistiques),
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
        path: 'entreprise',
        loadComponent: () =>
          import(
            './pages/mon-entreprise/mon-entreprise'
          ).then(component => component.MonEntreprise)
      },
      {
        path: 'entretiens',
        loadComponent: () =>
          import(
            './pages/entretiens/entretien-list/entretien-list'
          ).then(component => component.EntretienList)
      },
      {
        path: 'analyse-ia',
        loadComponent: () =>
          import('./pages/analyse-ia/analyse-ia')
            .then(component => component.AnalyseIa)
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./pages/notifications/notifications')
            .then(component => component.Notifications)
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
            './pages/candidat/candidat-mes-candidatures/candidat-mes-candidatures'
          ).then(component => component.CandidatMesCandidatures)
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
          import('./pages/notifications/notifications')
            .then(component => component.Notifications)
      },
      {
        path: 'entreprises',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-entreprises/candidat-entreprises'
          ).then(component => component.CandidatEntreprises)
      },
      {
        path: 'entreprises/:id',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-entreprise-details/candidat-entreprise-details'
          ).then(component => component.CandidatEntrepriseDetails)
      },
      {
        path: 'alertes',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-alertes/candidat-alertes'
          ).then(component => component.CandidatAlertes)
      },
      {
        path: 'statistiques',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-statistiques/candidat-statistiques'
          ).then(component => component.CandidatStatistiques)
      },
      {
        path: 'tableaux-de-bord',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-tableaux-de-bord/candidat-tableaux-de-bord'
          ).then(component => component.CandidatTableauxDeBord)
      },
      {
        path: 'documents',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-documents/candidat-documents'
          ).then(component => component.CandidatDocuments)
      },
      {
        path: 'tests-techniques',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-tests-techniques/candidat-tests-techniques'
          ).then(component => component.CandidatTestsTechniques)
      },
      {
        path: 'signaler-probleme',
        loadComponent: () =>
          import(
            './pages/candidat/candidat-signaler-probleme/candidat-signaler-probleme'
          ).then(component => component.CandidatSignalerProbleme)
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
            './pages/manager/manager-decisions/manager-decisions'
          ).then(component => component.ManagerDecisions)
      },
      {
        path: 'analyse-ia',
        loadComponent: () =>
          import('./pages/analyse-ia/analyse-ia')
            .then(component => component.AnalyseIa)
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./pages/notifications/notifications')
            .then(component => component.Notifications)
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



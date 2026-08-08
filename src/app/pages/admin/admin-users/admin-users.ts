import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  catchError,
  finalize,
  of
} from 'rxjs';

import { UtilisateurService } from '../../../core/services/utilisateur.service';
import {
  RoleUtilisateur,
  Utilisateur
} from '../../../shared/models/utilisateur.model';

interface FiltresAdmin {
  texte: string;
  role: RoleUtilisateur | '';
  etat: 'TOUS' | 'ACTIFS' | 'INACTIFS';
}

interface RoleOption {
  value: RoleUtilisateur;
  label: string;
  description: string;
}

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.css'
})
export class AdminUsers implements OnInit {

  utilisateurs: Utilisateur[] = [];
  utilisateursFiltres: Utilisateur[] = [];
  utilisateursPage: Utilisateur[] = [];

  filtres: FiltresAdmin = {
    texte: '',
    role: '',
    etat: 'TOUS'
  };

  formulaire: Utilisateur = this.creerUtilisateurVide();

  readonly roles: RoleOption[] = [
    {
      value: 'ADMIN',
      label: 'Admin',
      description: 'Contrôle complet de la plateforme'
    },
    {
      value: 'RECRUTEUR',
      label: 'Recruteur',
      description: 'Gère les offres, candidats et entretiens'
    },
    {
      value: 'MANAGER',
      label: 'Manager',
      description: 'Valide les décisions et suit les résultats'
    },
    {
      value: 'CANDIDAT',
      label: 'Candidat',
      description: 'Suit son profil, ses CV et ses candidatures'
    }
  ];

  readonly pageSizes = [5, 8, 12];

  page = 1;
  pageSize = 5;
  totalItems = 0;
  totalPages = 1;
  startIndex = 0;
  endIndex = 0;

  chargement = false;
  modeDemo = false;
  editionId: number | null = null;
  actionEnCoursId: number | null = null;
  message: {
    type: 'success' | 'error' | 'info';
    text: string;
  } | null = null;

  constructor(
    private utilisateurService: UtilisateurService,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.chargerUtilisateurs();
  }

  chargerUtilisateurs(): void {
    this.chargement = true;
    this.message = null;

    this.utilisateurService.getAll()
      .pipe(
        catchError(erreur => {
          console.warn('API utilisateurs indisponible, mode demo', erreur);
          this.modeDemo = true;
          this.message = {
            type: 'info',
            text: 'Mode démo activé : connecte le backend utilisateurs pour enregistrer réellement.'
          };
          return of(this.utilisateursDemo());
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(utilisateurs => {
        this.utilisateurs = utilisateurs.length > 0
          ? utilisateurs
          : this.utilisateursDemo();
        this.modeDemo = utilisateurs.length === 0 || this.modeDemo;
        this.appliquerFiltres(false);
      });
  }

  enregistrerUtilisateur(): void {
    if (!this.formulaireValide) {
      this.message = {
        type: 'error',
        text: 'Complète le prénom, le nom, un email valide et le rôle.'
      };
      return;
    }

    const utilisateur: Utilisateur = {
      ...this.formulaire,
      email: this.formulaire.email.trim().toLocaleLowerCase('fr-FR'),
      actif: this.formulaire.actif ?? true,
      dateCreation: this.formulaire.dateCreation ?? new Date().toISOString()
    };

    if (this.modeDemo) {
      this.enregistrerLocalement(utilisateur);
      return;
    }

    const requete = this.editionId
      ? this.utilisateurService.modifier(this.editionId, utilisateur)
      : this.utilisateurService.ajouter(utilisateur);

    requete.subscribe({
      next: resultat => {
        this.message = {
          type: 'success',
          text: this.editionId
            ? 'Utilisateur mis à jour.'
            : 'Utilisateur ajouté.'
        };
        this.remplacerUtilisateur(resultat);
        this.annulerEdition();
      },
      error: erreur => {
        console.error(erreur);
        this.message = {
          type: 'error',
          text: "Impossible d'enregistrer l'utilisateur."
        };
      }
    });
  }

  modifierUtilisateur(utilisateur: Utilisateur): void {
    this.editionId = utilisateur.id ?? null;
    this.formulaire = {
      ...utilisateur,
      motDePasse: ''
    };
  }

  annulerEdition(): void {
    this.editionId = null;
    this.formulaire = this.creerUtilisateurVide();
  }

  changerRole(
    utilisateur: Utilisateur,
    role: RoleUtilisateur
  ): void {
    if (!utilisateur.id || this.modeDemo) {
      this.remplacerUtilisateur({
        ...utilisateur,
        role
      });
      this.message = {
        type: 'success',
        text: `Rôle changé pour ${utilisateur.prenom}.`
      };
      return;
    }

    this.actionEnCoursId = utilisateur.id;
    this.utilisateurService.changerRole(utilisateur.id, role)
      .pipe(finalize(() => {
        this.actionEnCoursId = null;
        this.changeDetector.detectChanges();
      }))
      .subscribe({
        next: resultat => {
          this.remplacerUtilisateur(resultat);
          this.message = {
            type: 'success',
            text: `Rôle changé pour ${resultat.prenom}.`
          };
        },
        error: erreur => {
          console.error(erreur);
          this.message = {
            type: 'error',
            text: 'Erreur pendant le changement de rôle.'
          };
        }
      });
  }

  basculerEtat(utilisateur: Utilisateur): void {
    const actif = !utilisateur.actif;

    if (!utilisateur.id || this.modeDemo) {
      this.remplacerUtilisateur({
        ...utilisateur,
        actif
      });
      return;
    }

    this.actionEnCoursId = utilisateur.id;
    this.utilisateurService.changerActif(utilisateur.id, actif)
      .pipe(finalize(() => {
        this.actionEnCoursId = null;
        this.changeDetector.detectChanges();
      }))
      .subscribe({
        next: resultat => {
          this.remplacerUtilisateur(resultat);
          this.message = {
            type: 'success',
            text: resultat.actif
              ? 'Compte réactivé.'
              : 'Compte désactivé.'
          };
        },
        error: erreur => {
          console.error(erreur);
          this.message = {
            type: 'error',
            text: "Impossible de changer l'état du compte."
          };
        }
      });
  }

  appliquerFiltres(resetPage = true): void {
    if (resetPage) {
      this.page = 1;
    }

    const texte = this.normaliser(this.filtres.texte);

    this.utilisateursFiltres = this.utilisateurs.filter(utilisateur => {
      const matchesTexte =
        !texte ||
        this.normaliser(
          `${utilisateur.prenom} ${utilisateur.nom} ${utilisateur.email}`
        ).includes(texte);

      const matchesRole =
        !this.filtres.role ||
        utilisateur.role === this.filtres.role;

      const matchesEtat =
        this.filtres.etat === 'TOUS' ||
        (this.filtres.etat === 'ACTIFS' && utilisateur.actif) ||
        (this.filtres.etat === 'INACTIFS' && !utilisateur.actif);

      return matchesTexte && matchesRole && matchesEtat;
    });

    this.mettreAJourPagination();
  }

  reinitialiserFiltres(): void {
    this.filtres = {
      texte: '',
      role: '',
      etat: 'TOUS'
    };
    this.appliquerFiltres();
  }

  changerPage(page: number): void {
    this.page = page;
    this.mettreAJourPagination();
  }

  changerPageSize(): void {
    this.page = 1;
    this.mettreAJourPagination();
  }

  get formulaireValide(): boolean {
    return Boolean(
      this.formulaire.prenom.trim() &&
      this.formulaire.nom.trim() &&
      this.formulaire.email.includes('@') &&
      this.formulaire.role
    );
  }

  get totalAdmins(): number {
    return this.compterRole('ADMIN');
  }

  get totalRecruteurs(): number {
    return this.compterRole('RECRUTEUR');
  }

  get totalManagers(): number {
    return this.compterRole('MANAGER');
  }

  get totalCandidats(): number {
    return this.compterRole('CANDIDAT');
  }

  get comptesActifs(): number {
    return this.utilisateurs.filter(utilisateur => utilisateur.actif).length;
  }

  get santeAcces(): number {
    if (this.utilisateurs.length === 0) {
      return 0;
    }

    return Math.round((this.comptesActifs / this.utilisateurs.length) * 100);
  }

  get pages(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.page - 2);
    const end = Math.min(this.totalPages, start + 4);

    for (let page = start; page <= end; page += 1) {
      pages.push(page);
    }

    return pages;
  }

  roleLabel(role: RoleUtilisateur): string {
    return this.roles.find(option => option.value === role)?.label ?? role;
  }

  roleDescription(role: RoleUtilisateur): string {
    return this.roles.find(option => option.value === role)?.description ?? '';
  }

  initiales(utilisateur: Utilisateur): string {
    return `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`
      .toLocaleUpperCase('fr-FR') || 'UT';
  }

  formaterDate(date?: string | null): string {
    if (!date) {
      return 'Non renseignée';
    }

    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(new Date(date));
  }

  readonly trackByUtilisateur = (
    index: number,
    utilisateur: Utilisateur
  ): number | string => utilisateur.id ?? utilisateur.email ?? index;

  private enregistrerLocalement(utilisateur: Utilisateur): void {
    const utilisateurLocal: Utilisateur = {
      ...utilisateur,
      id: this.editionId ?? Date.now()
    };

    this.remplacerUtilisateur(utilisateurLocal);
    this.message = {
      type: 'success',
      text: this.editionId
        ? 'Utilisateur mis à jour en mode démo.'
        : 'Utilisateur ajouté en mode démo.'
    };
    this.annulerEdition();
  }

  private remplacerUtilisateur(utilisateur: Utilisateur): void {
    const existe = this.utilisateurs.some(item => item.id === utilisateur.id);

    this.utilisateurs = existe
      ? this.utilisateurs.map(item =>
          item.id === utilisateur.id ? utilisateur : item
        )
      : [utilisateur, ...this.utilisateurs];
    this.appliquerFiltres(false);
  }

  private mettreAJourPagination(): void {
    const totalItems = this.utilisateursFiltres.length;
    const totalPages = Math.max(
      1,
      Math.ceil(totalItems / this.pageSize)
    );
    const safePage = Math.min(
      Math.max(this.page, 1),
      totalPages
    );
    const startIndex = totalItems === 0
      ? 0
      : (safePage - 1) * this.pageSize + 1;
    const endIndex = Math.min(safePage * this.pageSize, totalItems);

    this.page = safePage;
    this.totalItems = totalItems;
    this.totalPages = totalPages;
    this.startIndex = startIndex;
    this.endIndex = endIndex;
    this.utilisateursPage = this.utilisateursFiltres.slice(
      startIndex - 1,
      endIndex
    );
  }

  private compterRole(role: RoleUtilisateur): number {
    return this.utilisateurs.filter(
      utilisateur => utilisateur.role === role
    ).length;
  }

  private creerUtilisateurVide(): Utilisateur {
    return {
      nom: '',
      prenom: '',
      email: '',
      motDePasse: '',
      role: 'RECRUTEUR',
      actif: true,
      dateCreation: null
    };
  }

  private utilisateursDemo(): Utilisateur[] {
    return [
      {
        id: 1,
        prenom: 'Admin',
        nom: 'Plateforme',
        email: 'admin@recrutement-ai.com',
        role: 'ADMIN',
        actif: true,
        dateCreation: '2026-07-01T08:30:00',
        derniereActivite: '2026-07-14T09:15:00'
      },
      {
        id: 2,
        prenom: 'Sami',
        nom: 'Manager',
        email: 'manager@recrutement-ai.com',
        role: 'MANAGER',
        actif: true,
        dateCreation: '2026-07-08T14:45:00',
        derniereActivite: '2026-07-12T10:10:00'
      },
      {
        id: 3,
        prenom: 'Rahma',
        nom: 'Recruteur',
        email: 'recruteur@recrutement-ai.com',
        role: 'RECRUTEUR',
        actif: true,
        dateCreation: '2026-07-10T09:00:00',
        derniereActivite: '2026-07-13T17:05:00'
      },
      {
        id: 4,
        prenom: 'Malek',
        nom: 'Candidat',
        email: 'candidat@recrutement-ai.com',
        role: 'CANDIDAT',
        actif: true,
        dateCreation: '2026-07-12T16:15:00',
        derniereActivite: '2026-07-14T08:30:00'
      }
    ];
  }

  private normaliser(value: string): string {
    return value
      .trim()
      .toLocaleLowerCase('fr-FR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }
}

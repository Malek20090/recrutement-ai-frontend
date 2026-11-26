import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { CleApi, CleApiService } from '../../core/services/cle-api.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  FORMATS_DATE_DISPONIBLES,
  FUSEAUX_DISPONIBLES,
  FormatDatePreferee,
  LANGUES_DISPONIBLES,
  LanguePreferee,
  OuvertureDetails,
  PAGES_PAR_DEFAUT_DISPONIBLES,
  PageParDefaut,
  PreferencesService,
  TAILLES_PAGE_DISPONIBLES
} from '../../core/services/preferences.service';
import {
  CompteSecurite,
  EvenementConnexion,
  SecuriteService
} from '../../core/services/securite.service';
import { ThemeService } from '../../core/services/theme.service';
import { Densite, UiPreferencesService } from '../../core/services/ui-preferences.service';
import { NotificationPreferences } from '../../shared/models/notification.model';
import {
  AppTheme,
  ThemeId
} from '../../shared/models/theme.model';

type OngletParametres = 'apparence' | 'notifications' | 'preferences' | 'securite' | 'integrations';

interface OngletDef {
  id: OngletParametres;
  label: string;
  disponible: boolean;
}

/**
 * Une catégorie par NotificationType réellement pris en charge côté backend
 * (voir NotificationPreferences) — aucune catégorie inventée (la maquette de
 * référence montrait "Recruteurs", qui n'existe pas dans le modèle : les 7
 * catégories réelles sont affichées à la place, dans le même style de carte).
 */
interface CategoriePreference {
  cle: keyof NotificationPreferences;
  label: string;
  description: string;
  icone: 'candidat' | 'offre' | 'candidature' | 'entretien' | 'ia' | 'systeme' | 'alerte';
  couleur: 'primary' | 'warning' | 'info' | 'success';
}

interface Toast {
  id: number;
  texte: string;
}

const DENSITES: Array<{ id: Densite; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'normal', label: 'Normal' },
  { id: 'confortable', label: 'Confortable' }
];

@Component({
  selector: 'app-parametres',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './parametres.html',
  styleUrl: './parametres.css'
})
export class Parametres implements OnInit {
  private readonly themeService = inject(ThemeService);
  private readonly notificationService = inject(NotificationService);
  private readonly uiPreferencesService = inject(UiPreferencesService);
  private readonly preferencesService = inject(PreferencesService);
  private readonly securiteService = inject(SecuriteService);
  private readonly cleApiService = inject(CleApiService);

  readonly themes = this.themeService.getThemes();
  readonly currentTheme = this.themeService.currentTheme;

  readonly densite = this.uiPreferencesService.densite;
  readonly animationsActivees = this.uiPreferencesService.animationsActivees;
  readonly densites = DENSITES;

  readonly onglets: OngletDef[] = [
    { id: 'apparence', label: 'Apparence', disponible: true },
    { id: 'notifications', label: 'Notifications', disponible: true },
    { id: 'preferences', label: 'Préférences', disponible: true },
    { id: 'securite', label: 'Sécurité', disponible: true },
    { id: 'integrations', label: 'Intégrations', disponible: true }
  ];
  ongletActif: OngletParametres = 'apparence';

  // ---------- Onglet Préférences ----------

  readonly langues = LANGUES_DISPONIBLES;
  readonly taillesPage = TAILLES_PAGE_DISPONIBLES;
  readonly formatsDate = FORMATS_DATE_DISPONIBLES;
  readonly fuseaux = FUSEAUX_DISPONIBLES;
  readonly pagesParDefaut = PAGES_PAR_DEFAUT_DISPONIBLES;

  readonly langue = this.preferencesService.langue;
  readonly taillePage = this.preferencesService.taillePage;
  readonly formatDate = this.preferencesService.formatDate;
  readonly ouvertureDetails = this.preferencesService.ouvertureDetails;
  readonly fuseauHoraire = this.preferencesService.fuseauHoraire;
  readonly pageParDefaut = this.preferencesService.pageParDefaut;
  readonly infobulles = this.preferencesService.infobulles;
  readonly confirmerActionsSensibles = this.preferencesService.confirmerActionsSensibles;

  get exempleFormatDate(): string {
    return this.preferencesService.exempleFormatDate();
  }

  readonly categoriesNotification: CategoriePreference[] = [
    { cle: 'candidat', label: 'Candidats', description: 'Nouvelles candidatures, mises à jour de profils…', icone: 'candidat', couleur: 'primary' },
    { cle: 'offre', label: "Offres d'emploi", description: "Création, expiration, nouvelles candidatures…", icone: 'offre', couleur: 'warning' },
    { cle: 'candidature', label: 'Candidatures', description: 'Nouvelle candidature reçue, changement de statut.', icone: 'candidature', couleur: 'info' },
    { cle: 'entretien', label: 'Entretiens', description: 'Planification, rappels et modifications…', icone: 'entretien', couleur: 'success' },
    { cle: 'ia', label: 'Analyse IA', description: 'Profil avec un score de compatibilité élevé.', icone: 'ia', couleur: 'primary' },
    { cle: 'systeme', label: 'Système', description: "Informations générales sur l'application.", icone: 'systeme', couleur: 'info' },
    { cle: 'alerte', label: 'Alertes', description: 'Alertes nécessitant une attention particulière.', icone: 'alerte', couleur: 'warning' }
  ];

  preferences: NotificationPreferences | null = null;
  chargementPreferences = true;
  erreurPreferences = false;

  afficherModalRestauration = false;

  // ---------- Onglet Sécurité ----------

  compteSecurite: CompteSecurite | null = null;
  chargementCompteSecurite = false;
  erreurCompteSecurite = false;
  private compteSecuriteCharge = false;

  activiteConnexion: EvenementConnexion[] = [];
  chargementActivite = false;
  erreurActivite = false;
  private activiteChargee = false;

  afficherModalMotDePasse = false;
  motDePasseActuel = '';
  nouveauMotDePasse = '';
  confirmationNouveauMotDePasse = '';
  envoiMotDePasseEnCours = false;
  erreurMotDePasse: string | null = null;

  // ---------- Onglet Intégrations ----------

  clesApi: CleApi[] = [];
  chargementClesApi = false;
  erreurClesApi = false;
  private clesApiChargees = false;

  afficherModalCreationCle = false;
  nomNouvelleCle = '';
  envoiCleEnCours = false;
  erreurCreationCle: string | null = null;

  cleNouvellementCreee: string | null = null;

  cleARevoquer: CleApi | null = null;
  envoiRevocationEnCours = false;

  toasts: Toast[] = [];
  private toastSeq = 0;

  ngOnInit(): void {
    this.chargerPreferences();
  }

  changerOnglet(id: OngletParametres): void {
    this.ongletActif = id;

    if (id === 'securite') {
      if (!this.compteSecuriteCharge) {
        this.chargerCompteSecurite();
      }
      if (!this.activiteChargee) {
        this.chargerActivite();
      }
    }

    if (id === 'integrations' && !this.clesApiChargees) {
      this.chargerClesApi();
    }
  }

  private chargerPreferences(): void {
    this.chargementPreferences = true;
    this.erreurPreferences = false;

    this.notificationService.getPreferences().subscribe({
      next: preferences => {
        this.preferences = preferences;
        this.chargementPreferences = false;
      },
      error: () => {
        this.erreurPreferences = true;
        this.chargementPreferences = false;
      }
    });
  }

  reessayerPreferences(): void {
    this.chargerPreferences();
  }

  /**
   * Sauvegarde immédiate au clic (aucun bouton "Enregistrer" séparé — voir
   * le badge "Enregistrement automatique" dans le template). En cas
   * d'échec réseau, on revient à l'état précédent plutôt que de laisser
   * l'interface mentir sur ce qui est réellement enregistré côté serveur.
   */
  togglePreference(categorie: CategoriePreference): void {
    if (!this.preferences) {
      return;
    }

    const precedent = this.preferences;
    const misAJour: NotificationPreferences = {
      ...precedent,
      [categorie.cle]: !precedent[categorie.cle]
    };
    this.preferences = misAJour;

    this.notificationService.updatePreferences(misAJour).subscribe({
      next: reponse => {
        this.preferences = reponse;
        this.afficherToast('Notifications mises à jour.');
      },
      error: () => {
        this.preferences = precedent;
        this.afficherToast("Impossible d'enregistrer cette préférence pour le moment.");
      }
    });
  }

  choisirTheme(themeId: ThemeId): void {
    if (themeId === this.currentTheme().id) {
      return;
    }
    this.themeService.setTheme(themeId);
    this.afficherToast('Thème appliqué.');
  }

  get modeSombreActif(): boolean {
    return this.currentTheme().id === 'sombre-violet';
  }

  definirModeAffichage(sombre: boolean): void {
    if (sombre === this.modeSombreActif) {
      return;
    }
    this.themeService.setTheme(sombre ? 'sombre-violet' : 'indigo-violet');
    this.afficherToast('Thème appliqué.');
  }

  definirDensite(densite: Densite): void {
    if (densite === this.densite()) {
      return;
    }
    this.uiPreferencesService.definirDensite(densite);
    this.afficherToast("Préférences d'affichage mises à jour.");
  }

  basculerAnimations(activees: boolean): void {
    if (activees === this.animationsActivees()) {
      return;
    }
    this.uiPreferencesService.definirAnimations(activees);
    this.afficherToast("Préférences d'affichage mises à jour.");
  }

  // ---------- Onglet Préférences ----------

  /**
   * Préparatoire uniquement : aucune traduction réelle n'existe encore
   * dans l'application (pas de librairie i18n) — voir le commentaire de
   * PreferencesService. On ne prétend donc jamais que l'interface change
   * de langue.
   */
  definirLangue(langue: LanguePreferee): void {
    if (langue === this.langue()) {
      return;
    }
    this.preferencesService.definirLangue(langue);
    this.afficherToast('Préférence de langue enregistrée.');
  }

  definirTaillePage(taillePage: number): void {
    if (taillePage === this.taillePage()) {
      return;
    }
    this.preferencesService.definirTaillePage(taillePage);
    this.afficherToast('Préférences enregistrées.');
  }

  definirFormatDate(formatDate: FormatDatePreferee): void {
    if (formatDate === this.formatDate()) {
      return;
    }
    this.preferencesService.definirFormatDate(formatDate);
    this.afficherToast('Préférences enregistrées.');
  }

  definirOuvertureDetails(mode: OuvertureDetails): void {
    if (mode === this.ouvertureDetails()) {
      return;
    }
    this.preferencesService.definirOuvertureDetails(mode);
    this.afficherToast('Préférences enregistrées.');
  }

  definirFuseauHoraire(fuseauHoraire: string): void {
    if (fuseauHoraire === this.fuseauHoraire()) {
      return;
    }
    this.preferencesService.definirFuseauHoraire(fuseauHoraire);
    this.afficherToast('Préférences enregistrées.');
  }

  definirPageParDefaut(pageParDefaut: PageParDefaut): void {
    if (pageParDefaut === this.pageParDefaut()) {
      return;
    }
    this.preferencesService.definirPageParDefaut(pageParDefaut);
    this.afficherToast('Préférences enregistrées.');
  }

  definirInfobulles(actif: boolean): void {
    if (actif === this.infobulles()) {
      return;
    }
    this.preferencesService.definirInfobulles(actif);
    this.afficherToast('Préférences enregistrées.');
  }

  definirConfirmerActionsSensibles(actif: boolean): void {
    if (actif === this.confirmerActionsSensibles()) {
      return;
    }
    this.preferencesService.definirConfirmerActionsSensibles(actif);
    this.afficherToast('Préférences enregistrées.');
  }

  ouvrirModalRestauration(): void {
    // Préférences > Confirmer les actions sensibles : si désactivé, on
    // restaure directement sans demander confirmation (voir confirmerRestauration()).
    if (!this.preferencesService.confirmerActionsSensibles()) {
      this.confirmerRestauration();
      return;
    }
    this.afficherModalRestauration = true;
  }

  fermerModalRestauration(): void {
    this.afficherModalRestauration = false;
  }

  confirmerRestauration(): void {
    this.themeService.resetTheme();
    this.uiPreferencesService.reinitialiser();
    this.afficherModalRestauration = false;
    this.afficherToast('Paramètres restaurés.');
  }

  // ---------- Onglet Sécurité ----------

  formaterDateSecurite(valeur: string | null): string {
    return this.preferencesService.formaterDate(valeur, { avecHeure: true });
  }

  private chargerCompteSecurite(): void {
    this.chargementCompteSecurite = true;
    this.erreurCompteSecurite = false;

    this.securiteService.getCompteSecurite().subscribe({
      next: compte => {
        this.compteSecurite = compte;
        this.compteSecuriteCharge = true;
        this.chargementCompteSecurite = false;
      },
      error: () => {
        this.erreurCompteSecurite = true;
        this.chargementCompteSecurite = false;
      }
    });
  }

  reessayerCompteSecurite(): void {
    this.chargerCompteSecurite();
  }

  private chargerActivite(): void {
    this.chargementActivite = true;
    this.erreurActivite = false;

    this.securiteService.getActivite().subscribe({
      next: evenements => {
        this.activiteConnexion = evenements;
        this.activiteChargee = true;
        this.chargementActivite = false;
      },
      error: () => {
        this.erreurActivite = true;
        this.chargementActivite = false;
      }
    });
  }

  reessayerActivite(): void {
    this.chargerActivite();
  }

  ouvrirModalMotDePasse(): void {
    this.motDePasseActuel = '';
    this.nouveauMotDePasse = '';
    this.confirmationNouveauMotDePasse = '';
    this.erreurMotDePasse = null;
    this.afficherModalMotDePasse = true;
  }

  fermerModalMotDePasse(): void {
    if (this.envoiMotDePasseEnCours) {
      return;
    }
    this.afficherModalMotDePasse = false;
  }

  get motDePasseFormulaireValide(): boolean {
    return (
      this.motDePasseActuel.trim().length > 0 &&
      this.nouveauMotDePasse.length >= 8 &&
      this.nouveauMotDePasse === this.confirmationNouveauMotDePasse
    );
  }

  confirmerChangementMotDePasse(): void {
    if (this.nouveauMotDePasse !== this.confirmationNouveauMotDePasse) {
      this.erreurMotDePasse = 'Les deux mots de passe ne correspondent pas.';
      return;
    }
    if (this.nouveauMotDePasse.length < 8) {
      this.erreurMotDePasse = 'Le nouveau mot de passe doit contenir au moins 8 caractères.';
      return;
    }

    this.envoiMotDePasseEnCours = true;
    this.erreurMotDePasse = null;

    this.securiteService
      .changerMotDePasse({
        motDePasseActuel: this.motDePasseActuel,
        nouveauMotDePasse: this.nouveauMotDePasse
      })
      .subscribe({
        next: () => {
          this.envoiMotDePasseEnCours = false;
          this.afficherModalMotDePasse = false;
          this.afficherToast('Mot de passe modifié.');
          this.chargerCompteSecurite();
        },
        error: erreur => {
          this.envoiMotDePasseEnCours = false;
          this.erreurMotDePasse =
            erreur?.error?.message || "Impossible de modifier le mot de passe pour le moment.";
        }
      });
  }

  identifierEvenementConnexion(_index: number, evenement: EvenementConnexion): string {
    return `${evenement.date}-${evenement.succes}`;
  }

  // ---------- Onglet Intégrations ----------

  formaterDateCleApi(valeur: string | null): string {
    return this.preferencesService.formaterDate(valeur, { avecHeure: true });
  }

  private chargerClesApi(): void {
    this.chargementClesApi = true;
    this.erreurClesApi = false;

    this.cleApiService.lister().subscribe({
      next: cles => {
        this.clesApi = cles;
        this.clesApiChargees = true;
        this.chargementClesApi = false;
      },
      error: () => {
        this.erreurClesApi = true;
        this.chargementClesApi = false;
      }
    });
  }

  reessayerClesApi(): void {
    this.chargerClesApi();
  }

  ouvrirModalCreationCle(): void {
    this.nomNouvelleCle = '';
    this.erreurCreationCle = null;
    this.afficherModalCreationCle = true;
  }

  fermerModalCreationCle(): void {
    if (this.envoiCleEnCours) {
      return;
    }
    this.afficherModalCreationCle = false;
  }

  confirmerCreationCle(): void {
    if (!this.nomNouvelleCle.trim()) {
      this.erreurCreationCle = 'Le nom de la clé est requis.';
      return;
    }

    this.envoiCleEnCours = true;
    this.erreurCreationCle = null;

    this.cleApiService.creer(this.nomNouvelleCle.trim()).subscribe({
      next: creee => {
        this.envoiCleEnCours = false;
        this.afficherModalCreationCle = false;
        this.cleNouvellementCreee = creee.cleEnClair;
        this.clesApi = [creee.cle, ...this.clesApi];
      },
      error: erreur => {
        this.envoiCleEnCours = false;
        this.erreurCreationCle =
          erreur?.error?.message || 'Impossible de créer la clé pour le moment.';
      }
    });
  }

  fermerModalCleCreee(): void {
    this.cleNouvellementCreee = null;
  }

  demanderRevocationCle(cle: CleApi): void {
    if (!this.preferencesService.confirmerActionsSensibles()) {
      this.executerRevocationCle(cle);
      return;
    }
    this.cleARevoquer = cle;
  }

  fermerModalRevocationCle(): void {
    if (this.envoiRevocationEnCours) {
      return;
    }
    this.cleARevoquer = null;
  }

  confirmerRevocationCle(): void {
    if (!this.cleARevoquer) {
      return;
    }
    this.executerRevocationCle(this.cleARevoquer);
  }

  private executerRevocationCle(cle: CleApi): void {
    this.envoiRevocationEnCours = true;

    this.cleApiService.revoquer(cle.id).subscribe({
      next: () => {
        this.envoiRevocationEnCours = false;
        this.cleARevoquer = null;
        this.clesApi = this.clesApi.map(c => (c.id === cle.id ? { ...c, actif: false } : c));
        this.afficherToast('Clé API révoquée.');
      },
      error: () => {
        this.envoiRevocationEnCours = false;
        this.cleARevoquer = null;
        this.afficherToast("Impossible de révoquer cette clé pour le moment.");
      }
    });
  }

  identifierCleApi(_index: number, cle: CleApi): number {
    return cle.id;
  }

  themeActuel(theme: AppTheme): boolean {
    return this.currentTheme().id === theme.id;
  }

  stylesTheme(theme: AppTheme): Record<string, string> {
    return {
      '--option-primary': theme.colors.primary,
      '--option-secondary': theme.colors.secondary,
      '--option-sidebar': theme.colors.sidebarBg,
      '--option-page': theme.colors.pageBg,
      '--option-card': theme.colors.cardBg
    };
  }

  identifierTheme(_index: number, theme: AppTheme): ThemeId {
    return theme.id;
  }

  identifierCategorie(_index: number, categorie: CategoriePreference): string {
    return categorie.cle;
  }

  private afficherToast(texte: string): void {
    const id = ++this.toastSeq;
    this.toasts = [...this.toasts, { id, texte }];
    setTimeout(() => {
      this.toasts = this.toasts.filter(toast => toast.id !== id);
    }, 3200);
  }
}

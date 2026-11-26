import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { UtilisateurService } from '../../../core/services/utilisateur.service';
import { EntrepriseService } from '../../../core/services/entreprise.service';
import { AdminInsightsService } from '../../../core/services/admin-insights.service';
import { AuthService } from '../../../core/services/auth.service';
import { PreferencesService } from '../../../core/services/preferences.service';
import { Utilisateur } from '../../../shared/models/utilisateur.model';
import { Entreprise, PageResult } from '../../../shared/models/entreprise.model';
import {
  ActivityTrendPoint,
  PeriodeActivite,
  PeriodeClassement,
  RecruiterRankingEntry,
  SecurityAnomaly,
  SmartAlert
} from '../../../shared/models/admin-insights.model';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { ConfirmationModal } from '../../../shared/components/confirmation-modal/confirmation-modal';

type StatutRecruteur = 'ACTIF' | 'SUSPENDU';
type FiltreStatut = 'TOUS' | StatutRecruteur;
type FiltreEntreprise = number | 'NON_AFFECTEE' | '';
type TriRecruteurs = 'date-desc' | 'date-asc' | 'nom-asc';
type ContexteConfirmation = 'suspendre' | 'supprimer' | null;
type DrawerType = 'alerte' | 'anomalie';

interface EvolutionKpi {
  pct: number | null;
  direction: 'up' | 'down' | 'flat';
  points: string;
}

interface SegmentRepartition {
  cle: StatutRecruteur;
  label: string;
  count: number;
  pct: number;
  dashArray: string;
  dashOffset: number;
}

interface EntrepriseOption {
  id: number;
  nom: string;
}

interface FormulaireRecruteur {
  id?: number;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  motDePasse: string;
  entrepriseId: number | null;
}

interface SerieActivite {
  cle: 'connexions' | 'candidaturesRecues' | 'entretiens' | 'decisions';
  label: string;
  classe: string;
  chemin: string;
}

const NOMS_MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const AVATAR_CLASSES = ['avatar-c1', 'avatar-c2', 'avatar-c3', 'avatar-c4', 'avatar-c5'];
const PAGE_SIZE = 8;

const CHART_LARGEUR = 720;
const CHART_HAUTEUR = 220;
const CHART_MARGE = 12;

const DEFINITIONS_SERIES_ACTIVITE: Array<{ cle: SerieActivite['cle']; label: string; classe: string }> = [
  { cle: 'connexions', label: 'Connexions', classe: 'serie-connexions' },
  { cle: 'candidaturesRecues', label: 'Candidatures reçues', classe: 'serie-candidatures' },
  { cle: 'entretiens', label: 'Entretiens', classe: 'serie-entretiens' },
  { cle: 'decisions', label: 'Décisions', classe: 'serie-decisions' }
];

/**
 * Page admin "Gestion des recruteurs" (/admin/recruteurs).
 *
 * Toutes les données (KPI, tableau, donut, insight) proviennent de
 * GET /api/utilisateurs (filtré sur role === 'RECRUTEUR') et de
 * GET /api/entreprises (pour résoudre les noms d'entreprise). Aucune donnée
 * n'est fabriquée :
 *  - il n'existe que 2 statuts réels (actif / suspendu) côté backend, pas de
 *    "en attente" ;
 *  - le rôle affiché est toujours "Recruteur" (aucun champ de séniorité
 *    n'existe sur Utilisateur/Role) ;
 *  - aucune action "Réinitialiser le mot de passe" n'est proposée (aucun
 *    endpoint de ce type n'existe côté backend) ;
 *  - l'assignation d'entreprise n'est modifiable qu'à la création : le
 *    backend (UtilisateurService.modifierUtilisateur) ne met pas à jour
 *    entrepriseId lors d'une modification, donc ce champ est affiché en
 *    lecture seule en édition plutôt que de proposer un changement qui ne
 *    serait pas réellement persisté.
 */
@Component({
  selector: 'app-admin-recruteurs',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    EmptyState,
    ConfirmationModal
  ],
  templateUrl: './admin-recruteurs.html',
  styleUrl: './admin-recruteurs.css'
})
export class AdminRecruteurs implements OnInit {

  chargement = true;
  erreur = false;

  private recruteurs: Utilisateur[] = [];
  private entreprisesParId = new Map<number, string>();

  get aucunRecruteurCharge(): boolean {
    return this.recruteurs.length === 0;
  }

  recruteursFiltres: Utilisateur[] = [];
  recruteursPage: Utilisateur[] = [];

  entreprisesDisponibles: EntrepriseOption[] = [];

  filtres = {
    texte: '',
    statut: 'TOUS' as FiltreStatut,
    entrepriseId: '' as FiltreEntreprise
  };

  tri: TriRecruteurs = 'date-desc';

  /** Taille de page par défaut (Admin > Paramètres > Préférences), sinon PAGE_SIZE. */
  readonly pageSize: number;
  page = 1;
  totalPages = 1;

  menuOuvertId: number | null = null;
  message: { type: 'success' | 'error'; text: string } | null = null;
  actionEnCoursId: number | null = null;

  private rechercheTimeout: ReturnType<typeof setTimeout> | null = null;

  // ---- Modal formulaire (ajout / édition) ----
  modalOuvert = false;
  modeEdition = false;
  enregistrementEnCours = false;
  formulaire: FormulaireRecruteur = this.creerFormulaireVide();
  erreurFormulaire = '';

  // ---- Modal de confirmation (suspendre / supprimer) ----
  confirmationOuverte = false;
  confirmationContexte: ContexteConfirmation = null;
  private cibleConfirmation: Utilisateur | null = null;

  // ---- Colonne latérale : Répartition, Alertes, Classement, Sécurité, Insight IA (toujours visibles) ----
  alertes: SmartAlert[] = [];
  alertesChargement = true;
  alertesErreur = false;

  classement: RecruiterRankingEntry[] = [];
  classementChargement = true;
  classementErreur = false;
  periodeClassement: PeriodeClassement = '30d';

  anomalies: SecurityAnomaly[] = [];
  anomaliesChargement = true;
  anomaliesErreur = false;

  /** Horodatage réel (client) du dernier chargement réussi — affiché dans l'état "tout est normal". */
  derniereVerificationAlertes: Date | null = null;
  derniereVerificationAnomalies: Date | null = null;

  // ---- Graphique "Activité des recruteurs" (carte pleine largeur) ----
  periodeGraphique: PeriodeActivite = '6mois';
  activityTrend: ActivityTrendPoint[] = [];
  activityTrendChargement = true;
  activityTrendErreur = false;
  cheminsActivite: SerieActivite[] = [];
  readonly chartLargeur = CHART_LARGEUR;
  readonly chartHauteur = CHART_HAUTEUR;

  // ---- Drawer "Examiner" (alerte ou anomalie) ----
  drawerOuvert = false;
  drawerType: DrawerType | null = null;
  drawerAlerte: SmartAlert | null = null;
  drawerAnomalie: SecurityAnomaly | null = null;

  constructor(
    private readonly utilisateurService: UtilisateurService,
    private readonly entrepriseService: EntrepriseService,
    private readonly adminInsightsService: AdminInsightsService,
    private readonly authService: AuthService,
    private readonly preferencesService: PreferencesService,
    private readonly cdr: ChangeDetectorRef
  ) {
    this.pageSize = this.preferencesService.tailleAdaptee([PAGE_SIZE, 10, 20, 50]);
  }

  ngOnInit(): void {
    this.chargerDonnees();
    this.chargerAlertes();
    this.chargerClassement();
    this.chargerAnomalies();
    this.chargerActivityTrend();
  }

  /** Prénom réel de l'administrateur connecté, pour le message d'accueil du header. */
  get prenomAdmin(): string {
    return this.authService.utilisateur()?.prenom?.trim() || '';
  }

  chargerDonnees(): void {
    this.chargement = true;
    this.erreur = false;

    forkJoin({
      utilisateurs: this.utilisateurService.getAll().pipe(
        catchError(() => {
          this.erreur = true;
          return of<Utilisateur[]>([]);
        })
      ),
      entreprises: this.entrepriseService.rechercher({ page: 0, size: 500 }).pipe(
        catchError(() => of<PageResult<Entreprise>>({ content: [], page: 0, size: 0, totalElements: 0, totalPages: 0 }))
      )
    }).subscribe(({ utilisateurs, entreprises }) => {
      this.recruteurs = utilisateurs.filter(utilisateur => utilisateur.role === 'RECRUTEUR');

      this.entreprisesParId = new Map(
        entreprises.content.map(entreprise => [entreprise.id, entreprise.nom])
      );

      this.calculerEntreprisesDisponibles();
      this.calculerDonut();
      this.appliquerFiltres();

      this.chargement = false;
      this.cdr.detectChanges();
    });
  }

  // =========================== KPI ===========================

  get totalRecruteurs(): number {
    return this.recruteurs.length;
  }

  get recruteursActifsCount(): number {
    return this.recruteurs.filter(recruteur => recruteur.actif).length;
  }

  get comptesSuspendusCount(): number {
    return this.recruteurs.filter(recruteur => !recruteur.actif).length;
  }

  /**
   * KPI "À surveiller" : regroupe, sans double-compte, les recruteurs
   * suspendus, ceux visés par au moins une alerte intelligente et ceux visés
   * par au moins une anomalie de sécurité. Aucune donnée inventée : c'est une
   * simple union d'identifiants déjà chargés (recruteurs, alertes, anomalies).
   */
  get recruteursASurveillerCount(): number {
    const ids = new Set<number>();

    this.recruteurs.forEach(recruteur => {
      if (!recruteur.actif && recruteur.id != null) {
        ids.add(recruteur.id);
      }
    });

    this.alertes.forEach(alerte => {
      if (alerte.recruteurId != null) {
        ids.add(alerte.recruteurId);
      }
    });

    this.anomalies.forEach(anomalie => {
      if (anomalie.utilisateurId != null && this.trouverRecruteur(anomalie.utilisateurId)) {
        ids.add(anomalie.utilisateurId);
      }
    });

    return ids.size;
  }

  get nouveauxCeMois(): number {
    const mois = this.moisRecents(6);
    const compteurs = this.repartirParMois(this.recruteurs.map(r => r.dateCreation), mois);
    return compteurs[compteurs.length - 1] ?? 0;
  }

  get sparklineNouveaux(): string {
    const mois = this.moisRecents(6);
    const compteurs = this.repartirParMois(this.recruteurs.map(r => r.dateCreation), mois);
    return this.mineSparkline(compteurs);
  }

  /**
   * Taux réel de comptes actifs parmi les recruteurs (0 si aucun recruteur :
   * évite un "0%" trompeur, le bloc correspondant est masqué dans ce cas).
   */
  get tauxActivite(): number | null {
    if (this.recruteurs.length === 0) {
      return null;
    }
    return Math.round((this.recruteursActifsCount / this.recruteurs.length) * 100);
  }

  get recruteursSansEntreprise(): number {
    return this.recruteurs.filter(recruteur => recruteur.entrepriseId == null).length;
  }

  get evolutionTotalRecruteurs(): EvolutionKpi {
    return this.calculerEvolution(this.recruteurs.map(r => r.dateCreation));
  }

  // ======================= Répartition (donut) =======================

  donutSegments: SegmentRepartition[] = [];
  donutTotal = 0;

  /**
   * Calculée une seule fois à chaque changement de données (comme
   * genererDonut() dans dashboard.ts) plutôt qu'exposée en getter : un
   * getter réévalué à chaque cycle de détection de changement recréerait un
   * nouveau tableau à chaque fois, ce qui casserait l'identité utilisée par
   * *ngFor pour le donut et la légende.
   */
  private calculerDonut(): void {
    const total = this.recruteurs.length;
    this.donutTotal = total;

    const circonference = 2 * Math.PI * 60;
    const definitions: Array<{ cle: StatutRecruteur; label: string; count: number }> = [
      { cle: 'ACTIF', label: 'Actifs', count: this.recruteursActifsCount },
      { cle: 'SUSPENDU', label: 'Suspendus', count: this.comptesSuspendusCount }
    ];

    let accumulateur = 0;

    this.donutSegments = definitions.map(definition => {
      const pct = total > 0 ? (definition.count / total) * 100 : 0;
      const longueur = (pct / 100) * circonference;
      const segment: SegmentRepartition = {
        cle: definition.cle,
        label: definition.label,
        count: definition.count,
        pct: Math.round(pct),
        dashArray: `${longueur.toFixed(2)} ${(circonference - longueur).toFixed(2)}`,
        dashOffset: -accumulateur
      };
      accumulateur += longueur;
      return segment;
    });
  }

  // =========================== Filtres ===========================

  onRechercheChange(valeur: string): void {
    this.filtres.texte = valeur;

    if (this.rechercheTimeout) {
      clearTimeout(this.rechercheTimeout);
    }

    this.rechercheTimeout = setTimeout(() => this.appliquerFiltres(), 300);
  }

  appliquerFiltres(resetPage = true): void {
    if (resetPage) {
      this.page = 1;
    }

    const texte = this.normaliser(this.filtres.texte);

    let resultat = this.recruteurs.filter(recruteur => {
      const correspondTexte =
        !texte ||
        this.normaliser(`${recruteur.prenom} ${recruteur.nom} ${recruteur.email}`).includes(texte);

      const correspondStatut =
        this.filtres.statut === 'TOUS' ||
        (this.filtres.statut === 'ACTIF' && recruteur.actif) ||
        (this.filtres.statut === 'SUSPENDU' && !recruteur.actif);

      const correspondEntreprise =
        this.filtres.entrepriseId === '' ||
        (this.filtres.entrepriseId === 'NON_AFFECTEE' && recruteur.entrepriseId == null) ||
        (typeof this.filtres.entrepriseId === 'number' && recruteur.entrepriseId === this.filtres.entrepriseId);

      return correspondTexte && correspondStatut && correspondEntreprise;
    });

    resultat = [...resultat].sort((a, b) => {
      if (this.tri === 'nom-asc') {
        return `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`, 'fr');
      }
      if (this.tri === 'date-asc') {
        return (a.dateCreation ?? '').localeCompare(b.dateCreation ?? '');
      }
      return (b.dateCreation ?? '').localeCompare(a.dateCreation ?? '');
    });

    this.recruteursFiltres = resultat;
    this.totalPages = Math.max(1, Math.ceil(resultat.length / this.pageSize));

    if (this.page > this.totalPages) {
      this.page = this.totalPages;
    }

    this.appliquerPagination();
  }

  reinitialiserFiltres(): void {
    this.filtres = { texte: '', statut: 'TOUS', entrepriseId: '' };
    this.appliquerFiltres();
  }

  private appliquerPagination(): void {
    const debut = (this.page - 1) * this.pageSize;
    this.recruteursPage = this.recruteursFiltres.slice(debut, debut + this.pageSize);
  }

  changerPage(page: number): void {
    if (page < 1 || page > this.totalPages) {
      return;
    }
    this.page = page;
    this.appliquerPagination();
  }

  private calculerEntreprisesDisponibles(): void {
    const idsUtilises = new Set(
      this.recruteurs
        .map(recruteur => recruteur.entrepriseId)
        .filter((id): id is number => typeof id === 'number')
    );

    this.entreprisesDisponibles = Array.from(idsUtilises)
      .map(id => ({ id, nom: this.entreprisesParId.get(id) ?? `Entreprise #${id}` }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  }

  // =========================== Export CSV ===========================

  exporterCsv(): void {
    const entetes = ['Nom', 'Prénom', 'Email', 'Téléphone', 'Entreprise', 'Statut', "Date d'ajout"];

    const lignes = this.recruteursFiltres.map(recruteur => [
      recruteur.nom,
      recruteur.prenom,
      recruteur.email,
      recruteur.telephone ?? '',
      this.nomEntreprise(recruteur),
      this.statutLabel(recruteur),
      this.formaterDate(recruteur.dateCreation)
    ]);

    const echapper = (valeur: string): string => `"${valeur.replace(/"/g, '""')}"`;

    const contenu = [entetes, ...lignes]
      .map(ligne => ligne.map(echapper).join(','))
      .join('\r\n');

    const blob = new Blob(['﻿' + contenu], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = `recruteurs-${new Date().toISOString().slice(0, 10)}.csv`;
    lien.click();
    URL.revokeObjectURL(url);
  }

  // =========================== Modal formulaire ===========================

  ouvrirModalAjout(): void {
    this.modeEdition = false;
    this.formulaire = this.creerFormulaireVide();
    this.erreurFormulaire = '';
    this.modalOuvert = true;
  }

  ouvrirModalEdition(recruteur: Utilisateur): void {
    this.menuOuvertId = null;
    this.modeEdition = true;
    this.formulaire = {
      id: recruteur.id,
      nom: recruteur.nom,
      prenom: recruteur.prenom,
      email: recruteur.email,
      telephone: recruteur.telephone ?? '',
      motDePasse: '',
      entrepriseId: recruteur.entrepriseId ?? null
    };
    this.erreurFormulaire = '';
    this.modalOuvert = true;
  }

  fermerModal(): void {
    this.modalOuvert = false;
  }

  get formulaireValide(): boolean {
    return Boolean(
      this.formulaire.prenom.trim() &&
      this.formulaire.nom.trim() &&
      this.formulaire.email.includes('@') &&
      (this.modeEdition || this.formulaire.motDePasse.trim().length >= 6)
    );
  }

  enregistrerRecruteur(): void {
    if (!this.formulaireValide) {
      this.erreurFormulaire = this.modeEdition
        ? 'Complète le prénom, le nom et un email valide.'
        : 'Complète le prénom, le nom, un email valide et un mot de passe (6 caractères minimum).';
      return;
    }

    this.erreurFormulaire = '';
    this.enregistrementEnCours = true;

    const utilisateur: Utilisateur = {
      nom: this.formulaire.nom.trim(),
      prenom: this.formulaire.prenom.trim(),
      email: this.formulaire.email.trim().toLocaleLowerCase('fr-FR'),
      telephone: this.formulaire.telephone.trim() || undefined,
      role: 'RECRUTEUR',
      actif: true,
      entrepriseId: this.formulaire.entrepriseId
    };

    if (this.formulaire.motDePasse.trim()) {
      utilisateur.motDePasse = this.formulaire.motDePasse.trim();
    }

    const requete = this.modeEdition && this.formulaire.id
      ? this.utilisateurService.modifier(this.formulaire.id, { ...utilisateur, actif: this.trouverRecruteur(this.formulaire.id)?.actif ?? true })
      : this.utilisateurService.ajouter(utilisateur);

    requete.subscribe({
      next: resultat => {
        this.enregistrementEnCours = false;
        this.remplacerOuAjouter(resultat);
        this.message = {
          type: 'success',
          text: this.modeEdition ? 'Recruteur mis à jour.' : 'Recruteur ajouté.'
        };
        this.modalOuvert = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.enregistrementEnCours = false;
        this.erreurFormulaire = "Impossible d'enregistrer ce recruteur pour le moment.";
        this.cdr.detectChanges();
      }
    });
  }

  private trouverRecruteur(id: number): Utilisateur | undefined {
    return this.recruteurs.find(recruteur => recruteur.id === id);
  }

  private remplacerOuAjouter(recruteur: Utilisateur): void {
    if (recruteur.role !== 'RECRUTEUR') {
      return;
    }

    const existe = this.recruteurs.some(item => item.id === recruteur.id);
    this.recruteurs = existe
      ? this.recruteurs.map(item => (item.id === recruteur.id ? recruteur : item))
      : [recruteur, ...this.recruteurs];

    this.calculerEntreprisesDisponibles();
    this.calculerDonut();
    this.appliquerFiltres(false);
  }

  // =========================== Activer / suspendre / supprimer ===========================

  activerRecruteur(recruteur: Utilisateur): void {
    this.menuOuvertId = null;
    if (!recruteur.id) {
      return;
    }

    this.actionEnCoursId = recruteur.id;
    this.utilisateurService.changerActif(recruteur.id, true).subscribe({
      next: resultat => {
        this.actionEnCoursId = null;
        this.remplacerOuAjouter(resultat);
        this.message = { type: 'success', text: `Compte de ${resultat.prenom} réactivé.` };
        this.cdr.detectChanges();
      },
      error: () => {
        this.actionEnCoursId = null;
        this.message = { type: 'error', text: "Impossible de réactiver ce compte pour le moment." };
        this.cdr.detectChanges();
      }
    });
  }

  demanderSuspension(recruteur: Utilisateur): void {
    this.menuOuvertId = null;
    this.cibleConfirmation = recruteur;
    this.confirmationContexte = 'suspendre';
    this.confirmationOuverte = true;
  }

  demanderSuppression(recruteur: Utilisateur): void {
    this.menuOuvertId = null;
    this.cibleConfirmation = recruteur;
    this.confirmationContexte = 'supprimer';
    this.confirmationOuverte = true;
  }

  annulerConfirmation(): void {
    this.confirmationOuverte = false;
    this.confirmationContexte = null;
    this.cibleConfirmation = null;
  }

  confirmerAction(): void {
    const cible = this.cibleConfirmation;
    const contexte = this.confirmationContexte;
    this.confirmationOuverte = false;

    if (!cible || !cible.id) {
      return;
    }

    this.actionEnCoursId = cible.id;

    if (contexte === 'suspendre') {
      this.utilisateurService.changerActif(cible.id, false).subscribe({
        next: resultat => {
          this.actionEnCoursId = null;
          this.remplacerOuAjouter(resultat);
          this.message = { type: 'success', text: `Compte de ${resultat.prenom} suspendu.` };
          this.cdr.detectChanges();
        },
        error: () => {
          this.actionEnCoursId = null;
          this.message = { type: 'error', text: 'Impossible de suspendre ce compte pour le moment.' };
          this.cdr.detectChanges();
        }
      });
    } else if (contexte === 'supprimer') {
      this.utilisateurService.supprimer(cible.id).subscribe({
        next: () => {
          this.actionEnCoursId = null;
          this.recruteurs = this.recruteurs.filter(item => item.id !== cible.id);
          this.calculerEntreprisesDisponibles();
          this.calculerDonut();
          this.appliquerFiltres(false);
          this.message = { type: 'success', text: `Recruteur ${cible.prenom} ${cible.nom} supprimé.` };
          this.cdr.detectChanges();
        },
        error: () => {
          this.actionEnCoursId = null;
          this.message = { type: 'error', text: 'Impossible de supprimer ce recruteur pour le moment.' };
          this.cdr.detectChanges();
        }
      });
    }

    this.confirmationContexte = null;
    this.cibleConfirmation = null;
  }

  get titreConfirmation(): string {
    return this.confirmationContexte === 'suspendre'
      ? 'Suspendre ce recruteur ?'
      : 'Supprimer ce recruteur ?';
  }

  get messageConfirmation(): string {
    if (this.confirmationContexte === 'suspendre') {
      return 'Le recruteur ne pourra plus accéder à son espace tant que son compte reste suspendu.';
    }
    return 'Cette action est définitive : le compte et son accès seront supprimés. Cette opération ne peut pas être annulée.';
  }

  get labelConfirmation(): string {
    return this.confirmationContexte === 'suspendre' ? 'Suspendre' : 'Supprimer';
  }

  // =========================== Menu ⋮ ===========================

  toggleMenu(recruteur: Utilisateur, event: Event): void {
    event.stopPropagation();
    this.menuOuvertId = this.menuOuvertId === recruteur.id ? null : (recruteur.id ?? null);
  }

  fermerMenu(): void {
    this.menuOuvertId = null;
  }

  @HostListener('document:click')
  onClicDocument(): void {
    this.fermerMenu();
  }

  // =========================== Alertes / Classement / Sécurité ===========================

  chargerAlertes(): void {
    this.alertesChargement = true;
    this.alertesErreur = false;

    this.adminInsightsService.getSmartAlerts().pipe(
      catchError(() => {
        this.alertesErreur = true;
        return of(null);
      })
    ).subscribe(reponse => {
      this.alertesChargement = false;
      if (reponse) {
        this.alertes = reponse.alertes;
        this.derniereVerificationAlertes = new Date();
      }
      this.cdr.detectChanges();
    });
  }

  chargerClassement(): void {
    this.classementChargement = true;
    this.classementErreur = false;

    this.adminInsightsService.getRanking(this.periodeClassement).pipe(
      catchError(() => {
        this.classementErreur = true;
        return of(null);
      })
    ).subscribe(reponse => {
      this.classementChargement = false;
      if (reponse) {
        this.classement = reponse.classement;
      }
      this.cdr.detectChanges();
    });
  }

  changerPeriodeClassement(periode: PeriodeClassement): void {
    this.periodeClassement = periode;
    this.chargerClassement();
  }

  chargerAnomalies(): void {
    this.anomaliesChargement = true;
    this.anomaliesErreur = false;

    this.adminInsightsService.getAnomalies().pipe(
      catchError(() => {
        this.anomaliesErreur = true;
        return of(null);
      })
    ).subscribe(reponse => {
      this.anomaliesChargement = false;
      if (reponse) {
        this.anomalies = reponse.anomalies;
        this.derniereVerificationAnomalies = new Date();
      }
      this.cdr.detectChanges();
    });
  }

  formaterVerification(date: Date | null): string {
    if (!date) {
      return '';
    }
    return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(date);
  }

  // =========================== Graphique "Activité des recruteurs" ===========================

  chargerActivityTrend(): void {
    this.activityTrendChargement = true;
    this.activityTrendErreur = false;

    this.adminInsightsService.getActivityTrend(this.periodeGraphique).pipe(
      catchError(() => {
        this.activityTrendErreur = true;
        return of(null);
      })
    ).subscribe(reponse => {
      this.activityTrendChargement = false;
      if (reponse) {
        this.activityTrend = reponse.points;
        this.calculerCheminsActivite();
      }
      this.cdr.detectChanges();
    });
  }

  changerPeriodeGraphique(periode: PeriodeActivite): void {
    this.periodeGraphique = periode;
    this.chargerActivityTrend();
  }

  /** Sous-titre affiché sous le titre du graphique, aligné sur la période choisie. */
  get sousTitreGraphique(): string {
    if (this.periodeGraphique === '30j') {
      return "Évolution de l'activité sur les 30 derniers jours.";
    }
    if (this.periodeGraphique === '3mois') {
      return "Évolution de l'activité sur les 3 derniers mois.";
    }
    return "Évolution de l'activité sur les 6 derniers mois.";
  }

  get activityTrendVide(): boolean {
    return (
      this.activityTrend.length === 0 ||
      this.activityTrend.every(
        point => point.connexions === 0 && point.candidaturesRecues === 0 && point.entretiens === 0 && point.decisions === 0
      )
    );
  }

  get axeXActivite(): string[] {
    // Un sous-échantillon d'étiquettes pour la vue "30j" (30 points) afin de
    // ne pas superposer les libellés sur l'axe des abscisses.
    const n = this.activityTrend.length;
    if (n <= 8) {
      return this.activityTrend.map(point => point.label);
    }
    const pas = Math.ceil(n / 6);
    return this.activityTrend.map((point, index) => (index % pas === 0 || index === n - 1 ? point.label : ''));
  }

  private calculerCheminsActivite(): void {
    const toutesValeurs = this.activityTrend.flatMap(point => [
      point.connexions,
      point.candidaturesRecues,
      point.entretiens,
      point.decisions
    ]);
    const max = Math.max(1, ...toutesValeurs);
    const n = this.activityTrend.length;
    const stepX = n > 1 ? (CHART_LARGEUR - CHART_MARGE * 2) / (n - 1) : 0;

    this.cheminsActivite = DEFINITIONS_SERIES_ACTIVITE.map(definition => {
      const chemin = this.activityTrend
        .map((point, index) => {
          const valeur = point[definition.cle];
          const x = CHART_MARGE + index * stepX;
          const y = CHART_MARGE + (CHART_HAUTEUR - CHART_MARGE * 2) * (1 - valeur / max);
          return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

      return { cle: definition.cle, label: definition.label, classe: definition.classe, chemin };
    });
  }

  examinerAlerte(alerte: SmartAlert): void {
    this.drawerType = 'alerte';
    this.drawerAlerte = alerte;
    this.drawerAnomalie = null;
    this.drawerOuvert = true;
  }

  examinerAnomalie(anomalie: SecurityAnomaly): void {
    this.drawerType = 'anomalie';
    this.drawerAnomalie = anomalie;
    this.drawerAlerte = null;
    this.drawerOuvert = true;
  }

  fermerDrawer(): void {
    this.drawerOuvert = false;
    this.drawerType = null;
    this.drawerAlerte = null;
    this.drawerAnomalie = null;
  }

  /**
   * "Voir le recruteur" : le modèle actuel ne propose pas de page de détail
   * dédiée à un recruteur, donc cette action fait ce qui est honnêtement
   * possible avec les outils existants — bascule sur l'onglet "Vue
   * d'ensemble" et filtre le tableau sur ce recruteur.
   */
  voirRecruteurDepuisDrawer(): void {
    const nom = this.drawerAlerte?.recruteurNom;
    if (nom) {
      this.filtres.texte = nom;
      this.appliquerFiltres();
    }
    this.fermerDrawer();
  }

  peutSuspendreDepuisDrawer(): boolean {
    if (!this.drawerAlerte?.recruteurId) {
      return false;
    }
    const recruteur = this.trouverRecruteur(this.drawerAlerte.recruteurId);
    return !!recruteur?.actif;
  }

  suspendreDepuisDrawer(): void {
    if (!this.drawerAlerte?.recruteurId) {
      return;
    }
    const recruteur = this.trouverRecruteur(this.drawerAlerte.recruteurId);
    if (!recruteur) {
      return;
    }
    this.fermerDrawer();
    this.demanderSuspension(recruteur);
  }

  get donneesDrawerListe(): Array<{ cle: string; valeur: string }> {
    const donnees = this.drawerAlerte?.donnees ?? this.drawerAnomalie?.donnees;
    if (!donnees) {
      return [];
    }
    return Object.entries(donnees).map(([cle, valeur]) => ({
      cle: this.libelleCleDonnee(cle),
      valeur: String(valeur)
    }));
  }

  private libelleCleDonnee(cle: string): string {
    const libelles: Record<string, string> = {
      joursSuspendu: 'Jours suspendu',
      joursDepuisCreation: 'Jours depuis création',
      joursInactif: 'Jours d\'inactivité',
      dernierEntretien: 'Dernier entretien',
      nombreEntretiensEnRetard: 'Entretiens en retard',
      candidaturesEnAttente: 'Candidatures en attente',
      appareil: 'Appareil',
      nombreEchecs: 'Nombre d\'échecs',
      fenetreMinutes: 'Fenêtre (minutes)',
      nombreActions: 'Nombre d\'actions',
      fenetreHeures: 'Fenêtre (heures)',
      nombreSuppressions: 'Nombre de suppressions',
      nombreOccurrences: 'Occurrences'
    };
    return libelles[cle] ?? cle;
  }

  niveauLabel(niveau: string): string {
    const libelles: Record<string, string> = {
      INFO: 'Info',
      ATTENTION: 'Attention',
      IMPORTANT: 'Important',
      CRITIQUE: 'Critique'
    };
    return libelles[niveau] ?? niveau;
  }

  niveauClasse(niveau: string): string {
    return 'niveau-' + niveau.toLowerCase();
  }

  formaterDateHeure(date?: string | null): string {
    if (!date) {
      return '—';
    }
    const valeur = new Date(date);
    if (Number.isNaN(valeur.getTime())) {
      return '—';
    }
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }).format(valeur);
  }

  readonly trackByAlerte = (index: number, alerte: SmartAlert): string => alerte.id ?? String(index);
  readonly trackByAnomalie = (index: number, anomalie: SecurityAnomaly): string => anomalie.id ?? String(index);
  readonly trackByClassement = (index: number, entree: RecruiterRankingEntry): number => entree.recruteurId ?? index;

  // =========================== Affichage ===========================

  nomEntreprise(cible: { entrepriseId?: number | null }): string {
    if (cible.entrepriseId == null) {
      return 'Non affectée';
    }
    return this.entreprisesParId.get(cible.entrepriseId) ?? '—';
  }

  statutLabel(recruteur: Utilisateur): string {
    return recruteur.actif ? 'Actif' : 'Suspendu';
  }

  statutClasse(recruteur: Utilisateur): string {
    return recruteur.actif ? 'statut-actif' : 'statut-suspendu';
  }

  /**
   * Colonne ACTIVITÉ du tableau : réutilise le score déjà calculé par le
   * classement (voir RecruiterRankingService côté backend), jamais un calcul
   * ou une estimation locale. Le classement n'expose que le Top 5 sur la
   * période sélectionnée : les autres recruteurs affichent honnêtement
   * "Pas de données" plutôt qu'un chiffre inventé.
   */
  activiteRecruteur(recruteur: Utilisateur): RecruiterRankingEntry | null {
    return this.classement.find(entree => entree.recruteurId === recruteur.id) ?? null;
  }

  activiteLabel(score: number): string {
    if (score >= 75) return 'Excellent';
    if (score >= 50) return 'Bon';
    if (score >= 25) return 'Moyen';
    return 'Faible';
  }

  activiteClasse(score: number): string {
    if (score >= 75) return 'activite-excellent';
    if (score >= 50) return 'activite-bon';
    if (score >= 25) return 'activite-moyen';
    return 'activite-faible';
  }

  initiales(recruteur: Utilisateur): string {
    return `${recruteur.prenom[0] ?? ''}${recruteur.nom[0] ?? ''}`.toLocaleUpperCase('fr-FR') || 'RC';
  }

  avatarClasse(cible: { email?: string; nom?: string }): string {
    let hash = 0;
    const cle = cible.email || cible.nom || '';

    for (let i = 0; i < cle.length; i++) {
      hash = (hash * 31 + cle.charCodeAt(i)) % AVATAR_CLASSES.length;
    }

    return AVATAR_CLASSES[Math.abs(hash)];
  }

  formaterDate(date?: string | null): string {
    if (!date) {
      return '—';
    }
    const valeur = new Date(date);
    if (Number.isNaN(valeur.getTime())) {
      return '—';
    }
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(valeur);
  }

  readonly trackByRecruteur = (index: number, recruteur: Utilisateur): number | string =>
    recruteur.id ?? recruteur.email ?? index;

  // =========================== Aides internes ===========================

  private creerFormulaireVide(): FormulaireRecruteur {
    return {
      nom: '',
      prenom: '',
      email: '',
      telephone: '',
      motDePasse: '',
      entrepriseId: null
    };
  }

  private moisRecents(nombre: number): Array<{ key: string; label: string }> {
    const maintenant = new Date();
    const mois: Array<{ key: string; label: string }> = [];

    for (let i = nombre - 1; i >= 0; i--) {
      const date = new Date(maintenant.getFullYear(), maintenant.getMonth() - i, 1);
      mois.push({ key: `${date.getFullYear()}-${date.getMonth()}`, label: NOMS_MOIS[date.getMonth()] });
    }

    return mois;
  }

  private repartirParMois(
    dates: Array<string | null | undefined>,
    mois: Array<{ key: string; label: string }>
  ): number[] {
    const compteurs = new Array(mois.length).fill(0);
    const cles = mois.map(m => m.key);

    dates.forEach(dateStr => {
      if (!dateStr) {
        return;
      }
      const date = new Date(dateStr);
      if (Number.isNaN(date.getTime())) {
        return;
      }
      const cle = `${date.getFullYear()}-${date.getMonth()}`;
      const index = cles.indexOf(cle);
      if (index >= 0) {
        compteurs[index]++;
      }
    });

    return compteurs;
  }

  private calculerEvolution(dates: Array<string | null | undefined>): EvolutionKpi {
    const mois = this.moisRecents(6);
    const compteurs = this.repartirParMois(dates, mois);
    const dernier = compteurs[compteurs.length - 1] ?? 0;
    const precedent = compteurs[compteurs.length - 2] ?? 0;
    const points = this.mineSparkline(compteurs);

    if (precedent === 0) {
      return { pct: null, direction: dernier > 0 ? 'up' : 'flat', points };
    }

    const pct = Math.round(((dernier - precedent) / precedent) * 100);

    return {
      pct,
      direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat',
      points
    };
  }

  private mineSparkline(valeurs: number[]): string {
    const max = Math.max(1, ...valeurs);
    const n = valeurs.length;
    const stepX = n > 1 ? 56 / (n - 1) : 0;

    return valeurs
      .map((valeur, index) => `${(index * stepX).toFixed(1)},${(20 - (valeur / max) * 18).toFixed(1)}`)
      .join(' ');
  }

  private normaliser(value: string): string {
    const debutPlage = String.fromCharCode(0x0300);
    const finPlage = String.fromCharCode(0x036f);
    const diacritiques = new RegExp('[' + debutPlage + '-' + finPlage + ']', 'g');

    return value
      .trim()
      .toLocaleLowerCase('fr-FR')
      .normalize('NFD')
      .replace(diacritiques, '');
  }
}

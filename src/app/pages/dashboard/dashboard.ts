import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, HostListener, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { AuthService } from '../../core/services/auth.service';
import { CandidatService } from '../../core/services/candidat.service';
import { CandidatureService } from '../../core/services/candidature.service';
import { OffreService } from '../../core/services/offre.service';
import { Candidat } from '../../shared/models/candidat.model';
import { Candidature, StatutCandidature } from '../../shared/models/candidature.model';
import { MatchResult, NiveauMatch } from '../../shared/components/models/offre.model';
import { Offre } from '../../shared/components/models/offre.model';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';
import { EmptyState } from '../../shared/components/empty-state/empty-state';

type CandidatureAvecMatch = Candidature & { id: number; match: MatchResult | null };
type PeriodeEvolution = '7j' | '30j' | '6mois';

interface PointSerie {
  label: string;
  count: number;
}

interface PointCoord {
  x: number;
  y: number;
}

interface SegmentDonut {
  statut: StatutCandidature;
  label: string;
  count: number;
  pct: number;
  dashArray: string;
  dashOffset: number;
}

interface EvolutionKpi {
  pct: number | null;
  direction: 'up' | 'down' | 'flat';
  points: string;
}

const LABELS_STATUT: Record<StatutCandidature, string> = {
  NOUVELLE: 'Nouvelle',
  PRESELECTIONNEE: 'Présélectionnée',
  ENTRETIEN: 'Entretien',
  ACCEPTEE: 'Acceptée',
  REFUSEE: 'Refusée'
};

/**
 * Même mapping que dans Analyse IA (src/app/pages/analyse-ia/analyse-ia.ts) :
 * on l'y duplique volontairement pour éviter de faire dépendre le Dashboard
 * d'un composant de page tiers, mais les libellés restent strictement
 * identiques afin que le rendu "score IA" soit visuellement cohérent entre
 * les deux pages (ex: "87% · Excellent").
 */
const LABELS_NIVEAU_MATCH: Record<NiveauMatch, string> = {
  EXCELLENT: 'Excellent',
  TRES_BON: 'Très bon',
  BON: 'Bon',
  PARTIEL: 'Partiel',
  FAIBLE: 'Faible'
};

const NOMS_MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const AVATAR_CLASSES = ['avatar-c1', 'avatar-c2', 'avatar-c3', 'avatar-c4', 'avatar-c5'];

const CHART_LARGEUR = 600;
const CHART_HAUTEUR = 200;
const CHART_MARGE = 10;

/**
 * Dashboard recruteur / manager / admin.
 *
 * Toutes les valeurs affichées (KPI, graphiques, tableau des candidatures
 * récentes, insight IA) proviennent des données réelles renvoyées par
 * CandidatService / CandidatureService / OffreService — aucune donnée
 * n'est fabriquée. Les badges d'évolution et mini-graphiques des cartes
 * KPI sont calculés à partir des dates réelles (dateAjout / date de
 * candidature / date de publication) regroupées par mois : ce sont donc
 * des tendances réelles, pas des exemples statiques.
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    LoadingSpinner,
    EmptyState
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly candidatService = inject(CandidatService);
  private readonly candidatureService = inject(CandidatureService);
  private readonly offreService = inject(OffreService);
  private readonly cdr = inject(ChangeDetectorRef);

  chargement = true;
  erreur = false;

  private candidats: Candidat[] = [];
  private candidatures: Candidature[] = [];
  private offres: Offre[] = [];
  private candidaturesAvecMatch: CandidatureAvecMatch[] = [];

  candidaturesRecentes: CandidatureAvecMatch[] = [];

  periode: PeriodeEvolution = '6mois';
  serie: PointSerie[] = [];
  pointsSerie: PointCoord[] = [];
  lignePath = '';
  airePath = '';
  readonly chartLargeur = CHART_LARGEUR;
  readonly chartHauteur = CHART_HAUTEUR;

  donutSegments: SegmentDonut[] = [];
  donutTotal = 0;
  readonly donutRayon = 60;
  readonly donutCirconference = 2 * Math.PI * 60;

  menuOuvertId: number | null = null;
  message: { type: 'success' | 'error'; text: string } | null = null;

  readonly statutsListe: StatutCandidature[] = [
    'NOUVELLE',
    'PRESELECTIONNEE',
    'ENTRETIEN',
    'ACCEPTEE',
    'REFUSEE'
  ];

  /** Prénom réel de l'utilisateur connecté, pour le message d'accueil du header. */
  get prenomUtilisateur(): string {
    return this.authService.utilisateur()?.prenom?.trim() || '';
  }

  get actionPrincipaleRoute(): string {
    switch (this.authService.role()) {
      case 'ADMIN': return '/admin/utilisateurs';
      case 'MANAGER': return '/manager/candidatures';
      default: return '/recruteur/candidats/nouveau';
    }
  }

  get actionPrincipaleLabel(): string {
    switch (this.authService.role()) {
      case 'ADMIN': return 'Gérer les utilisateurs';
      case 'MANAGER': return 'Voir les candidatures';
      default: return 'Nouveau candidat';
    }
  }

  /**
   * Aucune page "Analyse IA" n'existe pour le rôle ADMIN dans les routes
   * actuelles (seuls /recruteur/analyse-ia et /manager/analyse-ia existent) :
   * la carte Insight IA est donc masquée pour ce rôle plutôt que de pointer
   * vers une route inexistante.
   */
  get analyseIaRoute(): string | null {
    switch (this.authService.role()) {
      case 'RECRUTEUR': return '/recruteur/analyse-ia';
      case 'MANAGER': return '/manager/analyse-ia';
      default: return null;
    }
  }

  get candidaturesRoute(): string {
    switch (this.authService.role()) {
      case 'MANAGER': return '/manager/candidatures';
      case 'ADMIN': return '/admin/utilisateurs';
      default: return '/recruteur/candidatures';
    }
  }

  ngOnInit(): void {
    this.chargerDonnees();
  }

  chargerDonnees(): void {
    this.chargement = true;
    this.erreur = false;

    forkJoin({
      candidats: this.candidatService.getAll().pipe(catchError(() => of<Candidat[]>([]))),
      candidatures: this.candidatureService.getAll().pipe(catchError(() => {
        this.erreur = true;
        return of<Candidature[]>([]);
      })),
      offres: this.offreService.getAll().pipe(catchError(() => of<Offre[]>([])))
    }).subscribe(({ candidats, candidatures, offres }) => {
      this.candidats = candidats;
      this.candidatures = candidatures;
      this.offres = offres;

      this.genererSerie();
      this.genererDonut();
      this.chargerScores();
    });
  }

  private chargerScores(): void {
    const avecId = this.candidatures.filter(
      (candidature): candidature is Candidature & { id: number } =>
        typeof candidature.id === 'number'
    );

    if (avecId.length === 0) {
      this.candidaturesAvecMatch = [];
      this.candidaturesRecentes = [];
      this.chargement = false;
      this.cdr.detectChanges();
      return;
    }

    forkJoin(
      avecId.map(candidature =>
        this.candidatureService.getMatch(candidature.id).pipe(catchError(() => of(null)))
      )
    )
      .subscribe(matches => {
        this.candidaturesAvecMatch = avecId.map((candidature, index) => ({
          ...candidature,
          id: candidature.id,
          match: matches[index]
        }));

        this.candidaturesRecentes = [...this.candidaturesAvecMatch]
          .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
          .slice(0, 5);

        // Important : "chargement" doit passer à false ICI, dans le même
        // callback synchrone que detectChanges(). Avec un .pipe(finalize(...))
        // séparé, le "next" de subscribe() s'exécute AVANT le callback de
        // finalize() : detectChanges() rafraîchissait donc la vue alors que
        // "chargement" valait encore true, et le passage à false qui suivait
        // n'était plus jamais répercuté à l'écran sans clic.
        this.chargement = false;
        this.cdr.detectChanges();
      });
  }

  changerPeriode(periode: PeriodeEvolution): void {
    this.periode = periode;
    this.genererSerie();
  }

  /** Nombre réel de nouveaux profils (statut NOUVELLE) dont le score IA dépasse 80%. */
  get insightNombre(): number {
    return this.candidaturesAvecMatch.filter(
      candidature => candidature.statut === 'NOUVELLE' && (candidature.match?.score ?? 0) >= 80
    ).length;
  }

  get totalCandidats(): number {
    return this.candidats.length;
  }

  get totalEnEntretien(): number {
    return this.candidatures.filter(candidature => candidature.statut === 'ENTRETIEN').length;
  }

  get totalPreselectionnes(): number {
    return this.candidatures.filter(candidature => candidature.statut === 'PRESELECTIONNEE').length;
  }

  get totalOffresActives(): number {
    return this.offres.filter(offre => offre.statut === 'ACTIVE').length;
  }

  /**
   * Taux d'acceptation réel = candidatures ACCEPTEE / total des candidatures.
   * `null` tant qu'il n'existe aucune candidature, pour éviter d'afficher un
   * "0%" trompeur — le bloc correspondant est alors masqué côté template.
   *
   * Contrairement aux autres statistiques de cette page, il n'existe pas de
   * champ "date de décision" sur Candidature (seule la date de dépôt de la
   * candidature est connue) : impossible donc de calculer honnêtement un
   * "temps moyen de recrutement" ou une évolution mensuelle de ce taux sans
   * inventer une donnée. Ce bloc reste volontairement une valeur simple,
   * sans tendance fabriquée.
   */
  get tauxAcceptation(): number | null {
    if (this.candidatures.length === 0) {
      return null;
    }

    const acceptees = this.candidatures.filter(candidature => candidature.statut === 'ACCEPTEE').length;

    return Math.round((acceptees / this.candidatures.length) * 100);
  }

  get evolutionCandidats(): EvolutionKpi {
    return this.calculerEvolution(this.candidats.map(candidat => candidat.dateAjout));
  }

  get evolutionEntretien(): EvolutionKpi {
    return this.calculerEvolution(
      this.candidatures.filter(c => c.statut === 'ENTRETIEN').map(c => c.date)
    );
  }

  get evolutionPreselection(): EvolutionKpi {
    return this.calculerEvolution(
      this.candidatures.filter(c => c.statut === 'PRESELECTIONNEE').map(c => c.date)
    );
  }

  get evolutionOffres(): EvolutionKpi {
    return this.calculerEvolution(
      this.offres.filter(o => o.statut === 'ACTIVE').map(o => o.datePublication)
    );
  }

  labelStatut(statut: StatutCandidature): string {
    return LABELS_STATUT[statut] ?? statut;
  }

  labelNiveau(niveau: NiveauMatch | undefined): string {
    return niveau ? (LABELS_NIVEAU_MATCH[niveau] ?? niveau) : '—';
  }

  initiales(candidature: CandidatureAvecMatch): string {
    const parties = candidature.candidatNom
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(partie => partie[0]);

    return parties.join('').toLocaleUpperCase('fr-FR') || 'CD';
  }

  avatarClasse(candidature: CandidatureAvecMatch): string {
    let hash = 0;
    const cle = candidature.candidatEmail || candidature.candidatNom;

    for (let i = 0; i < cle.length; i++) {
      hash = (hash * 31 + cle.charCodeAt(i)) % AVATAR_CLASSES.length;
    }

    return AVATAR_CLASSES[Math.abs(hash)];
  }

  private genererSerie(): void {
    const dates = this.candidatures.map(candidature => candidature.date);

    if (this.periode === '6mois') {
      const mois = this.moisRecents(6);
      const compteurs = this.repartirParMois(dates, mois);
      this.serie = mois.map((m, index) => ({ label: m.label, count: compteurs[index] }));
    } else {
      const jours = this.periode === '7j' ? 7 : 30;
      this.serie = this.repartirParJour(dates, jours);
    }

    this.calculerChemins();
  }

  private genererDonut(): void {
    const statuts: StatutCandidature[] = ['NOUVELLE', 'PRESELECTIONNEE', 'ENTRETIEN', 'ACCEPTEE', 'REFUSEE'];
    const total = this.candidatures.length;
    this.donutTotal = total;

    let accumulateur = 0;

    this.donutSegments = statuts.map(statut => {
      const count = this.candidatures.filter(candidature => candidature.statut === statut).length;
      const pct = total > 0 ? (count / total) * 100 : 0;
      const longueur = (pct / 100) * this.donutCirconference;
      const segment: SegmentDonut = {
        statut,
        label: LABELS_STATUT[statut],
        count,
        pct: Math.round(pct),
        dashArray: `${longueur.toFixed(2)} ${(this.donutCirconference - longueur).toFixed(2)}`,
        dashOffset: -accumulateur
      };
      accumulateur += longueur;
      return segment;
    });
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

  private repartirParJour(dates: Array<string | null | undefined>, jours: number): PointSerie[] {
    const aujourdHui = new Date();
    aujourdHui.setHours(0, 0, 0, 0);

    const buckets: PointSerie[] = [];

    for (let i = jours - 1; i >= 0; i--) {
      const date = new Date(aujourdHui);
      date.setDate(date.getDate() - i);
      buckets.push({ label: `${date.getDate()}/${date.getMonth() + 1}`, count: 0 });
    }

    dates.forEach(dateStr => {
      if (!dateStr) {
        return;
      }

      const date = new Date(dateStr);

      if (Number.isNaN(date.getTime())) {
        return;
      }

      date.setHours(0, 0, 0, 0);
      const diffJours = Math.round((aujourdHui.getTime() - date.getTime()) / 86400000);

      if (diffJours >= 0 && diffJours < jours) {
        buckets[jours - 1 - diffJours].count++;
      }
    });

    return buckets;
  }

  private calculerChemins(): void {
    const valeurs = this.serie.map(point => point.count);
    const max = Math.max(1, ...valeurs);
    const n = this.serie.length;
    const stepX = n > 1 ? (CHART_LARGEUR - CHART_MARGE * 2) / (n - 1) : 0;

    this.pointsSerie = this.serie.map((point, index) => ({
      x: CHART_MARGE + index * stepX,
      y: CHART_MARGE + (CHART_HAUTEUR - CHART_MARGE * 2) * (1 - point.count / max)
    }));

    this.lignePath = this.pointsSerie
      .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`)
      .join(' ');

    const premier = this.pointsSerie[0];
    const dernier = this.pointsSerie[this.pointsSerie.length - 1];

    this.airePath = premier && dernier
      ? `${this.lignePath} L${dernier.x.toFixed(1)},${(CHART_HAUTEUR - CHART_MARGE).toFixed(1)} ` +
        `L${premier.x.toFixed(1)},${(CHART_HAUTEUR - CHART_MARGE).toFixed(1)} Z`
      : '';
  }

  private calculerEvolution(dates: Array<string | null | undefined>): EvolutionKpi {
    const mois = this.moisRecents(6);
    const compteurs = this.repartirParMois(dates, mois);
    const dernier = compteurs[compteurs.length - 1] ?? 0;
    const precedent = compteurs[compteurs.length - 2] ?? 0;

    const points = this.mineSparkline(compteurs);

    if (precedent === 0) {
      return {
        pct: null,
        direction: dernier > 0 ? 'up' : 'flat',
        points
      };
    }

    const pct = Math.round(((dernier - precedent) / precedent) * 100);

    return {
      pct,
      direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat',
      points
    };
  }

  statutsDisponibles(candidature: CandidatureAvecMatch): StatutCandidature[] {
    return this.statutsListe.filter(statut => statut !== candidature.statut);
  }

  toggleMenu(candidature: CandidatureAvecMatch, event: Event): void {
    event.stopPropagation();
    this.menuOuvertId = this.menuOuvertId === candidature.id ? null : candidature.id;
  }

  fermerMenu(): void {
    this.menuOuvertId = null;
  }

  @HostListener('document:click')
  onClicDocument(): void {
    this.fermerMenu();
  }

  changerStatut(candidature: CandidatureAvecMatch, statut: StatutCandidature): void {
    this.menuOuvertId = null;

    this.candidatureService.modifierStatut(candidature.id, statut).subscribe({
      next: () => {
        candidature.statut = statut;
        this.message = {
          type: 'success',
          text: `Statut de ${candidature.candidatNom} mis à jour : ${this.labelStatut(statut)}.`
        };
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = { type: 'error', text: 'Impossible de mettre à jour le statut pour le moment.' };
        this.cdr.detectChanges();
      }
    });
  }

  supprimerCandidature(candidature: CandidatureAvecMatch): void {
    this.menuOuvertId = null;

    this.candidatureService.supprimer(candidature.id).subscribe({
      next: () => {
        this.candidaturesRecentes = this.candidaturesRecentes.filter(item => item.id !== candidature.id);
        this.candidaturesAvecMatch = this.candidaturesAvecMatch.filter(item => item.id !== candidature.id);
        this.message = { type: 'success', text: `Candidature de ${candidature.candidatNom} supprimée.` };
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = { type: 'error', text: 'Impossible de supprimer cette candidature pour le moment.' };
        this.cdr.detectChanges();
      }
    });
  }

  private mineSparkline(compteurs: number[]): string {
    const max = Math.max(1, ...compteurs);
    const n = compteurs.length;
    const stepX = n > 1 ? 56 / (n - 1) : 0;

    return compteurs
      .map((valeur, index) => `${(index * stepX).toFixed(1)},${(20 - (valeur / max) * 18).toFixed(1)}`)
      .join(' ');
  }
}

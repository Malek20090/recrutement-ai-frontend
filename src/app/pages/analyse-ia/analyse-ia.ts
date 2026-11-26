import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { CandidatureService } from '../../core/services/candidature.service';
import { Candidature, StatutCandidature } from '../../shared/models/candidature.model';
import { MatchResult, NiveauMatch } from '../../shared/components/models/offre.model';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';
import { EmptyState } from '../../shared/components/empty-state/empty-state';

type CandidatureAnalyse = Candidature & {
  id: number;
  match: MatchResult | null;
  selected: boolean;
};

type TriAnalyse = 'score-desc' | 'score-asc' | 'date-desc';

interface EvolutionKpi {
  pct: number | null;
  direction: 'up' | 'down' | 'flat';
  points: string;
}

const NOMS_MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const LABELS_NIVEAU_MATCH: Record<NiveauMatch, string> = {
  EXCELLENT: 'Excellent',
  TRES_BON: 'Très bon',
  BON: 'Bon',
  PARTIEL: 'Partiel',
  FAIBLE: 'Faible'
};

const LABELS_STATUT: Record<StatutCandidature, string> = {
  NOUVELLE: 'Nouvelle',
  PRESELECTIONNEE: 'Présélectionnée',
  ENTRETIEN: 'Entretien',
  ACCEPTEE: 'Acceptée',
  REFUSEE: 'Refusée'
};

const AVATAR_CLASSES = ['avatar-c1', 'avatar-c2', 'avatar-c3', 'avatar-c4', 'avatar-c5'];

/**
 * Page "Analyse IA" (recruteur / manager) : liste les candidatures reçues
 * avec, pour chacune, le score de compatibilité candidat/offre déjà calculé
 * côté backend par MatchingService (voir GET /api/candidatures/{id}/match).
 * Remplace l'ancien SectionPlaceholder "Analyse IA" des routes recruteur et
 * manager.
 */
@Component({
  selector: 'app-analyse-ia',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    LoadingSpinner,
    EmptyState
  ],
  templateUrl: './analyse-ia.html',
  styleUrl: './analyse-ia.css'
})
export class AnalyseIa implements OnInit {

  chargement = true;
  erreur = false;

  candidatures: CandidatureAnalyse[] = [];
  candidaturesFiltrees: CandidatureAnalyse[] = [];
  candidaturesPage: CandidatureAnalyse[] = [];

  offres: string[] = [];

  recherche = '';
  niveauFiltre: NiveauMatch | '' = '';
  offreFiltre = '';
  tri: TriAnalyse = 'score-desc';

  menuOuvertId: number | null = null;
  message: { type: 'success' | 'error'; text: string } | null = null;

  readonly pageSize = 8;
  page = 1;
  totalPages = 1;

  readonly niveaux: Array<{ value: NiveauMatch; label: string }> = [
    { value: 'EXCELLENT', label: 'Excellent' },
    { value: 'TRES_BON', label: 'Très bon' },
    { value: 'BON', label: 'Bon' },
    { value: 'PARTIEL', label: 'Partiel' },
    { value: 'FAIBLE', label: 'Faible' }
  ];

  readonly statutsListe: StatutCandidature[] = [
    'NOUVELLE',
    'PRESELECTIONNEE',
    'ENTRETIEN',
    'ACCEPTEE',
    'REFUSEE'
  ];

  constructor(
    private readonly candidatureService: CandidatureService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.chargerDonnees();
  }

  chargerDonnees(): void {
    this.chargement = true;
    this.erreur = false;

    this.candidatureService
      .getAll()
      .pipe(
        catchError(() => {
          this.erreur = true;
          return of<Candidature[]>([]);
        })
      )
      .subscribe(candidatures => {
        const avecId = candidatures.filter(
          (candidature): candidature is Candidature & { id: number } =>
            typeof candidature.id === 'number'
        );

        if (avecId.length === 0) {
          this.candidatures = [];
          this.appliquerFiltres();
          this.chargement = false;
          this.cdr.detectChanges();
          return;
        }

        forkJoin(
          avecId.map(candidature =>
            this.candidatureService
              .getMatch(candidature.id)
              .pipe(catchError(() => of(null)))
          )
        )
          .subscribe(matches => {
            this.candidatures = avecId.map((candidature, index) => ({
              ...candidature,
              id: candidature.id,
              match: matches[index],
              selected: false
            }));
            this.offres = Array.from(
              new Set(this.candidatures.map(candidature => candidature.offreTitre))
            ).sort((a, b) => a.localeCompare(b));
            this.appliquerFiltres();

            // Voir dashboard.ts : "chargement" doit passer à false dans le
            // même callback synchrone que detectChanges(), pas dans un
            // .pipe(finalize(...)) séparé qui s'exécute après.
            this.chargement = false;
            this.cdr.detectChanges();
          });
      });
  }

  appliquerFiltres(reinitialiserPage = true): void {
    const rechercheNormalisee = this.recherche.trim().toLocaleLowerCase('fr-FR');

    let resultat = this.candidatures.filter(candidature => {
      const correspondRecherche =
        !rechercheNormalisee ||
        candidature.candidatNom.toLocaleLowerCase('fr-FR').includes(rechercheNormalisee) ||
        candidature.offreTitre.toLocaleLowerCase('fr-FR').includes(rechercheNormalisee);

      const correspondNiveau =
        !this.niveauFiltre || candidature.match?.level === this.niveauFiltre;

      const correspondOffre =
        !this.offreFiltre || candidature.offreTitre === this.offreFiltre;

      return correspondRecherche && correspondNiveau && correspondOffre;
    });

    resultat = [...resultat].sort((a, b) => {
      if (this.tri === 'score-asc') {
        return (a.match?.score ?? -1) - (b.match?.score ?? -1);
      }
      if (this.tri === 'date-desc') {
        return (b.date ?? '').localeCompare(a.date ?? '');
      }
      return (b.match?.score ?? -1) - (a.match?.score ?? -1);
    });

    this.candidaturesFiltrees = resultat;
    this.totalPages = Math.max(1, Math.ceil(resultat.length / this.pageSize));

    if (reinitialiserPage) {
      this.page = 1;
    } else if (this.page > this.totalPages) {
      this.page = this.totalPages;
    }

    this.appliquerPagination();
  }

  appliquerPagination(): void {
    const debut = (this.page - 1) * this.pageSize;
    this.candidaturesPage = this.candidaturesFiltrees.slice(debut, debut + this.pageSize);
  }

  changerPage(page: number): void {
    if (page < 1 || page > this.totalPages) {
      return;
    }

    this.page = page;
    this.appliquerPagination();
  }

  exporterCsv(): void {
    const entetes = ['Candidat', 'Email', 'Offre', 'Statut', 'Score', 'Niveau', 'Competences manquantes'];

    const lignes = this.candidaturesFiltrees.map(candidature => [
      candidature.candidatNom,
      candidature.candidatEmail,
      candidature.offreTitre,
      candidature.statut,
      candidature.match ? String(candidature.match.score) : '',
      candidature.match ? this.labelNiveau(candidature.match.level) : '',
      candidature.match ? candidature.match.missingSkills.join('; ') : ''
    ]);

    const echapper = (valeur: string): string => `"${valeur.replace(/"/g, '""')}"`;

    const contenu = [entetes, ...lignes]
      .map(ligne => ligne.map(echapper).join(','))
      .join('\r\n');

    const blob = new Blob(['﻿' + contenu], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = `analyse-ia-${new Date().toISOString().slice(0, 10)}.csv`;
    lien.click();
    URL.revokeObjectURL(url);
  }

  labelNiveau(niveau: NiveauMatch | undefined): string {
    return niveau ? (LABELS_NIVEAU_MATCH[niveau] ?? niveau) : '—';
  }

  labelStatut(statut: StatutCandidature): string {
    return LABELS_STATUT[statut] ?? statut;
  }

  scoreMoyen(): number {
    const avecScore = this.candidatures.filter(candidature => candidature.match);

    if (avecScore.length === 0) {
      return 0;
    }

    const total = avecScore.reduce(
      (somme, candidature) => somme + (candidature.match?.score ?? 0),
      0
    );

    return Math.round(total / avecScore.length);
  }

  nombreBonsProfils(): number {
    return this.candidatures.filter(
      candidature =>
        candidature.match?.level === 'EXCELLENT' ||
        candidature.match?.level === 'TRES_BON'
    ).length;
  }

  nombreSousCinquante(): number {
    return this.candidatures.filter(
      candidature =>
        candidature.match != null &&
        candidature.match.score < 50
    ).length;
  }

  /**
   * Évolutions et mini-sparklines des 4 cartes KPI : calculées à partir des
   * dates réelles des candidatures (regroupement par mois sur les 6 derniers
   * mois), jamais de valeurs fabriquées.
   *
   * `effectifs` = nombre de candidatures réellement reçues chaque mois. Il
   * sert à valider la comparaison : si le mois courant ou le mois précédent
   * n'a aucune candidature réelle, il n'existe aucune base fiable pour un
   * pourcentage (ex. un mois vide donnerait un faux "-100 %" alors qu'il n'y
   * a simplement pas eu de nouvelle candidature ce mois-ci). Dans ce cas le
   * badge est masqué (pct = null) plutôt que d'afficher une valeur trompeuse.
   */
  get evolutionCandidatures(): EvolutionKpi {
    const groupes = this.groupesParMois(this.moisRecents(6));
    const effectifs = groupes.map(groupe => groupe.length);
    return this.calculerEvolution(effectifs, effectifs);
  }

  get evolutionScoreMoyen(): EvolutionKpi {
    const groupes = this.groupesParMois(this.moisRecents(6));
    const effectifs = groupes.map(groupe => groupe.filter(candidature => candidature.match).length);
    const moyennes = groupes.map(groupe => {
      const avecScore = groupe.filter(candidature => candidature.match);
      if (avecScore.length === 0) {
        return 0;
      }
      const total = avecScore.reduce((somme, candidature) => somme + (candidature.match?.score ?? 0), 0);
      return Math.round(total / avecScore.length);
    });
    return this.calculerEvolution(moyennes, effectifs);
  }

  get evolutionBonsProfils(): EvolutionKpi {
    const groupes = this.groupesParMois(this.moisRecents(6));
    const effectifs = groupes.map(groupe => groupe.length);
    const counts = groupes.map(
      groupe => groupe.filter(
        candidature => candidature.match?.level === 'EXCELLENT' || candidature.match?.level === 'TRES_BON'
      ).length
    );
    return this.calculerEvolution(counts, effectifs);
  }

  get evolutionSousCinquante(): EvolutionKpi {
    const groupes = this.groupesParMois(this.moisRecents(6));
    const effectifs = groupes.map(groupe => groupe.length);
    const counts = groupes.map(
      groupe => groupe.filter(candidature => candidature.match != null && candidature.match.score < 50).length
    );
    return this.calculerEvolution(counts, effectifs);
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

  private groupesParMois(mois: Array<{ key: string; label: string }>): CandidatureAnalyse[][] {
    const groupes: CandidatureAnalyse[][] = mois.map(() => []);
    const cles = mois.map(m => m.key);

    this.candidatures.forEach(candidature => {
      if (!candidature.date) {
        return;
      }

      const date = new Date(candidature.date);

      if (Number.isNaN(date.getTime())) {
        return;
      }

      const cle = `${date.getFullYear()}-${date.getMonth()}`;
      const index = cles.indexOf(cle);

      if (index >= 0) {
        groupes[index].push(candidature);
      }
    });

    return groupes;
  }

  private calculerEvolution(valeurs: number[], effectifs: number[]): EvolutionKpi {
    const points = this.mineSparkline(valeurs);
    const dernierEffectif = effectifs[effectifs.length - 1] ?? 0;
    const precedentEffectif = effectifs[effectifs.length - 2] ?? 0;

    // Aucune candidature réelle sur le mois courant ou sur le mois de
    // comparaison : pas d'évolution fiable à afficher (voir commentaire
    // au-dessus des getters evolutionX).
    if (dernierEffectif === 0 || precedentEffectif === 0) {
      return {
        pct: null,
        direction: dernierEffectif > 0 && precedentEffectif === 0 ? 'up' : 'flat',
        points
      };
    }

    const dernier = valeurs[valeurs.length - 1] ?? 0;
    const precedent = valeurs[valeurs.length - 2] ?? 0;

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

  private mineSparkline(valeurs: number[]): string {
    const max = Math.max(1, ...valeurs);
    const n = valeurs.length;
    const stepX = n > 1 ? 56 / (n - 1) : 0;

    return valeurs
      .map((valeur, index) => `${(index * stepX).toFixed(1)},${(20 - (valeur / max) * 18).toFixed(1)}`)
      .join(' ');
  }

  missingSkillsVisibles(candidature: CandidatureAnalyse): string[] {
    return candidature.match?.missingSkills?.slice(0, 3) ?? [];
  }

  missingSkillsRestantes(candidature: CandidatureAnalyse): number {
    return Math.max(0, (candidature.match?.missingSkills?.length ?? 0) - 3);
  }

  initiales(candidature: CandidatureAnalyse): string {
    const parties = candidature.candidatNom
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(partie => partie[0]);

    return parties.join('').toLocaleUpperCase('fr-FR') || 'CD';
  }

  avatarClasse(candidature: CandidatureAnalyse): string {
    let hash = 0;
    const cle = candidature.candidatEmail || candidature.candidatNom;

    for (let i = 0; i < cle.length; i++) {
      hash = (hash * 31 + cle.charCodeAt(i)) % AVATAR_CLASSES.length;
    }

    return AVATAR_CLASSES[Math.abs(hash)];
  }

  toutSelectionne(): boolean {
    return this.candidaturesPage.length > 0 &&
      this.candidaturesPage.every(candidature => candidature.selected);
  }

  toggleTout(event: Event): void {
    const coche = (event.target as HTMLInputElement).checked;
    this.candidaturesPage.forEach(candidature => (candidature.selected = coche));
  }

  statutsDisponibles(candidature: CandidatureAnalyse): StatutCandidature[] {
    return this.statutsListe.filter(statut => statut !== candidature.statut);
  }

  toggleMenu(candidature: CandidatureAnalyse, event: Event): void {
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

  changerStatut(candidature: CandidatureAnalyse, statut: StatutCandidature): void {
    this.menuOuvertId = null;

    this.candidatureService.modifierStatut(candidature.id, statut).subscribe({
      next: () => {
        candidature.statut = statut;
        this.message = { type: 'success', text: `Statut de ${candidature.candidatNom} mis à jour : ${this.labelStatut(statut)}.` };
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = { type: 'error', text: 'Impossible de mettre à jour le statut pour le moment.' };
        this.cdr.detectChanges();
      }
    });
  }

  supprimerCandidature(candidature: CandidatureAnalyse): void {
    this.menuOuvertId = null;

    this.candidatureService.supprimer(candidature.id).subscribe({
      next: () => {
        this.candidatures = this.candidatures.filter(item => item.id !== candidature.id);
        this.appliquerFiltres(false);
        this.message = { type: 'success', text: `Candidature de ${candidature.candidatNom} supprimée.` };
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = { type: 'error', text: 'Impossible de supprimer cette candidature pour le moment.' };
        this.cdr.detectChanges();
      }
    });
  }
}

import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { finalize, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { TestTechniqueService } from '../../../core/services/test-technique.service';
import {
  Badge,
  CategorieTest,
  CategorieTestInfo,
  ClassementEntry,
  Correction,
  HistoriqueResultat,
  NiveauInfo,
  NiveauTest,
  QuestionQuiz,
  ResultatTest
} from '../../../shared/models/test-technique.model';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { LoadingSpinner } from '../../../shared/components/loading-spinner/loading-spinner';

type VueTest = 'CATEGORIES' | 'NIVEAU' | 'QUIZ' | 'RESULTAT' | 'CLASSEMENT';

interface ConfettiPiece {
  left: number;
  delay: number;
  duree: number;
  rotation: number;
  couleur: string;
  taille: number;
}

const PALETTE_CONFETTIS = ['#2563eb', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
const SECONDES_PAR_QUESTION_AFFICHAGE = 45;

/**
 * Candidat > Tests techniques. Vrai quiz avec banque de questions et
 * correction serveur (TestTechniqueController/Service) : niveaux de
 * difficulté, minuteur, badges de progression, classement et certificat PDF
 * viennent tous de données réellement calculées côté backend — cette page
 * ne fait qu'afficher et animer, elle n'invente jamais de score ou de statut.
 */
@Component({
  selector: 'app-candidat-tests-techniques',
  standalone: true,
  imports: [CommonModule, PageHeader, StatCard, EmptyState, LoadingSpinner],
  templateUrl: './candidat-tests-techniques.html',
  styleUrl: './candidat-tests-techniques.css'
})
export class CandidatTestsTechniques implements OnInit, OnDestroy {
  private readonly testTechniqueService = inject(TestTechniqueService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  vue: VueTest = 'CATEGORIES';

  categories: CategorieTestInfo[] = [];
  historique: HistoriqueResultat[] = [];
  badges: Badge[] = [];
  chargement = false;
  erreur: string | null = null;

  categorieSelectionnee: CategorieTestInfo | null = null;

  categorieActive: CategorieTest | null = null;
  niveauActif: NiveauTest | null = null;
  labelActif = '';
  questions: QuestionQuiz[] = [];
  reponses: Map<number, number> = new Map();
  envoiEnCours = false;

  tempsRestant = 0;
  dureeInitiale = 0;
  private minuteurId: ReturnType<typeof setInterval> | null = null;

  resultat: ResultatTest | null = null;
  confettis: ConfettiPiece[] = [];

  classementActif: ClassementEntry[] = [];
  classementLabel = '';
  classementChargement = false;
  certificatEnCours = false;

  ngOnInit(): void {
    this.charger();
  }

  ngOnDestroy(): void {
    this.arreterMinuteur();
  }

  charger(): void {
    this.chargement = true;
    this.erreur = null;

    this.testTechniqueService.getCategories()
      .pipe(
        catchError(() => {
          this.erreur = 'Impossible de charger les catégories de test.';
          return of([] as CategorieTestInfo[]);
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(categories => {
        this.categories = categories;
      });

    this.testTechniqueService.getHistorique()
      .pipe(
        catchError(() => of([] as HistoriqueResultat[])),
        finalize(() => this.changeDetector.detectChanges())
      )
      .subscribe(historique => {
        this.historique = historique;
      });

    this.testTechniqueService.getBadges()
      .pipe(
        catchError(() => of([] as Badge[])),
        finalize(() => this.changeDetector.detectChanges())
      )
      .subscribe(badges => {
        this.badges = badges;
      });
  }

  choisirCategorie(categorie: CategorieTestInfo): void {
    this.categorieSelectionnee = categorie;
    this.vue = 'NIVEAU';
  }

  demarrer(niveau: NiveauInfo): void {
    if (!this.categorieSelectionnee || this.chargement || niveau.nombreQuestions === 0) {
      return;
    }

    this.chargement = true;
    this.erreur = null;

    this.testTechniqueService.demarrerTest(this.categorieSelectionnee.categorie, niveau.niveau)
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: reponse => {
          this.categorieActive = reponse.categorie;
          this.niveauActif = reponse.niveau;
          this.labelActif = reponse.label;
          this.questions = reponse.questions;
          this.reponses = new Map();
          this.resultat = null;
          this.confettis = [];
          this.vue = 'QUIZ';
          this.demarrerMinuteur(reponse.dureeSecondes);
        },
        error: (erreur: HttpErrorResponse) => {
          this.erreur = erreur.error?.message ?? 'Impossible de démarrer ce test pour le moment.';
        }
      });
  }

  private demarrerMinuteur(dureeSecondes: number): void {
    this.arreterMinuteur();
    this.dureeInitiale = dureeSecondes || this.questions.length * SECONDES_PAR_QUESTION_AFFICHAGE;
    this.tempsRestant = this.dureeInitiale;

    this.minuteurId = setInterval(() => {
      this.tempsRestant -= 1;
      if (this.tempsRestant <= 0) {
        this.tempsRestant = 0;
        this.arreterMinuteur();
        this.soumettre(true);
      }
      this.changeDetector.detectChanges();
    }, 1000);
  }

  private arreterMinuteur(): void {
    if (this.minuteurId !== null) {
      clearInterval(this.minuteurId);
      this.minuteurId = null;
    }
  }

  get tempsFormate(): string {
    const minutes = Math.floor(this.tempsRestant / 60);
    const secondes = this.tempsRestant % 60;
    return `${minutes}:${secondes.toString().padStart(2, '0')}`;
  }

  get tempsCritique(): boolean {
    return this.dureeInitiale > 0 && this.tempsRestant <= Math.min(30, this.dureeInitiale * 0.2);
  }

  choisir(questionId: number, indexOption: number): void {
    if (this.envoiEnCours) {
      return;
    }
    this.reponses.set(questionId, indexOption);
  }

  estChoisi(questionId: number, indexOption: number): boolean {
    return this.reponses.get(questionId) === indexOption;
  }

  get nombreReponses(): number {
    return this.reponses.size;
  }

  get quizComplet(): boolean {
    return this.questions.length > 0 && this.nombreReponses === this.questions.length;
  }

  soumettre(force = false): void {
    if (!this.categorieActive || !this.niveauActif || this.envoiEnCours) {
      return;
    }
    if (!force && !this.quizComplet) {
      return;
    }

    this.arreterMinuteur();
    this.envoiEnCours = true;
    this.erreur = null;

    const payload = {
      categorie: this.categorieActive,
      niveau: this.niveauActif,
      reponses: this.questions.map(question => ({
        questionId: question.id,
        indexChoisi: this.reponses.get(question.id) ?? null
      }))
    };

    this.testTechniqueService.soumettreTest(payload)
      .pipe(
        finalize(() => {
          this.envoiEnCours = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: resultat => {
          this.resultat = resultat;
          this.vue = 'RESULTAT';
          this.confettis = resultat.reussite ? this.genererConfettis() : [];
          this.charger();
        },
        error: (erreur: HttpErrorResponse) => {
          this.erreur = erreur.error?.message ?? "Impossible d'envoyer vos réponses pour le moment.";
        }
      });
  }

  private genererConfettis(): ConfettiPiece[] {
    return Array.from({ length: 32 }, () => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      duree: 2.2 + Math.random() * 1.2,
      rotation: Math.random() * 360,
      couleur: PALETTE_CONFETTIS[Math.floor(Math.random() * PALETTE_CONFETTIS.length)],
      taille: 6 + Math.random() * 6
    }));
  }

  retourCategories(): void {
    this.arreterMinuteur();
    this.vue = 'CATEGORIES';
    this.categorieSelectionnee = null;
    this.categorieActive = null;
    this.niveauActif = null;
    this.questions = [];
    this.reponses = new Map();
    this.resultat = null;
    this.confettis = [];
  }

  retourNiveaux(): void {
    this.vue = 'NIVEAU';
  }

  refaireTest(): void {
    const niveau = this.categorieSelectionnee?.niveaux.find(item => item.niveau === this.niveauActif);
    if (this.categorieSelectionnee && niveau) {
      this.demarrer(niveau);
    } else {
      this.retourCategories();
    }
  }

  voirClassement(categorie: CategorieTest, label: string): void {
    this.classementLabel = label;
    this.classementChargement = true;
    this.vue = 'CLASSEMENT';

    this.testTechniqueService.getClassement(categorie)
      .pipe(
        catchError(() => {
          this.erreur = 'Impossible de charger le classement.';
          return of([] as ClassementEntry[]);
        }),
        finalize(() => {
          this.classementChargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(classement => {
        this.classementActif = classement;
      });
  }

  telechargerCertificat(categorie: CategorieTest): void {
    if (this.certificatEnCours) {
      return;
    }
    this.certificatEnCours = true;
    this.erreur = null;

    this.testTechniqueService.telechargerCertificat(categorie)
      .pipe(
        finalize(() => {
          this.certificatEnCours = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: blob => {
          const url = window.URL.createObjectURL(blob);
          const lien = document.createElement('a');
          lien.href = url;
          lien.download = `certificat-${categorie.toLowerCase()}.pdf`;
          lien.click();
          window.URL.revokeObjectURL(url);
        },
        error: () => {
          this.erreur = 'Impossible de générer le certificat pour le moment.';
        }
      });
  }

  optionClasses(correction: Correction, indexOption: number): string {
    if (indexOption === correction.indexCorrect) {
      return 'option-corrigee option-bonne';
    }
    if (indexOption === correction.indexChoisi) {
      return 'option-corrigee option-mauvaise';
    }
    return 'option-corrigee';
  }

  get totalCategories(): number {
    return this.categories.length;
  }

  get categoriesReussies(): number {
    return this.categories.filter(categorie => (categorie.meilleurScore ?? 0) >= 70).length;
  }

  get scoreMoyenGlobal(): string {
    const scores = this.categories
      .map(categorie => categorie.meilleurScore)
      .filter((score): score is number => score !== null);
    if (scores.length === 0) {
      return '—';
    }
    const moyenne = scores.reduce((somme, score) => somme + score, 0) / scores.length;
    return `${Math.round(moyenne)}%`;
  }

  get testsPasses(): number {
    return this.historique.length;
  }

  get badgesObtenus(): number {
    return this.badges.filter(badge => badge.obtenu).length;
  }

  dateFormatee(date: string | null): string {
    if (!date) {
      return 'Jamais passé';
    }
    const valeur = new Date(date);
    if (Number.isNaN(valeur.getTime())) {
      return 'Jamais passé';
    }
    return valeur.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  readonly trackByCategorie = (_index: number, categorie: CategorieTestInfo): string => categorie.categorie;
  readonly trackByNiveau = (_index: number, niveau: NiveauInfo): string => niveau.niveau;
  readonly trackByQuestion = (_index: number, question: QuestionQuiz): number => question.id;
  readonly trackByHistorique = (_index: number, resultat: HistoriqueResultat): number => resultat.id;
  readonly trackByOption = (index: number): number => index;
  readonly trackByBadge = (_index: number, badge: Badge): string => badge.code;
  readonly trackByClassement = (_index: number, entree: ClassementEntry): number => entree.rang;
  readonly trackByConfetti = (index: number): number => index;
}

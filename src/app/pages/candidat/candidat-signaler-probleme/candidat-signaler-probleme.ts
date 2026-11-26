import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { SignalementService } from '../../../core/services/signalement.service';
import {
  CategorieSignalement,
  Signalement,
  SignalementPayload,
  StatutSignalement
} from '../../../shared/models/signalement.model';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';

const CATEGORIE_LABELS: Record<CategorieSignalement, string> = {
  BUG: 'Bug / erreur technique',
  CONTENU_INAPPROPRIE: 'Contenu inapproprié',
  PROBLEME_TECHNIQUE: 'Problème de performance',
  SUGGESTION: "Suggestion d'amélioration",
  AUTRE: 'Autre'
};

const STATUT_LABELS: Record<StatutSignalement, string> = {
  NOUVEAU: 'Nouveau',
  EN_COURS: 'En cours',
  RESOLU: 'Résolu'
};

const FORMULAIRE_VIDE: SignalementPayload = {
  categorie: 'BUG',
  sujet: '',
  description: '',
  pageConcernee: ''
};

/**
 * Page "Signaler un problème" côté candidat. Envoie réellement le
 * signalement au backend (persistance en base, /api/signalements) et
 * affiche l'historique réel des signalements déjà envoyés par ce candidat,
 * sans jamais simuler une prise en charge par une équipe support qui
 * n'existe pas encore dans ce projet.
 */
@Component({
  selector: 'app-candidat-signaler-probleme',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageHeader,
    StatCard,
    EmptyState
  ],
  templateUrl: './candidat-signaler-probleme.html',
  styleUrl: './candidat-signaler-probleme.css'
})
export class CandidatSignalerProbleme implements OnInit {
  private readonly signalementService = inject(SignalementService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly categories: { value: CategorieSignalement; label: string }[] = [
    { value: 'BUG', label: CATEGORIE_LABELS.BUG },
    { value: 'PROBLEME_TECHNIQUE', label: CATEGORIE_LABELS.PROBLEME_TECHNIQUE },
    { value: 'CONTENU_INAPPROPRIE', label: CATEGORIE_LABELS.CONTENU_INAPPROPRIE },
    { value: 'SUGGESTION', label: CATEGORIE_LABELS.SUGGESTION },
    { value: 'AUTRE', label: CATEGORIE_LABELS.AUTRE }
  ];

  mesSignalements: Signalement[] = [];
  chargement = false;
  erreur: string | null = null;

  signalementForm: SignalementPayload = { ...FORMULAIRE_VIDE };
  envoiEnCours = false;
  confirmationVisible = false;

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.chargement = true;
    this.erreur = null;

    this.signalementService.getMesSignalements()
      .pipe(
        catchError(() => {
          this.erreur = 'Impossible de charger vos signalements.';
          return of([] as Signalement[]);
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(signalements => {
        this.mesSignalements = signalements;
      });
  }

  envoyerSignalement(): void {
    const sujet = this.signalementForm.sujet.trim();
    const description = this.signalementForm.description.trim();

    if (!sujet || !description || this.envoiEnCours) {
      return;
    }

    this.envoiEnCours = true;
    this.confirmationVisible = false;

    this.signalementService.creer({
      ...this.signalementForm,
      sujet,
      description,
      pageConcernee: this.signalementForm.pageConcernee?.trim() || null
    })
      .pipe(
        finalize(() => {
          this.envoiEnCours = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: signalement => {
          this.mesSignalements = [signalement, ...this.mesSignalements];
          this.signalementForm = { ...FORMULAIRE_VIDE };
          this.confirmationVisible = true;
        },
        error: () => {
          this.erreur = "Impossible d'envoyer votre signalement pour le moment.";
        }
      });
  }

  get totalSignalements(): number {
    return this.mesSignalements.length;
  }

  get signalementsEnCours(): number {
    return this.mesSignalements.filter(signalement => signalement.statut === 'EN_COURS').length;
  }

  get signalementsResolus(): number {
    return this.mesSignalements.filter(signalement => signalement.statut === 'RESOLU').length;
  }

  categorieLabel(categorie: CategorieSignalement): string {
    return CATEGORIE_LABELS[categorie] ?? categorie;
  }

  statutLabel(statut: StatutSignalement | undefined): string {
    return statut ? STATUT_LABELS[statut] ?? statut : STATUT_LABELS.NOUVEAU;
  }

  statutClass(statut: StatutSignalement | undefined): string {
    return (statut ?? 'NOUVEAU').toLocaleLowerCase('fr-FR');
  }

  dateFormatee(date: string | null | undefined): string {
    if (!date) {
      return 'Date inconnue';
    }

    const valeur = new Date(date);

    if (Number.isNaN(valeur.getTime())) {
      return 'Date inconnue';
    }

    return valeur.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  readonly trackBySignalement = (index: number, signalement: Signalement): number | string =>
    signalement.id ?? index;
}

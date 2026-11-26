import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { ManagerDecisionService } from '../../../core/services/manager-decision.service';
import { CandidatureService } from '../../../core/services/candidature.service';
import {
  DecisionHistorique,
  EntretienResume,
  FileAttenteItem,
  StatutDecision
} from '../../../shared/models/manager-decision.model';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { LoadingSpinner } from '../../../shared/components/loading-spinner/loading-spinner';
import { ConfirmationModal } from '../../../shared/components/confirmation-modal/confirmation-modal';

type VueDecisions = 'file' | 'historique';

type FileAttenteItemView = FileAttenteItem & {
  commentaire: string;
  enCours: boolean;
};

interface DecisionEnAttente {
  item: FileAttenteItemView;
  statut: StatutDecision;
}

/**
 * Fonctionnalité "Décisions manager" (dernière section restée en
 * "bientôt disponible") : le manager y traite la file des candidatures
 * en ENTRETIEN, avec le contexte réel de l'entretien (date, notes du
 * recruteur) et le score de matching calculé côté backend — rien n'est
 * inventé ici, la page n'affiche que ce que ManagerDecisionService renvoie.
 * La décision (Accepté/Refusé + commentaire facultatif) est confirmée via
 * une modale avant envoi, puis déplace la candidature vers l'historique.
 */
@Component({
  selector: 'app-manager-decisions',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageHeader,
    StatCard,
    EmptyState,
    LoadingSpinner,
    ConfirmationModal
  ],
  templateUrl: './manager-decisions.html',
  styleUrl: './manager-decisions.css'
})
export class ManagerDecisions implements OnInit {

  private readonly managerDecisionService = inject(ManagerDecisionService);
  private readonly candidatureService = inject(CandidatureService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  itemsFileAttente: FileAttenteItemView[] = [];
  historique: DecisionHistorique[] = [];

  activeTab: VueDecisions = 'file';
  chargement = false;
  pendingDecision: DecisionEnAttente | null = null;
  telechargementEnCoursId: number | null = null;

  message: { text: string; type: 'success' | 'error' | 'info' } | null = null;

  ngOnInit(): void {
    this.chargerDonnees();
  }

  chargerDonnees(): void {
    this.chargement = true;
    this.message = null;

    forkJoin({
      fileAttente: this.managerDecisionService.getFileAttente().pipe(
        catchError(erreur => {
          console.error(erreur);
          this.message = {
            text: "Impossible de charger la file d'attente des décisions",
            type: 'error'
          };
          return of([] as FileAttenteItem[]);
        })
      ),
      historique: this.managerDecisionService.getHistorique().pipe(
        catchError(erreur => {
          console.error(erreur);
          return of([] as DecisionHistorique[]);
        })
      )
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ fileAttente, historique }) => {
        this.itemsFileAttente = fileAttente.map(item => ({
          ...item,
          commentaire: '',
          enCours: false
        }));
        this.historique = historique;
      });
  }

  actualiser(): void {
    this.chargerDonnees();
  }

  basculerVue(vue: VueDecisions): void {
    this.activeTab = vue;
  }

  demanderDecision(item: FileAttenteItemView, statut: StatutDecision): void {
    this.pendingDecision = { item, statut };
  }

  annulerDecision(): void {
    this.pendingDecision = null;
  }

  confirmerDecision(): void {
    if (!this.pendingDecision) {
      return;
    }

    const { item, statut } = this.pendingDecision;
    this.pendingDecision = null;
    item.enCours = true;
    this.message = null;

    const commentaire = item.commentaire.trim() || null;

    this.managerDecisionService.prendreDecision(item.candidatureId, {
      statut,
      commentaire
    })
      .pipe(
        catchError((erreur: HttpErrorResponse) => {
          console.error(erreur);
          item.enCours = false;
          this.message = {
            text: erreur.error?.message ?? 'Erreur lors de l\'enregistrement de la décision',
            type: 'error'
          };
          return of(null);
        }),
        finalize(() => this.changeDetector.detectChanges())
      )
      .subscribe(resultat => {
        if (!resultat) {
          return;
        }

        this.itemsFileAttente = this.itemsFileAttente.filter(
          candidat => candidat.candidatureId !== item.candidatureId
        );
        this.historique = [resultat, ...this.historique];
        this.message = {
          text: `Décision enregistrée pour ${item.candidatNom}`,
          type: 'success'
        };
      });
  }

  /**
   * Téléchargement de la lettre d'offre PDF pour une entrée acceptée de
   * l'historique (voir CandidatureController côté backend).
   */
  telechargerLettreOffre(entree: DecisionHistorique): void {
    if (typeof entree.candidatureId !== 'number') {
      return;
    }

    this.telechargementEnCoursId = entree.candidatureId;

    this.candidatureService.telechargerLettreOffre(entree.candidatureId)
      .pipe(
        finalize(() => {
          this.telechargementEnCoursId = null;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          const lien = document.createElement('a');
          lien.href = url;
          lien.download = `lettre-offre-${entree.candidatureId}.pdf`;
          lien.click();
          window.URL.revokeObjectURL(url);
        },
        error: () => {
          this.message = {
            text: "Impossible de télécharger la lettre d'offre",
            type: 'error'
          };
        }
      });
  }

  get totalEnAttente(): number {
    return this.itemsFileAttente.length;
  }

  get totalDecisions(): number {
    return this.historique.length;
  }

  get totalAcceptees(): number {
    return this.historique.filter(entree => entree.statut === 'ACCEPTEE').length;
  }

  get totalRefusees(): number {
    return this.historique.filter(entree => entree.statut === 'REFUSEE').length;
  }

  get tauxAcceptation(): number {
    if (this.historique.length === 0) {
      return 0;
    }

    return Math.round((this.totalAcceptees / this.historique.length) * 100);
  }

  get confirmationTitle(): string {
    if (!this.pendingDecision) {
      return 'Confirmation';
    }

    return this.pendingDecision.statut === 'ACCEPTEE'
      ? "Confirmer l'acceptation"
      : 'Confirmer le refus';
  }

  get confirmationMessage(): string {
    if (!this.pendingDecision) {
      return '';
    }

    const { item, statut } = this.pendingDecision;
    const action = statut === 'ACCEPTEE'
      ? 'accepter le recrutement de'
      : 'refuser la candidature de';

    return `Vous êtes sur le point de ${action} ${item.candidatNom} pour l'offre "${item.offreTitre}". Cette décision sera notifiée au candidat.`;
  }

  get confirmationLabel(): string {
    return this.pendingDecision?.statut === 'ACCEPTEE' ? 'Accepter' : 'Refuser';
  }

  dernierEntretien(item: FileAttenteItemView): EntretienResume | null {
    return item.entretiens.length > 0 ? item.entretiens[0] : null;
  }

  scoreLabel(score: number | null): string {
    return score === null ? 'N/A' : `${Math.round(score)}%`;
  }

  scoreTone(score: number | null): 'neutral' | 'success' | 'warning' | 'danger' {
    if (score === null) {
      return 'neutral';
    }

    if (score >= 80) {
      return 'success';
    }

    if (score >= 60) {
      return 'warning';
    }

    return 'danger';
  }

  statutLabel(statut: string): string {
    return statut === 'ACCEPTEE' ? 'Acceptée' : 'Refusée';
  }

  formatDate(value: string | null): string {
    if (!value) {
      return 'Date non renseignée';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  formatDateHeure(value: string | null): string {
    if (!value) {
      return 'Date non renseignée';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return `${date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })} à ${date.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit'
    })}`;
  }

  initiales(nom: string): string {
    return nom
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(partie => partie[0])
      .join('')
      .toLocaleUpperCase('fr-FR') || 'CD';
  }

  readonly trackByItem = (index: number, item: FileAttenteItemView): number =>
    item.candidatureId ?? index;

  readonly trackByHistorique = (index: number, entree: DecisionHistorique): string =>
    `${entree.candidatureId}-${entree.dateDecision ?? index}`;

  readonly trackByEntretien = (index: number, entretien: EntretienResume): number =>
    entretien.id ?? index;
}

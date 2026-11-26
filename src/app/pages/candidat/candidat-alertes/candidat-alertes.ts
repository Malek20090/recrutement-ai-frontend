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

import { AlerteEmploiService } from '../../../core/services/alerte-emploi.service';
import { AlerteEmploi, AlerteEmploiPayload, FrequenceAlerte } from '../../../shared/models/alerte-emploi.model';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { ConfirmationModal } from '../../../shared/components/confirmation-modal/confirmation-modal';

const FREQUENCE_LABELS: Record<FrequenceAlerte, string> = {
  IMMEDIATE: 'Immédiate',
  QUOTIDIENNE: 'Quotidienne',
  HEBDOMADAIRE: 'Hebdomadaire'
};

const FORMULAIRE_VIDE: AlerteEmploiPayload = {
  motCle: null,
  localisation: null,
  typeContrat: null,
  teletravail: false,
  frequence: 'QUOTIDIENNE'
};

/**
 * Page de gestion des alertes emploi du candidat (liste + création +
 * suppression). S'appuie sur l'infrastructure déjà en place côté backend
 * (AlerteEmploiController/Service, persistance réelle en base) et sur le
 * même AlerteEmploiService/formulaire déjà utilisés dans le widget "Recevez
 * des offres similaires" de la page détail d'offre — cette page permet en
 * plus de consulter et supprimer les alertes déjà créées.
 */
@Component({
  selector: 'app-candidat-alertes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageHeader,
    StatCard,
    EmptyState,
    ConfirmationModal
  ],
  templateUrl: './candidat-alertes.html',
  styleUrl: './candidat-alertes.css'
})
export class CandidatAlertes implements OnInit {
  private readonly alerteEmploiService = inject(AlerteEmploiService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  alertes: AlerteEmploi[] = [];

  chargement = false;
  erreur: string | null = null;

  formulaireOuvert = false;
  alerteForm: AlerteEmploiPayload = { ...FORMULAIRE_VIDE };
  envoiEnCours = false;

  alerteASupprimer: AlerteEmploi | null = null;
  suppressionEnCours = false;

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.chargement = true;
    this.erreur = null;

    this.alerteEmploiService.getMesAlertes()
      .pipe(
        catchError(() => {
          this.erreur = 'Impossible de charger vos alertes emploi.';
          return of([] as AlerteEmploi[]);
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(alertes => {
        this.alertes = alertes;
      });
  }

  basculerFormulaire(): void {
    this.formulaireOuvert = !this.formulaireOuvert;

    if (this.formulaireOuvert) {
      this.alerteForm = { ...FORMULAIRE_VIDE };
    }
  }

  definirFrequence(frequence: FrequenceAlerte): void {
    this.alerteForm = { ...this.alerteForm, frequence };
  }

  creerAlerte(): void {
    if (this.envoiEnCours) {
      return;
    }

    this.envoiEnCours = true;

    this.alerteEmploiService.creer(this.alerteForm)
      .pipe(
        finalize(() => {
          this.envoiEnCours = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: alerte => {
          this.alertes = [alerte, ...this.alertes];
          this.formulaireOuvert = false;
        },
        error: () => {
          this.erreur = "Impossible de créer l'alerte pour le moment.";
        }
      });
  }

  demanderSuppression(alerte: AlerteEmploi): void {
    this.alerteASupprimer = alerte;
  }

  annulerSuppression(): void {
    if (this.suppressionEnCours) {
      return;
    }

    this.alerteASupprimer = null;
  }

  confirmerSuppression(): void {
    const alerte = this.alerteASupprimer;

    if (!alerte || typeof alerte.id !== 'number' || this.suppressionEnCours) {
      return;
    }

    this.suppressionEnCours = true;

    this.alerteEmploiService.supprimer(alerte.id)
      .pipe(
        finalize(() => {
          this.suppressionEnCours = false;
          this.alerteASupprimer = null;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.alertes = this.alertes.filter(item => item.id !== alerte.id);
        },
        error: () => {
          this.erreur = "Erreur lors de la suppression de l'alerte.";
        }
      });
  }

  get messageConfirmationSuppression(): string {
    const alerte = this.alerteASupprimer;

    return alerte
      ? `Supprimer l'alerte « ${this.resumeAlerte(alerte)} » ? Vous ne recevrez plus de notifications pour ces critères.`
      : '';
  }

  get totalAlertes(): number {
    return this.alertes.length;
  }

  get alertesImmediates(): number {
    return this.alertes.filter(alerte => alerte.frequence === 'IMMEDIATE').length;
  }

  get alertesProgrammees(): number {
    return this.alertes.filter(alerte => alerte.frequence !== 'IMMEDIATE').length;
  }

  get alertesTeletravail(): number {
    return this.alertes.filter(alerte => alerte.teletravail).length;
  }

  frequenceLabel(frequence: FrequenceAlerte): string {
    return FREQUENCE_LABELS[frequence] ?? frequence;
  }

  frequenceClass(frequence: FrequenceAlerte): string {
    return frequence.toLocaleLowerCase('fr-FR');
  }

  resumeAlerte(alerte: AlerteEmploi): string {
    const criteres = [alerte.motCle, alerte.localisation, alerte.typeContrat].filter(Boolean);

    return criteres.length > 0 ? criteres.join(' · ') : 'Toutes les offres';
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

  readonly trackByAlerte = (index: number, alerte: AlerteEmploi): number | string =>
    alerte.id ?? index;
}

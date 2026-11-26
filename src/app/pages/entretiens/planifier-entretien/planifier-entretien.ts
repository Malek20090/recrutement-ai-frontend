import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { EntretienService } from '../../../core/services/entretien.service';
import { CandidatureService } from '../../../core/services/candidature.service';
import { Candidature } from '../../../shared/models/candidature.model';
import {
  Entretien,
  EntretienUpsert,
  StatutEntretien,
  TypeEntretien
} from '../../../shared/models/entretien.model';

function formulaireVierge(): EntretienUpsert {
  return {
    candidatureId: 0,
    dateEntretien: '',
    heureDebut: '',
    heureFin: '',
    type: 'VISIOCONFERENCE',
    lieuOuOutil: '',
    notes: ''
  };
}

@Component({
  selector: 'app-planifier-entretien',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './planifier-entretien.html',
  styleUrl: './planifier-entretien.css'
})
export class PlanifierEntretien implements OnChanges {
  private readonly entretienService = inject(EntretienService);
  private readonly candidatureService = inject(CandidatureService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  @Input() ouvert = false;
  @Input() entretien: Entretien | null = null;
  /**
   * Fonctionnalité ajoutée (fiche candidat recruteur) : quand renseigné, ne
   * propose dans le sélecteur que les candidatures de ce candidat plutôt
   * que toutes les candidatures du système. Optionnel — comportement
   * inchangé (toutes les candidatures) quand non fourni, donc n'affecte pas
   * l'usage existant depuis entretien-list.
   */
  @Input() candidatIdFiltre?: number;

  @Output() readonly ferme = new EventEmitter<void>();
  @Output() readonly enregistre = new EventEmitter<void>();

  candidatures: Candidature[] = [];
  formulaire: EntretienUpsert = formulaireVierge();
  enregistrement = false;
  message = '';

  readonly outilsVisio = ['Google Meet', 'Microsoft Teams', 'Zoom'];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['ouvert'] && this.ouvert) {
      this.message = '';
      this.chargerCandidatures();

      this.formulaire = this.entretien
        ? {
            candidatureId: this.entretien.candidatureId,
            recruteurId: this.entretien.recruteurId,
            dateEntretien: this.entretien.dateEntretien,
            heureDebut: this.entretien.heureDebut,
            heureFin: this.entretien.heureFin,
            type: this.entretien.type,
            lieuOuOutil: this.entretien.lieuOuOutil,
            statut: this.entretien.statut,
            notes: this.entretien.notes
          }
        : formulaireVierge();
    }
  }

  private chargerCandidatures(): void {
    this.candidatureService.getAll()
      .pipe(catchError(() => of([] as Candidature[])))
      .subscribe(candidatures => {
        this.candidatures = this.candidatIdFiltre
          ? candidatures.filter(
              candidature => candidature.candidatId === this.candidatIdFiltre
            )
          : candidatures;
        this.changeDetector.detectChanges();
      });
  }

  labelCandidature(candidature: Candidature): string {
    return `${candidature.candidatNom} — ${candidature.offreTitre}`;
  }

  fermer(): void {
    this.ferme.emit();
  }

  enregistrerEntretien(): void {
    if (!this.formulaire.candidatureId) {
      this.message = 'Sélectionnez une candidature.';
      return;
    }

    if (!this.formulaire.dateEntretien) {
      this.message = 'La date est obligatoire.';
      return;
    }

    this.enregistrement = true;
    this.message = '';

    const requete = this.entretien
      ? this.entretienService.modifier(this.entretien.id, this.formulaire)
      : this.entretienService.creer(this.formulaire);

    requete
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => this.enregistre.emit(),
        error: () => {
          this.message = "Erreur lors de l'enregistrement.";
        }
      });
  }

  get typeEstVisio(): boolean {
    return this.formulaire.type === 'VISIOCONFERENCE';
  }

  choisirType(type: TypeEntretien): void {
    this.formulaire.type = type;
    this.formulaire.lieuOuOutil = '';
  }

  get statutsDisponibles(): StatutEntretien[] {
    return ['A_VENIR', 'TERMINE', 'ANNULE'];
  }

  statutLabel(statut: StatutEntretien): string {
    const labels: Record<StatutEntretien, string> = {
      A_VENIR: 'À venir',
      TERMINE: 'Terminé',
      ANNULE: 'Annulé'
    };
    return labels[statut];
  }
}

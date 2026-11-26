import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';
import {
  catchError,
  finalize,
  forkJoin,
  of
} from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

import {
  CandidatDetail,
  CandidatService,
  HistoriqueEvenement,
  StatutDisponibilite
} from '../../../core/services/candidat.service';
import { CandidatureService } from '../../../core/services/candidature.service';
import { EntretienService } from '../../../core/services/entretien.service';
import { NoteCandidatService } from '../../../core/services/note-candidat.service';
import { EvaluationCandidatService } from '../../../core/services/evaluation-candidat.service';
import { OffreService } from '../../../core/services/offre.service';

import { Candidature } from '../../../shared/models/candidature.model';
import { Entretien } from '../../../shared/models/entretien.model';
import { NoteCandidat } from '../../../shared/models/note-candidat.model';
import { EvaluationCandidat } from '../../../shared/models/evaluation-candidat.model';
import { Offre } from '../../../shared/components/models/offre.model';

import { ConfirmationModal } from '../../../shared/components/confirmation-modal/confirmation-modal';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { LoadingSpinner } from '../../../shared/components/loading-spinner/loading-spinner';
import { PlanifierEntretien } from '../../entretiens/planifier-entretien/planifier-entretien';

type Onglet =
  | 'apercu'
  | 'documents'
  | 'candidatures'
  | 'entretiens'
  | 'evaluations'
  | 'notes'
  | 'historique';

interface NotificationMessage {
  text: string;
  type: 'success' | 'error' | 'info';
}

const STATUT_LABELS: Record<StatutDisponibilite, string> = {
  DISPONIBLE: 'Disponible',
  EN_PROCESSUS: 'En processus',
  INDISPONIBLE: 'Indisponible',
  ARCHIVE: 'Archivé'
};

const STATUT_CANDIDATURE_LABELS: Record<string, string> = {
  NOUVELLE: 'Nouvelle',
  PRESELECTIONNEE: 'Présélectionnée',
  ENTRETIEN: 'Entretien',
  ACCEPTEE: 'Acceptée',
  REFUSEE: 'Refusée'
};

const STATUT_ENTRETIEN_LABELS: Record<string, string> = {
  A_VENIR: 'À venir',
  TERMINE: 'Terminé',
  ANNULE: 'Annulé'
};

@Component({
  selector: 'app-candidat-details',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ConfirmationModal,
    EmptyState,
    LoadingSpinner,
    PlanifierEntretien
  ],
  templateUrl: './candidat-details.html',
  styleUrl: './candidat-details.css'
})
export class CandidatDetails implements OnInit {

  candidatId: number | null = null;
  detail: CandidatDetail | null = null;

  chargement = false;
  introuvable = false;
  erreur = false;

  onglet: Onglet = 'apercu';
  menuOuvert = false;

  notification: NotificationMessage | null = null;

  // Onglet Candidatures
  candidatures: Candidature[] = [];
  candidaturesChargees = false;
  chargementCandidatures = false;
  statutCandidatureEnCoursId: number | string | null = null;

  // Onglet Entretiens
  entretiens: Entretien[] = [];
  entretiensChargees = false;
  chargementEntretiens = false;
  planificationOuverte = false;
  entretienEnEdition: Entretien | null = null;

  // Onglet Évaluations
  evaluations: EvaluationCandidat[] = [];
  evaluationsChargees = false;
  chargementEvaluations = false;
  formulaireEvaluationOuvert = false;
  enregistrementEvaluation = false;
  nouvelleEvaluation = this.evaluationVierge();
  evaluationASupprimer: EvaluationCandidat | null = null;

  // Onglet Notes
  notes: NoteCandidat[] = [];
  nouvelleNote = '';
  enregistrementNote = false;
  noteEnEditionId: number | null = null;
  texteEditionNote = '';
  noteASupprimer: NoteCandidat | null = null;

  // Historique
  historique: HistoriqueEvenement[] = [];

  // Sidebar — offres actives pour "Ajouter à une offre"
  offresActives: Offre[] = [];
  offreSelectionneeId: number | null = null;
  ajoutCandidatureEnCours = false;

  // Suppression du candidat
  suppressionDemandee = false;
  suppressionEnCours = false;

  // Envoi d'email
  emailModalOuvert = false;

  readonly statutsDisponibilite: StatutDisponibilite[] = [
    'DISPONIBLE', 'EN_PROCESSUS', 'INDISPONIBLE', 'ARCHIVE'
  ];
  statutEnCoursMaj = false;

  constructor(
    private candidatService: CandidatService,
    private candidatureService: CandidatureService,
    private entretienService: EntretienService,
    private noteService: NoteCandidatService,
    private evaluationService: EvaluationCandidatService,
    private offreService: OffreService,
    private route: ActivatedRoute,
    private router: Router,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.lireNotificationNavigation();
    this.chargerFiche();
  }

  chargerFiche(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = Number(idParam);

    if (!idParam || !Number.isFinite(id) || id <= 0) {
      this.introuvable = true;
      return;
    }

    this.candidatId = id;
    this.chargement = true;
    this.erreur = false;
    this.introuvable = false;

    forkJoin({
      detail: this.candidatService.getDetail(id).pipe(
        catchError((erreur: HttpErrorResponse) => {
          if (erreur.status !== 404) {
            this.erreur = true;
          }
          return of(null);
        })
      ),
      historique: this.candidatService.getHistorique(id).pipe(
        catchError(() => of([] as HistoriqueEvenement[]))
      ),
      notes: this.noteService.lister(id).pipe(
        catchError(() => of([] as NoteCandidat[]))
      ),
      offres: this.offreService.getAll().pipe(
        catchError(() => of([] as Offre[]))
      )
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ detail, historique, notes, offres }) => {
        if (!detail) {
          if (!this.erreur) {
            this.introuvable = true;
          }
          return;
        }

        this.detail = detail;
        this.historique = historique;
        this.notes = notes;
        this.offresActives = offres.filter(offre => offre.statut === 'ACTIVE');
      });
  }

  reessayer(): void {
    this.chargerFiche();
  }

  // ---------------------------------------------------------------------
  // Onglets
  // ---------------------------------------------------------------------

  selectionnerOnglet(onglet: Onglet): void {
    this.onglet = onglet;
    this.menuOuvert = false;

    if (!this.candidatId) {
      return;
    }

    if (onglet === 'candidatures' && !this.candidaturesChargees) {
      this.chargerCandidatures();
    }

    if (onglet === 'entretiens' && !this.entretiensChargees) {
      this.chargerEntretiens();
    }

    if (onglet === 'evaluations' && !this.evaluationsChargees) {
      this.chargerEvaluations();
    }
  }

  private chargerCandidatures(): void {
    if (!this.candidatId) {
      return;
    }

    this.chargementCandidatures = true;

    this.candidatureService.getByCandidat(this.candidatId)
      .pipe(
        catchError(() => of([] as Candidature[])),
        finalize(() => {
          this.chargementCandidatures = false;
          this.candidaturesChargees = true;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(candidatures => {
        this.candidatures = candidatures;
      });
  }

  private chargerEntretiens(): void {
    if (!this.candidatId) {
      return;
    }

    this.chargementEntretiens = true;

    this.entretienService.getByCandidat(this.candidatId)
      .pipe(
        catchError(() => of([] as Entretien[])),
        finalize(() => {
          this.chargementEntretiens = false;
          this.entretiensChargees = true;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(entretiens => {
        this.entretiens = entretiens;
      });
  }

  private chargerEvaluations(): void {
    if (!this.candidatId) {
      return;
    }

    this.chargementEvaluations = true;

    this.evaluationService.lister(this.candidatId)
      .pipe(
        catchError(() => of([] as EvaluationCandidat[])),
        finalize(() => {
          this.chargementEvaluations = false;
          this.evaluationsChargees = true;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(evaluations => {
        this.evaluations = evaluations;
      });
  }

  // ---------------------------------------------------------------------
  // En-tête / actions
  // ---------------------------------------------------------------------

  toggleMenu(): void {
    this.menuOuvert = !this.menuOuvert;
  }

  nomComplet(): string {
    return this.detail ? `${this.detail.prenom} ${this.detail.nom}`.trim() : '';
  }

  initiales(): string {
    if (!this.detail) {
      return '?';
    }
    return `${this.detail.prenom?.[0] ?? ''}${this.detail.nom?.[0] ?? ''}`
      .toLocaleUpperCase('fr-FR') || '?';
  }

  statutLabel(statut: StatutDisponibilite | null): string {
    return statut ? (STATUT_LABELS[statut] ?? statut) : 'Non renseigné';
  }

  statutClass(statut: StatutDisponibilite | null): string {
    return statut ? statut.toLocaleLowerCase('fr-FR') : 'inconnu';
  }

  changerStatut(statut: StatutDisponibilite): void {
    if (!this.candidatId || !this.detail || this.detail.statut === statut) {
      this.menuOuvert = false;
      return;
    }

    this.statutEnCoursMaj = true;

    this.candidatService.modifierStatutDisponibilite(this.candidatId, statut)
      .pipe(
        finalize(() => {
          this.statutEnCoursMaj = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          if (this.detail) {
            this.detail = { ...this.detail, statut };
          }
          this.notification = {
            text: 'Statut du candidat mis à jour',
            type: 'success'
          };
        },
        error: () => {
          this.notification = {
            text: 'Erreur lors de la mise à jour du statut',
            type: 'error'
          };
        }
      });
  }

  archiver(): void {
    this.menuOuvert = false;
    this.changerStatut('ARCHIVE');
  }

  partagerProfil(): void {
    this.menuOuvert = false;
    const url = window.location.href;

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(
        () => {
          this.notification = {
            text: 'Lien du profil copié dans le presse-papiers',
            type: 'success'
          };
          this.changeDetector.detectChanges();
        },
        () => {
          this.notification = {
            text: 'Impossible de copier le lien',
            type: 'error'
          };
          this.changeDetector.detectChanges();
        }
      );
    }
  }

  exporterPdf(): void {
    this.menuOuvert = false;
    window.print();
  }

  ouvrirEmailModal(): void {
    this.menuOuvert = false;
    this.emailModalOuvert = true;
  }

  fermerEmailModal(): void {
    this.emailModalOuvert = false;
  }

  get lienMailto(): string {
    if (!this.detail?.email) {
      return '';
    }
    return `mailto:${this.detail.email}?subject=${encodeURIComponent(
      'Concernant votre candidature'
    )}`;
  }

  demanderSuppression(): void {
    this.menuOuvert = false;
    this.suppressionDemandee = true;
  }

  annulerSuppression(): void {
    if (this.suppressionEnCours) {
      return;
    }
    this.suppressionDemandee = false;
  }

  confirmerSuppression(): void {
    if (!this.candidatId) {
      return;
    }

    this.suppressionEnCours = true;

    this.candidatService.supprimer(this.candidatId)
      .pipe(
        finalize(() => {
          this.suppressionEnCours = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/candidats'], {
            state: { notification: 'Candidat supprimé avec succès' }
          });
        },
        error: () => {
          this.suppressionDemandee = false;
          this.notification = {
            text: 'Erreur lors de la suppression du candidat',
            type: 'error'
          };
        }
      });
  }

  // ---------------------------------------------------------------------
  // Ajouter à une offre
  // ---------------------------------------------------------------------

  ajouterAUneOffre(): void {
    const candidatId = this.candidatId;
    const detail = this.detail;

    if (!candidatId || !detail || !this.offreSelectionneeId) {
      return;
    }

    const offre = this.offresActives.find(o => o.id === this.offreSelectionneeId);

    if (!offre) {
      return;
    }

    this.ajoutCandidatureEnCours = true;

    const payload: Candidature = {
      candidatId,
      offreId: offre.id,
      candidatNom: this.nomComplet(),
      candidatEmail: detail.email,
      offreTitre: offre.titre,
      statut: 'NOUVELLE',
      date: new Date().toISOString().slice(0, 10),
      score: null,
      source: detail.source ?? 'Ajout manuel'
    };

    this.candidatureService.ajouter(payload)
      .pipe(
        finalize(() => {
          this.ajoutCandidatureEnCours = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.notification = {
            text: `Candidat ajouté à l'offre « ${offre.titre} »`,
            type: 'success'
          };
          this.offreSelectionneeId = null;

          if (this.detail) {
            this.detail = {
              ...this.detail,
              nombreCandidatures: this.detail.nombreCandidatures + 1
            };
          }

          this.candidaturesChargees = false;
          if (this.onglet === 'candidatures') {
            this.chargerCandidatures();
          }
        },
        error: (erreur: HttpErrorResponse) => {
          this.notification = {
            text: erreur.error?.message ?? "Erreur lors de l'ajout à l'offre",
            type: 'error'
          };
        }
      });
  }

  // ---------------------------------------------------------------------
  // Candidatures
  // ---------------------------------------------------------------------

  readonly statutsCandidature = ['NOUVELLE', 'PRESELECTIONNEE', 'ENTRETIEN', 'ACCEPTEE', 'REFUSEE'] as const;

  statutCandidatureLabel(statut: string): string {
    return STATUT_CANDIDATURE_LABELS[statut] ?? statut;
  }

  statutCandidatureClass(statut: string): string {
    return statut.toLocaleLowerCase('fr-FR');
  }

  changerStatutCandidature(candidature: Candidature, statut: string): void {
    if (candidature.id === undefined) {
      return;
    }

    this.statutCandidatureEnCoursId = candidature.id;

    this.candidatureService.modifierStatut(Number(candidature.id), statut as Candidature['statut'])
      .pipe(
        finalize(() => {
          this.statutCandidatureEnCoursId = null;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: resultat => {
          this.candidatures = this.candidatures.map(item =>
            item.id === candidature.id ? resultat : item
          );
        },
        error: () => {
          this.notification = {
            text: 'Erreur lors de la mise à jour du statut de la candidature',
            type: 'error'
          };
        }
      });
  }

  // ---------------------------------------------------------------------
  // Entretiens
  // ---------------------------------------------------------------------

  ouvrirPlanification(entretien: Entretien | null = null): void {
    this.entretienEnEdition = entretien;
    this.planificationOuverte = true;
    this.menuOuvert = false;
  }

  fermerPlanification(): void {
    this.planificationOuverte = false;
    this.entretienEnEdition = null;
  }

  onEntretienEnregistre(): void {
    this.planificationOuverte = false;
    this.entretienEnEdition = null;
    this.notification = {
      text: 'Entretien enregistré avec succès',
      type: 'success'
    };
    this.entretiensChargees = false;
    this.chargerEntretiens();
  }

  annulerEntretien(entretien: Entretien): void {
    this.entretienService.modifierStatut(entretien.id, 'ANNULE')
      .pipe(finalize(() => this.changeDetector.detectChanges()))
      .subscribe({
        next: resultat => {
          this.entretiens = this.entretiens.map(item =>
            item.id === entretien.id ? resultat : item
          );
        },
        error: () => {
          this.notification = {
            text: "Erreur lors de l'annulation de l'entretien",
            type: 'error'
          };
        }
      });
  }

  statutEntretienLabel(statut: string): string {
    return STATUT_ENTRETIEN_LABELS[statut] ?? statut;
  }

  statutEntretienClass(statut: string): string {
    return statut.toLocaleLowerCase('fr-FR');
  }

  // ---------------------------------------------------------------------
  // Évaluations
  // ---------------------------------------------------------------------

  private evaluationVierge() {
    return {
      competencesTechniques: 3,
      communication: 3,
      experience: 3,
      motivation: 3,
      adequationPoste: 3,
      commentaire: ''
    };
  }

  ouvrirFormulaireEvaluation(): void {
    this.nouvelleEvaluation = this.evaluationVierge();
    this.formulaireEvaluationOuvert = true;
  }

  fermerFormulaireEvaluation(): void {
    this.formulaireEvaluationOuvert = false;
  }

  enregistrerEvaluation(): void {
    const candidatId = this.candidatId;

    if (!candidatId) {
      return;
    }

    this.enregistrementEvaluation = true;

    // Les curseurs (input[type=range] + ngModel) peuvent renvoyer des
    // chaînes : on force explicitement des nombres avant l'envoi au backend
    // (Integer côté Java).
    const payload = {
      competencesTechniques: Number(this.nouvelleEvaluation.competencesTechniques),
      communication: Number(this.nouvelleEvaluation.communication),
      experience: Number(this.nouvelleEvaluation.experience),
      motivation: Number(this.nouvelleEvaluation.motivation),
      adequationPoste: Number(this.nouvelleEvaluation.adequationPoste),
      commentaire: this.nouvelleEvaluation.commentaire
    };

    this.evaluationService.ajouter(candidatId, payload)
      .pipe(
        finalize(() => {
          this.enregistrementEvaluation = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: evaluation => {
          this.evaluations = [evaluation, ...this.evaluations];
          this.formulaireEvaluationOuvert = false;
          this.notification = { text: 'Évaluation enregistrée', type: 'success' };
        },
        error: (erreur: HttpErrorResponse) => {
          this.notification = {
            text: erreur.error?.message ?? "Erreur lors de l'enregistrement de l'évaluation",
            type: 'error'
          };
        }
      });
  }

  demanderSuppressionEvaluation(evaluation: EvaluationCandidat): void {
    this.evaluationASupprimer = evaluation;
  }

  annulerSuppressionEvaluation(): void {
    this.evaluationASupprimer = null;
  }

  confirmerSuppressionEvaluation(): void {
    const evaluation = this.evaluationASupprimer;
    if (!evaluation) {
      return;
    }

    this.evaluationService.supprimer(evaluation.id)
      .pipe(finalize(() => this.changeDetector.detectChanges()))
      .subscribe({
        next: () => {
          this.evaluations = this.evaluations.filter(item => item.id !== evaluation.id);
          this.evaluationASupprimer = null;
        },
        error: () => {
          this.evaluationASupprimer = null;
          this.notification = { text: "Erreur lors de la suppression de l'évaluation", type: 'error' };
        }
      });
  }

  // ---------------------------------------------------------------------
  // Notes
  // ---------------------------------------------------------------------

  ajouterNote(): void {
    if (!this.candidatId || !this.nouvelleNote.trim()) {
      return;
    }

    this.enregistrementNote = true;

    this.noteService.ajouter(this.candidatId, { contenu: this.nouvelleNote.trim() })
      .pipe(
        finalize(() => {
          this.enregistrementNote = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: note => {
          this.notes = [note, ...this.notes];
          this.nouvelleNote = '';
        },
        error: () => {
          this.notification = { text: "Erreur lors de l'ajout de la note", type: 'error' };
        }
      });
  }

  commencerEditionNote(note: NoteCandidat): void {
    this.noteEnEditionId = note.id;
    this.texteEditionNote = note.contenu;
  }

  annulerEditionNote(): void {
    this.noteEnEditionId = null;
    this.texteEditionNote = '';
  }

  enregistrerEditionNote(note: NoteCandidat): void {
    if (!this.texteEditionNote.trim()) {
      return;
    }

    this.noteService.modifier(note.id, { contenu: this.texteEditionNote.trim() })
      .pipe(finalize(() => this.changeDetector.detectChanges()))
      .subscribe({
        next: resultat => {
          this.notes = this.notes.map(item => item.id === note.id ? resultat : item);
          this.noteEnEditionId = null;
        },
        error: () => {
          this.notification = { text: 'Erreur lors de la modification de la note', type: 'error' };
        }
      });
  }

  demanderSuppressionNote(note: NoteCandidat): void {
    this.noteASupprimer = note;
  }

  annulerSuppressionNote(): void {
    this.noteASupprimer = null;
  }

  confirmerSuppressionNote(): void {
    const note = this.noteASupprimer;
    if (!note) {
      return;
    }

    this.noteService.supprimer(note.id)
      .pipe(finalize(() => this.changeDetector.detectChanges()))
      .subscribe({
        next: () => {
          this.notes = this.notes.filter(item => item.id !== note.id);
          this.noteASupprimer = null;
        },
        error: () => {
          this.noteASupprimer = null;
          this.notification = { text: 'Erreur lors de la suppression de la note', type: 'error' };
        }
      });
  }

  get dernieresActivites(): HistoriqueEvenement[] {
    return this.historique.slice(0, 5);
  }

  get dernieresNotes(): NoteCandidat[] {
    return this.notes.slice(0, 3);
  }

  private lireNotificationNavigation(): void {
    const state = window.history.state as { notification?: string };

    if (state.notification) {
      this.notification = { text: state.notification, type: 'success' };
    }
  }
}

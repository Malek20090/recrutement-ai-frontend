import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { DocumentService } from '../../../core/services/document.service';
import { CategorieDocument, DocumentCandidat } from '../../../shared/models/document-candidat.model';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { LoadingSpinner } from '../../../shared/components/loading-spinner/loading-spinner';
import { ConfirmationModal } from '../../../shared/components/confirmation-modal/confirmation-modal';

const CATEGORIE_LABELS: Record<CategorieDocument, string> = {
  CV: 'CV',
  LETTRE_MOTIVATION: 'Lettre de motivation',
  DIPLOME: 'Diplôme',
  CERTIFICAT: 'Certificat',
  AUTRE: 'Autre document'
};

const CATEGORIE_ICONES: Record<CategorieDocument, string> = {
  CV: '📄',
  LETTRE_MOTIVATION: '✉️',
  DIPLOME: '🎓',
  CERTIFICAT: '🏅',
  AUTRE: '📁'
};

const FORMATS_ACCEPTES = '.pdf,.doc,.docx,.png,.jpg,.jpeg';

/**
 * Candidat > Documents. Vrai upload de fichiers (CV, lettre de motivation,
 * diplômes, certificats) : le fichier est réellement transmis au backend et
 * stocké sur disque (DocumentCandidatService), pas de simulation. La liste
 * affichée reflète exactement ce qui existe en base.
 */
@Component({
  selector: 'app-candidat-documents',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeader, StatCard, EmptyState, LoadingSpinner, ConfirmationModal],
  templateUrl: './candidat-documents.html',
  styleUrl: './candidat-documents.css'
})
export class CandidatDocuments implements OnInit {
  private readonly documentService = inject(DocumentService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly categories: { value: CategorieDocument; label: string }[] = [
    { value: 'CV', label: CATEGORIE_LABELS.CV },
    { value: 'LETTRE_MOTIVATION', label: CATEGORIE_LABELS.LETTRE_MOTIVATION },
    { value: 'DIPLOME', label: CATEGORIE_LABELS.DIPLOME },
    { value: 'CERTIFICAT', label: CATEGORIE_LABELS.CERTIFICAT },
    { value: 'AUTRE', label: CATEGORIE_LABELS.AUTRE }
  ];

  readonly formatsAcceptes = FORMATS_ACCEPTES;

  documents: DocumentCandidat[] = [];
  chargement = false;
  erreur: string | null = null;

  categorieChoisie: CategorieDocument = 'CV';
  envoiEnCours = false;

  documentASupprimer: DocumentCandidat | null = null;
  suppressionEnCours = false;

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.chargement = true;
    this.erreur = null;

    this.documentService.getMesDocuments()
      .pipe(
        catchError(() => {
          this.erreur = 'Impossible de charger vos documents.';
          return of([] as DocumentCandidat[]);
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(documents => {
        this.documents = documents;
      });
  }

  onFichierChoisi(event: Event): void {
    const input = event.target as HTMLInputElement;
    const fichier = input.files?.[0];

    if (!fichier || this.envoiEnCours) {
      input.value = '';
      return;
    }

    this.envoiEnCours = true;
    this.erreur = null;

    this.documentService.uploader(fichier, this.categorieChoisie)
      .pipe(
        finalize(() => {
          this.envoiEnCours = false;
          input.value = '';
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: document => {
          this.documents = [document, ...this.documents];
        },
        error: (erreur: HttpErrorResponse) => {
          this.erreur = erreur.error?.message ?? "Impossible d'envoyer ce document pour le moment.";
        }
      });
  }

  demanderSuppression(document: DocumentCandidat): void {
    this.documentASupprimer = document;
  }

  annulerSuppression(): void {
    if (this.suppressionEnCours) {
      return;
    }
    this.documentASupprimer = null;
  }

  confirmerSuppression(): void {
    const document = this.documentASupprimer;

    if (!document || this.suppressionEnCours) {
      return;
    }

    this.suppressionEnCours = true;

    this.documentService.supprimer(document.id)
      .pipe(
        finalize(() => {
          this.suppressionEnCours = false;
          this.documentASupprimer = null;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.documents = this.documents.filter(item => item.id !== document.id);
        },
        error: () => {
          this.erreur = 'Erreur lors de la suppression du document.';
        }
      });
  }

  get messageConfirmationSuppression(): string {
    const document = this.documentASupprimer;
    return document ? `Supprimer « ${document.nomOriginal} » ? Cette action est irréversible.` : '';
  }

  get totalDocuments(): number {
    return this.documents.length;
  }

  get espaceUtilise(): string {
    const total = this.documents.reduce((somme, document) => somme + document.tailleOctets, 0);
    return this.formaterTaille(total);
  }

  get cvPresent(): string {
    return this.documents.some(document => document.categorie === 'CV') ? 'Oui' : 'Non';
  }

  get dernierAjout(): string {
    if (this.documents.length === 0) {
      return '—';
    }
    const plusRecent = this.documents.reduce((recent, document) =>
      this.dateTime(document.dateAjout) > this.dateTime(recent.dateAjout) ? document : recent
    );
    return this.dateFormatee(plusRecent.dateAjout);
  }

  categorieLabel(categorie: CategorieDocument): string {
    return CATEGORIE_LABELS[categorie] ?? categorie;
  }

  categorieIcone(categorie: CategorieDocument): string {
    return CATEGORIE_ICONES[categorie] ?? '📁';
  }

  lienTelechargement(document: DocumentCandidat): string {
    return this.documentService.resoudreUrl(document.url);
  }

  formaterTaille(octets: number): string {
    if (octets < 1024) {
      return `${octets} o`;
    }
    if (octets < 1024 * 1024) {
      return `${(octets / 1024).toFixed(0)} Ko`;
    }
    return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
  }

  dateFormatee(date: string | null): string {
    if (!date) {
      return 'Date inconnue';
    }
    const valeur = new Date(date);
    if (Number.isNaN(valeur.getTime())) {
      return 'Date inconnue';
    }
    return valeur.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  private dateTime(date: string | null): number {
    return date ? new Date(date).getTime() : 0;
  }

  readonly trackByDocument = (_index: number, document: DocumentCandidat): number => document.id;
}

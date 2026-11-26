import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { CandidatureService } from '../../../core/services/candidature.service';
import { Candidature, StatutCandidature } from '../../../shared/models/candidature.model';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { environment } from '../../../../environments/environment';

const STATUT_LABELS: Record<StatutCandidature, string> = {
  NOUVELLE: 'Nouvelle',
  PRESELECTIONNEE: 'Présélectionnée',
  ENTRETIEN: 'Entretien',
  ACCEPTEE: 'Acceptée',
  REFUSEE: 'Refusée'
};

interface StatutOption {
  value: StatutCandidature;
  label: string;
}

@Component({
  selector: 'app-candidat-mes-candidatures',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    StatCard,
    PageHeader
  ],
  templateUrl: './candidat-mes-candidatures.html',
  styleUrl: './candidat-mes-candidatures.css'
})
export class CandidatMesCandidatures implements OnInit {
  private readonly candidatureService = inject(CandidatureService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  mesCandidatures: Candidature[] = [];
  candidaturesFiltrees: Candidature[] = [];

  texteRecherche = '';
  statutChoisi: StatutCandidature | '' = '';
  tri: 'date-desc' | 'statut' = 'date-desc';

  chargement = false;
  erreur: string | null = null;
  retraitEnCoursId: number | string | null = null;
  telechargementEnCoursId: number | string | null = null;

  readonly statuts: StatutOption[] = [
    { value: 'NOUVELLE', label: 'Nouvelle' },
    { value: 'PRESELECTIONNEE', label: 'Présélectionnée' },
    { value: 'ENTRETIEN', label: 'Entretien' },
    { value: 'ACCEPTEE', label: 'Acceptée' },
    { value: 'REFUSEE', label: 'Refusée' }
  ];

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.chargement = true;
    this.erreur = null;

    this.candidatureService.getMesCandidatures()
      .pipe(
        catchError(() => {
          this.erreur = 'Impossible de charger vos candidatures.';
          return of([] as Candidature[]);
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(candidatures => {
        this.mesCandidatures = candidatures;
        this.appliquerFiltres();
      });
  }

  appliquerFiltres(): void {
    const texte = this.normaliser(this.texteRecherche);

    this.candidaturesFiltrees = this.mesCandidatures.filter(candidature => {
      const matchesTexte =
        !texte ||
        this.normaliser(`${candidature.offreTitre} ${candidature.offre?.entreprise ?? ''}`).includes(texte);

      const matchesStatut = !this.statutChoisi || candidature.statut === this.statutChoisi;

      return matchesTexte && matchesStatut;
    });

    this.candidaturesFiltrees = [...this.candidaturesFiltrees].sort((a, b) => {
      if (this.tri === 'statut') {
        return a.statut.localeCompare(b.statut, 'fr-FR');
      }

      return this.dateTime(b.date) - this.dateTime(a.date);
    });
  }

  retirerCandidature(candidature: Candidature): void {
    if (typeof candidature.id !== 'number') {
      return;
    }

    const confirmation = confirm(`Retirer votre candidature pour "${candidature.offreTitre}" ?`);
    if (!confirmation) {
      return;
    }

    this.retraitEnCoursId = candidature.id;

    this.candidatureService.supprimer(candidature.id)
      .pipe(
        finalize(() => {
          this.retraitEnCoursId = null;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.mesCandidatures = this.mesCandidatures.filter(item => item.id !== candidature.id);
          this.appliquerFiltres();
        },
        error: () => {
          this.erreur = 'Erreur lors du retrait de la candidature.';
        }
      });
  }

  /**
   * Téléchargement de la lettre d'offre PDF, disponible uniquement pour une
   * candidature ACCEPTEE (voir CandidatureController côté backend).
   */
  telechargerLettreOffre(candidature: Candidature): void {
    if (typeof candidature.id !== 'number') {
      return;
    }

    this.telechargementEnCoursId = candidature.id;

    this.candidatureService.telechargerLettreOffre(candidature.id)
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
          lien.download = `lettre-offre-${candidature.id}.pdf`;
          lien.click();
          window.URL.revokeObjectURL(url);
        },
        error: () => {
          this.erreur = 'Impossible de télécharger la lettre d\'offre.';
        }
      });
  }

  get totalCandidatures(): number {
    return this.mesCandidatures.length;
  }

  get candidaturesEnCours(): number {
    return this.mesCandidatures.filter(
      candidature => candidature.statut !== 'ACCEPTEE' && candidature.statut !== 'REFUSEE'
    ).length;
  }

  get candidaturesAcceptees(): number {
    return this.mesCandidatures.filter(candidature => candidature.statut === 'ACCEPTEE').length;
  }

  get candidaturesEntretien(): number {
    return this.mesCandidatures.filter(candidature => candidature.statut === 'ENTRETIEN').length;
  }

  statutLabel(statut: StatutCandidature): string {
    return STATUT_LABELS[statut] ?? statut;
  }

  statutClass(statut: StatutCandidature): string {
    return statut.toLocaleLowerCase('fr-FR');
  }

  ilYA(date: string | null): string {
    if (!date) {
      return 'Date non précisée';
    }

    const valeur = new Date(date);
    if (Number.isNaN(valeur.getTime())) {
      return 'Date non précisée';
    }

    return valeur.toLocaleDateString('fr-FR');
  }

  initiale(nom: string): string {
    return nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  private readonly logosEnEchec = new Set<string>();

  logoDisponible(nom: string): boolean {
    return nom.trim().length >= 3 && !this.logosEnEchec.has(nom);
  }

  logoEchoue(nom: string): void {
    this.logosEnEchec.add(nom);
  }

  private logoClearbit(nom: string): string {
    const sansAccents = nom.trim().toLocaleLowerCase('fr-FR').normalize('NFD');
    let domaine = '';

    for (const caractere of sansAccents) {
      const code = caractere.charCodeAt(0);
      const estMarqueCombinatoire = code >= 0x0300 && code <= 0x036f;

      if (!estMarqueCombinatoire && /[a-z0-9]/.test(caractere)) {
        domaine += caractere;
      }
    }

    return `https://logo.clearbit.com/${domaine}.com?size=80`;
  }

  logoAffiche(candidature: Candidature): string | null {
    const nomEntreprise = candidature.offre?.entreprise ?? '';
    const logoUploade = candidature.offre?.entrepriseInfo?.logoUrl;

    if (logoUploade) {
      return logoUploade.startsWith('http') || logoUploade.startsWith('data:')
        ? logoUploade
        : `${environment.apiBaseUrl.replace(/\/api$/, '')}${logoUploade}`;
    }

    return this.logoDisponible(nomEntreprise) ? this.logoClearbit(nomEntreprise) : null;
  }

  readonly trackByCandidature = (index: number, candidature: Candidature): number | string =>
    candidature.id ?? index;

  private dateTime(date: string | null): number {
    return date ? new Date(date).getTime() : 0;
  }

  private normaliser(value: string): string {
    const decompose = value.trim().toLocaleLowerCase('fr-FR').normalize('NFD');
    let resultat = '';

    for (const caractere of decompose) {
      const code = caractere.charCodeAt(0);
      const estMarqueCombinatoire = code >= 0x0300 && code <= 0x036f;

      if (!estMarqueCombinatoire) {
        resultat += caractere;
      }
    }

    return resultat;
  }
}

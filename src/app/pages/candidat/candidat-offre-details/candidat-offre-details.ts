import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { AuthService } from '../../../core/services/auth.service';
import { CandidatureService } from '../../../core/services/candidature.service';
import { OffreService } from '../../../core/services/offre.service';
import { Candidature } from '../../../shared/models/candidature.model';
import { MatchResult, NiveauMatch, Offre } from '../../../shared/components/models/offre.model';
import { ApplicationDialog } from './application-dialog/application-dialog';

const LABELS_NIVEAU_MATCH: Record<NiveauMatch, string> = {
  EXCELLENT: 'Excellente correspondance',
  TRES_BON: 'Très bonne correspondance',
  BON: 'Bonne correspondance',
  PARTIEL: 'Correspondance partielle',
  FAIBLE: 'Correspondance faible'
};

const LABELS_MODE_TRAVAIL: Record<string, string> = {
  SUR_SITE: 'Sur site',
  HYBRIDE: 'Hybride',
  REMOTE: 'Télétravail'
};

@Component({
  selector: 'app-candidat-offre-details',
  standalone: true,
  imports: [CommonModule, RouterLink, ApplicationDialog],
  templateUrl: './candidat-offre-details.html',
  styleUrl: './candidat-offre-details.css'
})
export class CandidatOffreDetails implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly offreService = inject(OffreService);
  private readonly candidatureService = inject(CandidatureService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  offre: Offre | null = null;
  match: MatchResult | null = null;
  offresSimilaires: Offre[] = [];
  candidatureExistante: Candidature | null = null;
  estSauvegardee = false;

  chargement = true;
  introuvable = false;
  erreur: string | null = null;

  dialogOuvert = false;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!id) {
      this.introuvable = true;
      this.chargement = false;
      return;
    }

    this.charger(id);
  }

  private charger(id: number): void {
    this.chargement = true;
    this.erreur = null;

    forkJoin({
      offre: this.offreService.getById(id).pipe(catchError(() => of(null))),
      match: this.offreService.getMatch(id).pipe(catchError(() => of(null))),
      similaires: this.offreService.getSimilaires(id).pipe(catchError(() => of([] as Offre[]))),
      sauvegardees: this.offreService.getIdsSauvegardes().pipe(catchError(() => of([] as number[]))),
      candidatures: this.candidatureService.getAll().pipe(catchError(() => of([] as Candidature[])))
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ offre, match, similaires, sauvegardees, candidatures }) => {
        if (!offre) {
          this.introuvable = true;
          return;
        }

        this.offre = offre;
        this.match = match;
        this.offresSimilaires = similaires;
        this.estSauvegardee = sauvegardees.includes(id);

        const monEmail = (this.authService.utilisateur()?.email ?? '').toLocaleLowerCase('fr-FR');
        this.candidatureExistante = candidatures.find(
          candidature =>
            candidature.offreId === id &&
            candidature.candidatEmail.toLocaleLowerCase('fr-FR') === monEmail
        ) ?? null;
      });
  }

  toggleSauvegarde(): void {
    if (!this.offre?.id) {
      return;
    }

    const id = this.offre.id;
    const action = this.estSauvegardee
      ? this.offreService.retirerSauvegarde(id)
      : this.offreService.sauvegarder(id);

    this.estSauvegardee = !this.estSauvegardee;

    action.pipe(catchError(() => {
      this.estSauvegardee = !this.estSauvegardee;
      this.changeDetector.detectChanges();
      return of(void 0);
    })).subscribe();
  }

  ouvrirCandidature(): void {
    if (this.candidatureExistante) {
      return;
    }

    this.dialogOuvert = true;
  }

  fermerCandidature(): void {
    this.dialogOuvert = false;
  }

  onCandidatureEnvoyee(candidature: Candidature): void {
    this.candidatureExistante = candidature;
    // On laisse le dialogue ouvert : il affiche lui-même l'écran de succès
    // ("🎉 Candidature envoyée !") jusqu'à ce que le candidat le ferme.
  }

  allerOffres(): void {
    this.router.navigate(['/candidat/offres']);
  }

  labelNiveauMatch(niveau: NiveauMatch): string {
    return LABELS_NIVEAU_MATCH[niveau] ?? niveau;
  }

  labelModeTravail(mode: string | null | undefined): string {
    return mode ? (LABELS_MODE_TRAVAIL[mode] ?? mode) : '';
  }

  recommandation(): string {
    if (!this.match) {
      return '';
    }

    const total = this.match.matchedSkills.length + this.match.missingSkills.length;

    if (this.match.score >= 70) {
      return total > 0
        ? `Votre profil correspond bien à cette offre. Vous possédez ${this.match.matchedSkills.length} des ${total} compétences principales recherchées.`
        : 'Votre profil correspond bien à cette offre.';
    }

    if (this.match.score >= 40) {
      return 'Cette offre pourrait être intéressante, mais il vous manque quelques compétences clés.';
    }

    return "Votre profil est encore éloigné des attentes de cette offre. Complétez votre CV pour améliorer votre compatibilité.";
  }

  ilYA(date: string | null | undefined): string {
    if (!date) {
      return 'Date non précisée';
    }

    const valeur = new Date(date);

    if (Number.isNaN(valeur.getTime())) {
      return 'Date non précisée';
    }

    const jours = Math.floor((Date.now() - valeur.getTime()) / (1000 * 60 * 60 * 24));

    if (jours <= 0) {
      return "Aujourd'hui";
    }
    if (jours === 1) {
      return 'Hier';
    }
    if (jours < 30) {
      return `Il y a ${jours} jours`;
    }

    return valeur.toLocaleDateString('fr-FR');
  }

  formaterSalaire(): string {
    if (!this.offre) {
      return 'Salaire non précisé';
    }

    if (this.offre.salaireMin && this.offre.salaireMax) {
      return `${this.offre.salaireMin.toLocaleString('fr-FR')} – ${this.offre.salaireMax.toLocaleString('fr-FR')} TND/an`;
    }

    return this.offre.salaire ? `${this.offre.salaire} TND/an` : 'Salaire non précisé';
  }

  initiale(nom: string): string {
    return nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  logoUrl(nom: string): string {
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

  private readonly logosEnEchec = new Set<string>();

  logoDisponible(nom: string): boolean {
    return nom.trim().length >= 3 && !this.logosEnEchec.has(nom);
  }

  logoEchoue(nom: string): void {
    this.logosEnEchec.add(nom);
  }
}

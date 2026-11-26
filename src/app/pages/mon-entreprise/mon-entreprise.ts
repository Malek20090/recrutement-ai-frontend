import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';

import { EntrepriseService } from '../../core/services/entreprise.service';
import { EntrepriseDetail, EntrepriseUpsert } from '../../shared/models/entreprise.model';

const SECTEURS = [
  'Technologies / Services IT', 'Finance / Banque', 'Santé', 'Éducation',
  'Industrie', 'Commerce / Distribution', 'Marketing / Communication', 'Autre'
];

const TAILLES = ['1 - 10 employés', '11 - 50 employés', '51 - 200 employés', '201 - 500 employés', '500+ employés'];

function formulaireVierge(): EntrepriseUpsert {
  return {
    nom: '',
    logoUrl: null,
    secteur: null,
    siteWeb: null,
    localisation: null,
    description: null,
    taille: null,
    anneeCreation: null,
    employeeCount: null,
    technologies: [],
    linkedinUrl: null,
    facebookUrl: null,
    instagramUrl: null,
    twitterUrl: null,
    contactNom: null,
    contactEmail: null,
    contactTelephone: null,
    contactPoste: null
  };
}

@Component({
  selector: 'app-mon-entreprise',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './mon-entreprise.html',
  styleUrl: './mon-entreprise.css'
})
export class MonEntreprise implements OnInit {
  private readonly entrepriseService = inject(EntrepriseService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly secteurs = SECTEURS;
  readonly tailles = TAILLES;

  formulaire: EntrepriseUpsert = formulaireVierge();
  entrepriseExistante = false;
  entrepriseId: number | null = null;

  chargement = true;
  enregistrement = false;
  message: { texte: string; type: 'succes' | 'erreur' } | null = null;

  nouvelleTechnologie = '';

  logoEnCours = false;
  logoErreur = '';

  ngOnInit(): void {
    this.charger();
  }

  private charger(): void {
    this.chargement = true;

    this.entrepriseService.getMonEntreprise()
      .pipe(
        catchError((erreur: HttpErrorResponse) => {
          if (erreur.status === 404) {
            this.entrepriseExistante = false;
            return of(null);
          }
          this.message = { texte: 'Impossible de charger votre entreprise.', type: 'erreur' };
          return of(null);
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(entreprise => {
        if (entreprise) {
          this.entrepriseExistante = true;
          this.entrepriseId = entreprise.id;
          this.formulaire = this.versFormulaire(entreprise);
        }
      });
  }

  private versFormulaire(entreprise: EntrepriseDetail): EntrepriseUpsert {
    return {
      nom: entreprise.nom,
      logoUrl: entreprise.logoUrl,
      secteur: entreprise.secteur,
      siteWeb: entreprise.siteWeb,
      localisation: entreprise.localisation,
      description: entreprise.description,
      taille: entreprise.taille,
      anneeCreation: entreprise.anneeCreation,
      employeeCount: entreprise.employeeCount,
      technologies: [...entreprise.technologies],
      linkedinUrl: entreprise.linkedinUrl,
      facebookUrl: entreprise.facebookUrl,
      instagramUrl: entreprise.instagramUrl,
      twitterUrl: entreprise.twitterUrl,
      contactNom: entreprise.contactNom,
      contactEmail: entreprise.contactEmail,
      contactTelephone: entreprise.contactTelephone,
      contactPoste: entreprise.contactPoste,
      active: entreprise.active
    };
  }

  // --- Logo ---

  surSelectionLogo(evenement: Event): void {
    const input = evenement.target as HTMLInputElement;
    const fichier = input.files?.[0];
    if (fichier) {
      this.televerserLogo(fichier);
    }
  }

  surDepotLogo(evenement: DragEvent): void {
    evenement.preventDefault();
    const fichier = evenement.dataTransfer?.files?.[0];
    if (fichier) {
      this.televerserLogo(fichier);
    }
  }

  private televerserLogo(fichier: File): void {
    this.logoErreur = '';

    const typesAutorises = ['image/png', 'image/jpeg', 'image/webp'];
    if (!typesAutorises.includes(fichier.type)) {
      this.logoErreur = 'Formats acceptés : PNG, JPG ou WEBP.';
      return;
    }

    if (fichier.size > 2 * 1024 * 1024) {
      this.logoErreur = 'Le fichier dépasse 2 Mo.';
      return;
    }

    this.logoEnCours = true;

    this.entrepriseService.uploaderLogo(fichier)
      .pipe(
        finalize(() => {
          this.logoEnCours = false;
          this.changeDetector.detectChanges();
        }),
        catchError(() => {
          this.logoErreur = "Échec de l'envoi du logo.";
          return of(null);
        })
      )
      .subscribe(reponse => {
        if (reponse) {
          this.formulaire.logoUrl = reponse.url;
        }
      });
  }

  supprimerLogo(): void {
    this.formulaire.logoUrl = null;
  }

  logoAffiche(): string | null {
    return this.entrepriseService.resoudreLogoUrl(this.formulaire.logoUrl);
  }

  // --- Technologies ---

  ajouterTechnologie(): void {
    const texte = this.nouvelleTechnologie.trim();
    if (!texte) {
      return;
    }
    this.formulaire.technologies = [...(this.formulaire.technologies ?? []), texte];
    this.nouvelleTechnologie = '';
  }

  retirerTechnologie(index: number): void {
    this.formulaire.technologies = (this.formulaire.technologies ?? []).filter((_, i) => i !== index);
  }

  // --- Enregistrement ---

  enregistrer(): void {
    if (!this.formulaire.nom.trim()) {
      this.message = { texte: "Le nom de l'entreprise est obligatoire.", type: 'erreur' };
      return;
    }

    this.enregistrement = true;
    this.message = null;

    const requete = this.entrepriseExistante
      ? this.entrepriseService.modifierMonEntreprise(this.formulaire)
      : this.entrepriseService.creerMonEntreprise(this.formulaire);

    requete
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: entreprise => {
          this.entrepriseExistante = true;
          this.entrepriseId = entreprise.id;
          this.formulaire = this.versFormulaire(entreprise);
          this.message = { texte: 'Profil entreprise enregistré.', type: 'succes' };
        },
        error: () => {
          this.message = { texte: "Erreur lors de l'enregistrement.", type: 'erreur' };
        }
      });
  }

  get completude(): number {
    const champs = [
      !!this.formulaire.logoUrl,
      !!this.formulaire.nom,
      !!this.formulaire.secteur,
      !!this.formulaire.localisation,
      !!this.formulaire.description,
      !!this.formulaire.siteWeb
    ];

    const remplis = champs.filter(Boolean).length;
    return Math.round((remplis / champs.length) * 100);
  }
}

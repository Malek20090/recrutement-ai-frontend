import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
import { CvAiService } from '../../../core/services/cv-ai.service';
import { CvProfilService } from '../../../core/services/cv-profil.service';
import { AiRewritePopover } from '../../../shared/components/cv-ai/ai-rewrite-popover/ai-rewrite-popover';
import { CvAiAppliedEvent } from '../../../shared/components/cv-ai/cv-assistant-drawer/cv-assistant-drawer';
import { CvAssistantButton } from '../../../shared/components/cv-ai/cv-assistant-button/cv-assistant-button';
import { CvAssistantDrawer } from '../../../shared/components/cv-ai/cv-assistant-drawer/cv-assistant-drawer';
import { ConfirmationModal } from '../../../shared/components/confirmation-modal/confirmation-modal';
import {
  CvExperience,
  CvFormation,
  CvProfil,
  LABELS_NIVEAU_LANGUE,
  NiveauFormation,
  NiveauLangue,
  POURCENTAGE_NIVEAU_LANGUE,
  TypeContrat,
  creerCvVide
} from '../../../shared/models/cv-profil.model';

interface EtatAmelioration {
  chargement: boolean;
  erreur: string | null;
  original: string;
  suggestion: string;
}

type TypeElementSupprimable =
  | 'experience'
  | 'formation'
  | 'competence'
  | 'projet'
  | 'langue'
  | 'certification';

interface SuppressionEnAttente {
  type: TypeElementSupprimable;
  index: number;
  label: string;
}

interface EtatBullets {
  chargement: boolean;
  erreur: string | null;
  bullets: string[];
}

interface StepDef {
  numero: number;
  label: string;
  description: string;
}

interface AvecDescription {
  description: string;
}

type FormatTexte = 'bold' | 'italic' | 'underline' | 'bullet' | 'numbered' | 'link';

const ICONES_ETAPE: Record<number, string> = {
  1: '👤',
  2: '💼',
  3: '🎓',
  4: '⭐',
  5: '📁',
  6: '🌐',
  7: '👁'
};

const MOIS: Array<{ value: string; label: string }> = [
  { value: '01', label: 'Janvier' },
  { value: '02', label: 'Février' },
  { value: '03', label: 'Mars' },
  { value: '04', label: 'Avril' },
  { value: '05', label: 'Mai' },
  { value: '06', label: 'Juin' },
  { value: '07', label: 'Juillet' },
  { value: '08', label: 'Août' },
  { value: '09', label: 'Septembre' },
  { value: '10', label: 'Octobre' },
  { value: '11', label: 'Novembre' },
  { value: '12', label: 'Décembre' }
];

function genererAnnees(): string[] {
  const anneeCourante = new Date().getFullYear();
  const annees: string[] = [];

  for (let annee = anneeCourante; annee >= anneeCourante - 60; annee -= 1) {
    annees.push(annee.toString());
  }

  return annees;
}

const CONSEILS_PAR_ETAPE: Record<number, { titre: string; points: string[] }> = {
  1: {
    titre: "Un profil complet augmente vos chances d'être contacté par les recruteurs.",
    points: [
      'Ajoutez une photo professionnelle',
      'Remplissez toutes les sections',
      'Soignez la description de votre profil',
      'Mettez à jour régulièrement votre CV'
    ]
  },
  2: {
    titre: 'Une bonne description d\'expérience doit être :',
    points: [
      'Claire et concise',
      'Axée sur vos réalisations',
      'Quantifiée avec des résultats',
      'Pertinente pour le poste visé'
    ]
  },
  3: {
    titre: '',
    points: [
      'Commencez par votre formation la plus récente',
      'Mentionnez les diplômes pertinents',
      "Indiquez votre spécialité ou domaine d'étude",
      "Vous pouvez laisser vide si ce n'est pas pertinent"
    ]
  },
  4: {
    titre: '',
    points: [
      'Soyez honnête sur votre niveau.',
      'Mentionnez vos compétences les plus pertinentes pour le poste.',
      'Mettez à jour régulièrement vos compétences.'
    ]
  },
  5: {
    titre: '',
    points: [
      'Décrivez le contexte et le but du projet.',
      'Mettez en avant votre rôle et vos contributions.',
      'Ajoutez les technologies utilisées.',
      'Incluez les liens (Github, démo, site).'
    ]
  },
  6: {
    titre: '',
    points: [
      'Indiquez le niveau réel de chaque langue.',
      'Utilisez les niveaux standards (A1, A2, B1, B2, C1, C2).',
      "Mentionnez si c'est une langue maternelle."
    ]
  },
  7: {
    titre: 'Avant de terminer :',
    points: [
      'Relisez chaque section',
      'Vérifiez vos coordonnées',
      'Assurez-vous que le CV reflète bien votre profil'
    ]
  }
};

const NIVEAUX_SUGGERES = [
  { label: 'Débutant', plage: '0 - 25%', pourcentage: 20 },
  { label: 'Intermédiaire', plage: '26 - 50%', pourcentage: 45 },
  { label: 'Avancé', plage: '51 - 75%', pourcentage: 70 },
  { label: 'Expert', plage: '76 - 100%', pourcentage: 95 }
];

function genererPourcentages(): number[] {
  const valeurs: number[] = [];

  for (let valeur = 100; valeur >= 0; valeur -= 5) {
    valeurs.push(valeur);
  }

  return valeurs;
}

@Component({
  selector: 'app-candidat-profil',
  standalone: true,
  imports: [CommonModule, FormsModule, CvAssistantButton, CvAssistantDrawer, AiRewritePopover, ConfirmationModal],
  templateUrl: './candidat-profil.html',
  styleUrl: './candidat-profil.css'
})
export class CandidatProfil implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly cvProfilService = inject(CvProfilService);
  private readonly cvAiService = inject(CvAiService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly steps: StepDef[] = [
    { numero: 1, label: 'Informations personnelles', description: 'Vos coordonnées et votre profil' },
    { numero: 2, label: 'Expériences', description: 'Votre parcours professionnel' },
    { numero: 3, label: 'Formation', description: 'Vos diplômes et formations' },
    { numero: 4, label: 'Compétences', description: 'Ajoutez vos compétences techniques et humaines' },
    { numero: 5, label: 'Projets', description: 'Présentez vos réalisations clés' },
    { numero: 6, label: 'Langues', description: 'Indiquez vos langues et niveaux' },
    { numero: 7, label: 'Aperçu & Score', description: 'Vérifiez et téléchargez votre CV' }
  ];

  readonly niveauxLangue: NiveauLangue[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Natif'];
  readonly niveauxFormation: NiveauFormation[] = [
    'Baccalauréat', 'BTS/DUT', 'Licence', 'Master', 'Ingénieur', 'Doctorat', 'Certification', 'Autre'
  ];
  readonly labelsNiveauLangue = LABELS_NIVEAU_LANGUE;
  readonly typesContrat: TypeContrat[] = ['CDI', 'CDD', 'Stage', 'Alternance', 'Freelance', 'Bénévolat'];
  readonly moisOptions = MOIS;
  readonly anneeOptions = genererAnnees();
  readonly pourcentageOptions = genererPourcentages();
  readonly niveauxSuggeres = NIVEAUX_SUGGERES;

  stepActif = 1;
  cv: CvProfil = creerCvVide();
  chargement = false;
  enregistrement = false;
  message: { text: string; type: 'success' | 'error' } | null = null;
  nouvelleCompetenceHumaine = '';
  nouvelInteret = '';
  vueApercu: 'score' | 'document' = 'score';

  assistantOuvert = false;
  ameliorationsExperience: Record<number, EtatAmelioration> = {};
  ameliorationsFormation: Record<number, EtatAmelioration> = {};
  bulletsExperience: Record<number, EtatBullets> = {};

  champsInvalides = new Set<string>();
  elementASupprimer: SuppressionEnAttente | null = null;

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.chargement = true;

    this.cvProfilService.getMonCv()
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: cv => {
          this.cv = { ...creerCvVide(), ...cv };
        },
        error: erreur => {
          console.error(erreur);
          this.message = { text: 'Impossible de charger votre CV.', type: 'error' };
        }
      });
  }

  get utilisateur() {
    return this.authService.utilisateur();
  }

  get initiales(): string {
    const utilisateur = this.utilisateur;

    return utilisateur
      ? `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`.toLocaleUpperCase('fr-FR')
      : 'CD';
  }

  get aProposLongueur(): number {
    return this.cv.aPropos?.length ?? 0;
  }

  get stepCourantLabel(): string {
    return this.steps.find(step => step.numero === this.stepActif)?.label ?? '';
  }

  get conseilsEtape(): { titre: string; points: string[] } {
    return CONSEILS_PAR_ETAPE[this.stepActif] ?? CONSEILS_PAR_ETAPE[1];
  }

  get premiereExperience(): CvExperience | null {
    return this.cv.experiences[0] ?? null;
  }

  get premiereFormation(): CvFormation | null {
    return this.cv.formations[0] ?? null;
  }

  get sectionsRestantes(): StepDef[] {
    return this.steps.filter(step => step.numero > this.stepActif);
  }

  descriptionLongueur(item: AvecDescription): number {
    return item.description?.length ?? 0;
  }

  pourcentageLangue(niveau: NiveauLangue): number {
    return POURCENTAGE_NIVEAU_LANGUE[niveau] ?? 0;
  }

  formaterPeriode(
    debutMois: string,
    debutAnnee: string,
    finMois: string,
    finAnnee: string,
    enCours: boolean
  ): string {
    const debut = debutMois && debutAnnee ? `${debutMois}/${debutAnnee}` : '';

    if (enCours) {
      return debut ? `${debut} – Présent` : 'Présent';
    }

    const fin = finMois && finAnnee ? `${finMois}/${finAnnee}` : '';

    if (debut && fin) {
      return `${debut} – ${fin}`;
    }

    return debut || fin;
  }

  labelMois(valeur: string): string {
    return this.moisOptions.find(mois => mois.value === valeur)?.label ?? '';
  }

  formaterDateNaissance(date: string | null): string {
    if (!date) {
      return '';
    }

    const [annee, mois, jour] = date.split('-');

    return `${Number(jour)} ${this.labelMois(mois)} ${annee}`;
  }

  pointsLangue(niveau: NiveauLangue): boolean[] {
    const pointsRemplis = Math.round(this.pourcentageLangue(niveau) / 20);

    return Array.from({ length: 5 }, (_, index) => index < pointsRemplis);
  }

  iconeInteret(label: string): string {
    const cle = label.trim().toLocaleLowerCase('fr-FR');

    if (/(techno|informati|program|dev)/.test(cle)) {
      return '💻';
    }

    if (/(lecture|livre|lire)/.test(cle)) {
      return '📖';
    }

    if (/(voyage|voyager)/.test(cle)) {
      return '✈️';
    }

    if (/(musique|instrument|chant)/.test(cle)) {
      return '🎵';
    }

    if (/(sport|foot|course|fitness|gym)/.test(cle)) {
      return '⚽';
    }

    if (/(photo|image)/.test(cle)) {
      return '📷';
    }

    if (/(jeu|jouer|gaming)/.test(cle)) {
      return '🎮';
    }

    return '⭐';
  }

  lignesDescription(description: string): string[] {
    return (description ?? '')
      .split('\n')
      .map(ligne => ligne.replace(/^[-*]\s*/, '').replace(/^\d+\.\s*/, '').trim())
      .filter(ligne => ligne.length > 0);
  }

  imprimerCv(): void {
    window.print();
  }

  basculerApercu(vue: 'score' | 'document'): void {
    this.vueApercu = vue;
  }

  telechargerCv(): void {
    this.vueApercu = 'document';
    this.changeDetector.detectChanges();
    setTimeout(() => window.print());
  }

  get scoreInformationsPersonnelles(): number {
    const champs = [
      Boolean(this.cv.titreProfessionnel),
      Boolean(this.cv.localisation),
      Boolean(this.cv.dateNaissance),
      Boolean(this.cv.linkedin),
      Boolean(this.cv.github),
      Boolean(this.cv.aPropos && this.cv.aPropos.length >= 50),
      Boolean(this.cv.photoDataUrl),
      Boolean(this.utilisateur?.telephone)
    ];

    return this.scoreDepuisRatio(champs.filter(Boolean).length / champs.length);
  }

  get scoreExperiences(): number {
    return this.scoreListe(
      this.cv.experiences,
      experience => Boolean(
        experience.poste &&
        experience.entreprise &&
        experience.dateDebutMois &&
        experience.description &&
        experience.description.length > 20
      )
    );
  }

  get scoreFormation(): number {
    return this.scoreListe(
      this.cv.formations,
      formation => Boolean(formation.diplome && formation.etablissement && formation.dateDebutAnnee)
    );
  }

  get scoreCompetences(): number {
    const points = (this.cv.competences.length * 15) + (this.cv.competencesHumaines.length * 10);

    return Math.min(100, points);
  }

  get scoreProjets(): number {
    return this.scoreListe(
      this.cv.projets,
      projet => Boolean(projet.titre && projet.description && projet.technologies)
    );
  }

  get scoreLangues(): number {
    return Math.min(100, this.cv.langues.length * 35);
  }

  get scorePresentation(): number {
    const points = [
      this.cv.photoDataUrl ? 40 : 0,
      this.cv.aPropos && this.cv.aPropos.length >= 50 ? 40 : 0,
      this.cv.titreProfessionnel ? 20 : 0
    ];

    return points.reduce((total, valeur) => total + valeur, 0);
  }

  get detailScore(): Array<{ icone: string; label: string; valeur: number }> {
    return [
      { icone: '👤', label: 'Informations personnelles', valeur: this.scoreInformationsPersonnelles },
      { icone: '💼', label: 'Expériences', valeur: this.scoreExperiences },
      { icone: '🎓', label: 'Formation', valeur: this.scoreFormation },
      { icone: '</>', label: 'Compétences', valeur: this.scoreCompetences },
      { icone: '📁', label: 'Projets', valeur: this.scoreProjets },
      { icone: '🌐', label: 'Langues', valeur: this.scoreLangues },
      { icone: '🖼', label: 'Présentation & Mise en forme', valeur: this.scorePresentation }
    ];
  }

  get scoreGlobal(): number {
    const scores = this.detailScore.map(item => item.valeur);

    return Math.round(scores.reduce((total, valeur) => total + valeur, 0) / scores.length);
  }

  get scoreTone(): 'success' | 'warning' | 'danger' {
    const score = this.scoreGlobal;

    if (score >= 85) {
      return 'success';
    }

    if (score >= 65) {
      return 'warning';
    }

    return 'danger';
  }

  get scoreLabel(): string {
    const score = this.scoreGlobal;

    if (score >= 85) {
      return 'Très bon niveau !';
    }

    if (score >= 65) {
      return 'Bon niveau';
    }

    if (score >= 40) {
      return 'Niveau correct';
    }

    return 'À compléter';
  }

  get scoreDescription(): string {
    const score = this.scoreGlobal;

    if (score >= 85) {
      return 'Votre CV est solide et bien structuré. Quelques améliorations pourraient le rendre encore plus performant.';
    }

    if (score >= 65) {
      return 'Votre CV est sur la bonne voie. Complétez les sections restantes pour le renforcer.';
    }

    if (score >= 40) {
      return 'Votre CV a besoin de plus de contenu pour convaincre les recruteurs.';
    }

    return 'Complétez les différentes sections pour obtenir un premier score.';
  }

  get conseilsAmelioration(): Array<{ icone: string; titre: string; description: string; badge: 'Important' | 'Suggestion' | 'Excellent'; etape: number | null }> {
    const resumeComplet = Boolean(this.cv.aPropos && this.cv.aPropos.length >= 50);
    const realisationsChiffrees = this.cv.experiences.some(experience => /\d/.test(experience.description ?? ''));
    const competencesSuffisantes = this.cv.competences.length >= 5;
    const experienceSansDescription = this.cv.experiences.some(experience => !experience.description || experience.description.trim().length < 20);
    const projetSansTechnologies = this.cv.projets.some(projet => !projet.technologies || projet.technologies.trim().length === 0);

    const conseils: Array<{ icone: string; titre: string; description: string; badge: 'Important' | 'Suggestion' | 'Excellent'; etape: number | null }> = [
      {
        icone: '👤',
        titre: 'Ajoutez un résumé professionnel',
        description: 'Un résumé en haut de CV peut mieux mettre en valeur votre profil.',
        badge: resumeComplet ? 'Excellent' : 'Important',
        etape: resumeComplet ? null : 1
      },
      {
        icone: '🔗',
        titre: 'GitHub non renseigné',
        description: 'Ajoutez le lien vers votre profil GitHub pour montrer vos projets.',
        badge: this.cv.github ? 'Excellent' : 'Suggestion',
        etape: this.cv.github ? null : 1
      },
      {
        icone: '💼',
        titre: 'Expérience sans description',
        description: 'Certaines expériences manquent de détails sur vos missions et réalisations.',
        badge: experienceSansDescription ? 'Important' : 'Excellent',
        etape: experienceSansDescription ? 2 : null
      },
      {
        icone: '📈',
        titre: 'Quantifiez vos réalisations',
        description: 'Utilisez des chiffres et résultats concrets dans vos expériences et projets.',
        badge: realisationsChiffrees ? 'Excellent' : 'Important',
        etape: realisationsChiffrees ? null : 2
      },
      {
        icone: '</>',
        titre: 'Compétences techniques limitées',
        description: `Seulement ${this.cv.competences.length} compétence(s) technique(s) renseignée(s).`,
        badge: competencesSuffisantes ? 'Excellent' : 'Suggestion',
        etape: competencesSuffisantes ? null : 4
      },
      {
        icone: '📁',
        titre: 'Projet sans technologies',
        description: 'Précisez les technologies utilisées pour chacun de vos projets.',
        badge: projetSansTechnologies ? 'Suggestion' : 'Excellent',
        etape: projetSansTechnologies ? 5 : null
      },
      {
        icone: '🌐',
        titre: 'Niveau de langue non précisé',
        description: "Ajoutez au moins une langue avec son niveau pour compléter votre profil.",
        badge: this.cv.langues.length > 0 ? 'Excellent' : 'Important',
        etape: this.cv.langues.length > 0 ? null : 6
      }
    ];

    return conseils;
  }

  private scoreDepuisRatio(ratio: number): number {
    return Math.round(ratio * 100);
  }

  private scoreListe<T>(items: T[], estComplet: (item: T) => boolean): number {
    if (items.length === 0) {
      return 0;
    }

    const scoreQuantite = Math.min(items.length * 25, 60);
    const ratioCompletude = items.filter(estComplet).length / items.length;
    const scoreQualite = ratioCompletude * 40;

    return Math.round(scoreQuantite + scoreQualite);
  }

  iconeEtape(numero: number): string {
    return ICONES_ETAPE[numero] ?? '•';
  }

  allerAuStep(numero: number): void {
    this.stepActif = numero;
  }

  stepSuivant(): void {
    if (!this.validerEtapeCourante()) {
      return;
    }

    this.enregistrerEtape(() => {
      if (this.stepActif < this.steps.length) {
        this.stepActif += 1;
      }
    });
  }

  champInvalide(cle: string): boolean {
    return this.champsInvalides.has(cle);
  }

  private validerEtapeCourante(): boolean {
    this.champsInvalides.clear();

    if (this.stepActif === 1 && !this.cv.localisation?.trim()) {
      this.champsInvalides.add('localisation');
    }

    if (this.stepActif === 2) {
      this.cv.experiences.forEach((experience, index) => {
        if (!experience.poste?.trim()) {
          this.champsInvalides.add(`exp-poste-${index}`);
        }
        if (!experience.entreprise?.trim()) {
          this.champsInvalides.add(`exp-entreprise-${index}`);
        }
        if (!experience.dateDebutMois || !experience.dateDebutAnnee) {
          this.champsInvalides.add(`exp-date-${index}`);
        }
        if (!experience.description?.trim()) {
          this.champsInvalides.add(`exp-description-${index}`);
        }
      });
    }

    if (this.stepActif === 3) {
      this.cv.formations.forEach((formation, index) => {
        if (!formation.diplome?.trim()) {
          this.champsInvalides.add(`form-diplome-${index}`);
        }
        if (!formation.etablissement?.trim()) {
          this.champsInvalides.add(`form-etablissement-${index}`);
        }
        if (!formation.dateDebutMois || !formation.dateDebutAnnee) {
          this.champsInvalides.add(`form-date-${index}`);
        }
      });
    }

    if (this.champsInvalides.size > 0) {
      this.message = {
        text: 'Veuillez compléter les champs obligatoires (marqués *) avant de continuer.',
        type: 'error'
      };
      return false;
    }

    return true;
  }

  stepPrecedent(): void {
    if (this.stepActif > 1) {
      this.stepActif -= 1;
    }
  }

  enregistrerEtape(surSucces?: () => void): void {
    this.enregistrement = true;
    this.message = null;

    this.cvProfilService.enregistrer(this.cv)
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: cv => {
          this.cv = { ...creerCvVide(), ...cv };
          this.message = { text: 'Enregistré avec succès.', type: 'success' };
          surSucces?.();
        },
        error: erreur => {
          console.error(erreur);
          this.message = { text: "Erreur lors de l'enregistrement.", type: 'error' };
        }
      });
  }

  onPhotoSelectionnee(event: Event): void {
    const input = event.target as HTMLInputElement;
    const fichier = input.files?.[0];

    if (!fichier) {
      return;
    }

    if (fichier.size > 2 * 1024 * 1024) {
      this.message = { text: 'La photo ne doit pas dépasser 2 Mo.', type: 'error' };
      return;
    }

    const lecteur = new FileReader();

    lecteur.onload = () => {
      this.cv.photoDataUrl = lecteur.result as string;
      this.changeDetector.detectChanges();
    };
    lecteur.readAsDataURL(fichier);
  }

  ajouterExperience(): void {
    this.cv.experiences = [
      ...this.cv.experiences,
      {
        poste: '',
        entreprise: '',
        lieu: '',
        typeContrat: '',
        dateDebutMois: '',
        dateDebutAnnee: '',
        dateFinMois: '',
        dateFinAnnee: '',
        enCours: false,
        description: ''
      }
    ];
  }

  supprimerExperience(index: number): void {
    this.cv.experiences = this.cv.experiences.filter((_, i) => i !== index);
  }

  formaterTexte(
    textarea: HTMLTextAreaElement,
    item: AvecDescription,
    style: FormatTexte
  ): void {
    const debut = textarea.selectionStart;
    const fin = textarea.selectionEnd;
    const valeur = item.description ?? '';
    const selection = valeur.slice(debut, fin);

    let remplacement = selection;

    switch (style) {
      case 'bold':
        remplacement = `**${selection || 'texte en gras'}**`;
        break;
      case 'italic':
        remplacement = `_${selection || 'texte en italique'}_`;
        break;
      case 'underline':
        remplacement = `__${selection || 'texte souligné'}__`;
        break;
      case 'bullet':
        remplacement = (selection || 'élément de liste')
          .split('\n')
          .map(ligne => `- ${ligne}`)
          .join('\n');
        break;
      case 'numbered':
        remplacement = (selection || 'élément de liste')
          .split('\n')
          .map((ligne, index) => `${index + 1}. ${ligne}`)
          .join('\n');
        break;
      case 'link': {
        const url = window.prompt('Lien à insérer (https://...)', 'https://');

        if (!url) {
          return;
        }

        remplacement = `[${selection || 'lien'}](${url})`;
        break;
      }
    }

    item.description = valeur.slice(0, debut) + remplacement + valeur.slice(fin);

    setTimeout(() => {
      textarea.focus();
      const position = debut + remplacement.length;
      textarea.setSelectionRange(position, position);
    });
  }

  ajouterFormation(): void {
    this.cv.formations = [
      ...this.cv.formations,
      {
        diplome: '',
        etablissement: '',
        domaine: '',
        niveau: '',
        dateDebutMois: '',
        dateDebutAnnee: '',
        dateFinMois: '',
        dateFinAnnee: '',
        enCours: false,
        description: ''
      }
    ];
  }

  supprimerFormation(index: number): void {
    this.cv.formations = this.cv.formations.filter((_, i) => i !== index);
  }

  ajouterCompetence(): void {
    this.cv.competences = [
      ...this.cv.competences,
      { nom: '', niveau: 50 }
    ];
  }

  supprimerCompetence(index: number): void {
    this.cv.competences = this.cv.competences.filter((_, i) => i !== index);
  }

  ajouterCompetenceHumaine(): void {
    const valeur = this.nouvelleCompetenceHumaine.trim();

    if (!valeur || this.cv.competencesHumaines.includes(valeur)) {
      this.nouvelleCompetenceHumaine = '';
      return;
    }

    this.cv.competencesHumaines = [...this.cv.competencesHumaines, valeur];
    this.nouvelleCompetenceHumaine = '';
  }

  supprimerCompetenceHumaine(index: number): void {
    this.cv.competencesHumaines = this.cv.competencesHumaines.filter((_, i) => i !== index);
  }

  ajouterInteret(): void {
    const valeur = this.nouvelInteret.trim();

    if (!valeur || this.cv.interets.includes(valeur)) {
      this.nouvelInteret = '';
      return;
    }

    this.cv.interets = [...this.cv.interets, valeur];
    this.nouvelInteret = '';
  }

  supprimerInteret(index: number): void {
    this.cv.interets = this.cv.interets.filter((_, i) => i !== index);
  }

  ajouterProjet(): void {
    this.cv.projets = [
      ...this.cv.projets,
      { titre: '', description: '', lien: '', technologies: '', dateMois: '', dateAnnee: '' }
    ];
  }

  supprimerProjet(index: number): void {
    this.cv.projets = this.cv.projets.filter((_, i) => i !== index);
  }

  ajouterLangue(): void {
    this.cv.langues = [
      ...this.cv.langues,
      { langue: '', niveau: 'B1' }
    ];
  }

  supprimerLangue(index: number): void {
    this.cv.langues = this.cv.langues.filter((_, i) => i !== index);
  }

  ajouterCertification(): void {
    this.cv.certifications = [
      ...this.cv.certifications,
      { nom: '', organisme: '', annee: '' }
    ];
  }

  supprimerCertification(index: number): void {
    this.cv.certifications = this.cv.certifications.filter((_, i) => i !== index);
  }

  // --- Assistant CV IA ---

  fermerAssistant(): void {
    this.assistantOuvert = false;
  }

  onAiDataApplied(evenement: CvAiAppliedEvent): void {
    const scoreAvant = this.scoreGlobal;
    const donnees = evenement.data;

    if (evenement.resume && !this.cv.aPropos) {
      this.cv.aPropos = evenement.resume;
    }

    if (donnees.personalInfo) {
      const info = donnees.personalInfo;
      if (info.titreProfessionnel && !this.cv.titreProfessionnel) {
        this.cv.titreProfessionnel = info.titreProfessionnel;
      }
      if (info.localisation && !this.cv.localisation) {
        this.cv.localisation = info.localisation;
      }
      if (info.linkedin && !this.cv.linkedin) {
        this.cv.linkedin = info.linkedin;
      }
      if (info.github && !this.cv.github) {
        this.cv.github = info.github;
      }
    }

    if (donnees.summary && !this.cv.aPropos) {
      this.cv.aPropos = donnees.summary;
    }

    for (const experience of donnees.experiences) {
      this.cv.experiences = [
        ...this.cv.experiences,
        {
          poste: experience.poste ?? '',
          entreprise: experience.entreprise ?? '',
          lieu: experience.lieu ?? '',
          typeContrat: this.typesContrat.includes(experience.typeContrat as TypeContrat)
            ? (experience.typeContrat as TypeContrat)
            : '',
          dateDebutMois: experience.dateDebutMois ?? '',
          dateDebutAnnee: experience.dateDebutAnnee ?? '',
          dateFinMois: experience.dateFinMois ?? '',
          dateFinAnnee: experience.dateFinAnnee ?? '',
          enCours: Boolean(experience.enCours),
          description: this.formaterListePuces(experience.missions)
        }
      ];
    }

    for (const formation of donnees.education) {
      this.cv.formations = [
        ...this.cv.formations,
        {
          diplome: formation.diplome ?? '',
          etablissement: formation.etablissement ?? '',
          domaine: formation.domaine ?? '',
          niveau: this.niveauxFormation.includes(formation.niveau as NiveauFormation)
            ? (formation.niveau as NiveauFormation)
            : '',
          dateDebutMois: formation.dateDebutMois ?? '',
          dateDebutAnnee: formation.dateDebutAnnee ?? '',
          dateFinMois: formation.dateFinMois ?? '',
          dateFinAnnee: formation.dateFinAnnee ?? '',
          enCours: Boolean(formation.enCours),
          description: formation.description ?? ''
        }
      ];
    }

    for (const competence of donnees.technicalSkills) {
      if (!this.cv.competences.some(existant => this.memeTexte(existant.nom, competence.nom))) {
        this.cv.competences = [
          ...this.cv.competences,
          { nom: competence.nom, niveau: competence.niveau ?? 50 }
        ];
      }
    }

    for (const competence of donnees.softSkills) {
      if (!this.cv.competencesHumaines.some(existant => this.memeTexte(existant, competence.nom))) {
        this.cv.competencesHumaines = [...this.cv.competencesHumaines, competence.nom];
      }
    }

    for (const projet of donnees.projects) {
      this.cv.projets = [
        ...this.cv.projets,
        {
          titre: projet.titre ?? '',
          description: projet.description ?? '',
          lien: projet.lien ?? '',
          technologies: (projet.technologies ?? []).join(', '),
          dateMois: projet.dateMois ?? '',
          dateAnnee: projet.dateAnnee ?? ''
        }
      ];
    }

    for (const langue of donnees.languages) {
      if (!this.cv.langues.some(existante => this.memeTexte(existante.langue, langue.langue))) {
        this.cv.langues = [
          ...this.cv.langues,
          {
            langue: langue.langue,
            niveau: this.niveauxLangue.includes(langue.niveau) ? langue.niveau : 'B1'
          }
        ];
      }
    }

    for (const certification of donnees.certifications) {
      if (!this.cv.certifications.some(existante => this.memeTexte(existante.nom, certification.nom))) {
        this.cv.certifications = [
          ...this.cv.certifications,
          {
            nom: certification.nom ?? '',
            organisme: certification.organisme ?? '',
            annee: certification.annee ?? ''
          }
        ];
      }
    }

    this.enregistrerEtape(() => {
      const scoreApres = this.scoreGlobal;
      const delta = scoreApres - scoreAvant;

      this.message = {
        text: delta > 0
          ? `CV mis à jour avec succès ✨ Votre score est passé de ${scoreAvant} à ${scoreApres} (+${delta} points)`
          : 'CV mis à jour avec succès ✨',
        type: 'success'
      };
    });
  }

  private formaterListePuces(lignes: string[] | undefined): string {
    return (lignes ?? [])
      .filter(ligne => ligne && ligne.trim().length > 0)
      .map(ligne => `- ${ligne.trim()}`)
      .join('\n');
  }

  private memeTexte(a: string, b: string): boolean {
    return a.trim().toLocaleLowerCase('fr-FR') === b.trim().toLocaleLowerCase('fr-FR');
  }

  ameliorerDescriptionExperience(index: number): void {
    const experience = this.cv.experiences[index];

    if (!experience?.description) {
      return;
    }

    this.ameliorationsExperience[index] = { chargement: true, erreur: null, original: experience.description, suggestion: '' };

    const contexte = [experience.poste, experience.entreprise].filter(Boolean).join(' chez ');

    this.cvAiService.ameliorerTexte(experience.description, contexte).subscribe({
      next: reponse => {
        this.ameliorationsExperience[index] = {
          chargement: false,
          erreur: null,
          original: reponse.original,
          suggestion: reponse.suggestion
        };
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.ameliorationsExperience[index] = {
          chargement: false,
          erreur: "Impossible d'améliorer ce texte pour le moment.",
          original: experience.description,
          suggestion: ''
        };
        this.changeDetector.detectChanges();
      }
    });
  }

  utiliserAmeliorationExperience(index: number): void {
    const etat = this.ameliorationsExperience[index];

    if (!etat) {
      return;
    }

    this.cv.experiences[index].description = etat.suggestion;
    delete this.ameliorationsExperience[index];
  }

  fermerAmeliorationExperience(index: number): void {
    delete this.ameliorationsExperience[index];
  }

  ameliorerDescriptionFormation(index: number): void {
    const formation = this.cv.formations[index];

    if (!formation?.description) {
      return;
    }

    this.ameliorationsFormation[index] = { chargement: true, erreur: null, original: formation.description, suggestion: '' };

    const contexte = [formation.diplome, formation.etablissement].filter(Boolean).join(' - ');

    this.cvAiService.ameliorerTexte(formation.description, contexte).subscribe({
      next: reponse => {
        this.ameliorationsFormation[index] = {
          chargement: false,
          erreur: null,
          original: reponse.original,
          suggestion: reponse.suggestion
        };
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.ameliorationsFormation[index] = {
          chargement: false,
          erreur: "Impossible d'améliorer ce texte pour le moment.",
          original: formation.description,
          suggestion: ''
        };
        this.changeDetector.detectChanges();
      }
    });
  }

  utiliserAmeliorationFormation(index: number): void {
    const etat = this.ameliorationsFormation[index];

    if (!etat) {
      return;
    }

    this.cv.formations[index].description = etat.suggestion;
    delete this.ameliorationsFormation[index];
  }

  fermerAmeliorationFormation(index: number): void {
    delete this.ameliorationsFormation[index];
  }

  genererRealisationsExperience(index: number): void {
    const experience = this.cv.experiences[index];

    if (!experience) {
      return;
    }

    this.bulletsExperience[index] = { chargement: true, erreur: null, bullets: [] };

    this.cvAiService.genererRealisations(experience.poste, experience.entreprise, experience.description).subscribe({
      next: reponse => {
        this.bulletsExperience[index] = { chargement: false, erreur: null, bullets: reponse.bullets };
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.bulletsExperience[index] = {
          chargement: false,
          erreur: 'Impossible de générer des réalisations pour le moment.',
          bullets: []
        };
        this.changeDetector.detectChanges();
      }
    });
  }

  utiliserBulletsExperience(index: number): void {
    const etat = this.bulletsExperience[index];

    if (!etat) {
      return;
    }

    const lignes = etat.bullets.map(point => `- ${point}`).join('\n');
    const experience = this.cv.experiences[index];

    experience.description = experience.description ? `${experience.description}\n${lignes}` : lignes;
    delete this.bulletsExperience[index];
  }

  fermerBulletsExperience(index: number): void {
    delete this.bulletsExperience[index];
  }

  corrigerConseil(etape: number): void {
    this.allerAuStep(etape);
  }

  // --- Confirmation avant suppression ---

  demanderSuppressionExperience(index: number): void {
    const experience = this.cv.experiences[index];
    const label = experience?.poste?.trim() || `Expérience n°${index + 1}`;
    this.elementASupprimer = { type: 'experience', index, label };
  }

  demanderSuppressionFormation(index: number): void {
    const formation = this.cv.formations[index];
    const label = formation?.diplome?.trim() || `Formation n°${index + 1}`;
    this.elementASupprimer = { type: 'formation', index, label };
  }

  demanderSuppressionCompetence(index: number): void {
    const competence = this.cv.competences[index];
    const label = competence?.nom?.trim() || `Compétence n°${index + 1}`;
    this.elementASupprimer = { type: 'competence', index, label };
  }

  demanderSuppressionProjet(index: number): void {
    const projet = this.cv.projets[index];
    const label = projet?.titre?.trim() || `Projet n°${index + 1}`;
    this.elementASupprimer = { type: 'projet', index, label };
  }

  demanderSuppressionLangue(index: number): void {
    const langue = this.cv.langues[index];
    const label = langue?.langue?.trim() || `Langue n°${index + 1}`;
    this.elementASupprimer = { type: 'langue', index, label };
  }

  demanderSuppressionCertification(index: number): void {
    const certification = this.cv.certifications[index];
    const label = certification?.nom?.trim() || `Certification n°${index + 1}`;
    this.elementASupprimer = { type: 'certification', index, label };
  }

  get messageConfirmationSuppression(): string {
    return this.elementASupprimer
      ? `Voulez-vous vraiment supprimer « ${this.elementASupprimer.label} » ? Cette action est irréversible.`
      : '';
  }

  annulerSuppression(): void {
    this.elementASupprimer = null;
  }

  confirmerSuppression(): void {
    const suppression = this.elementASupprimer;

    if (!suppression) {
      return;
    }

    switch (suppression.type) {
      case 'experience':
        this.supprimerExperience(suppression.index);
        break;
      case 'formation':
        this.supprimerFormation(suppression.index);
        break;
      case 'competence':
        this.supprimerCompetence(suppression.index);
        break;
      case 'projet':
        this.supprimerProjet(suppression.index);
        break;
      case 'langue':
        this.supprimerLangue(suppression.index);
        break;
      case 'certification':
        this.supprimerCertification(suppression.index);
        break;
    }

    this.elementASupprimer = null;
  }
}

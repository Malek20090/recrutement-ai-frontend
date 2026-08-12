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
import { CvProfilService } from '../../../core/services/cv-profil.service';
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
  imports: [CommonModule, FormsModule],
  templateUrl: './candidat-profil.html',
  styleUrl: './candidat-profil.css'
})
export class CandidatProfil implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly cvProfilService = inject(CvProfilService);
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

  get conseilsAmelioration(): Array<{ icone: string; titre: string; description: string; badge: 'Important' | 'Suggestion' | 'Excellent' }> {
    const resumeComplet = Boolean(this.cv.aPropos && this.cv.aPropos.length >= 50);
    const realisationsChiffrees = this.cv.experiences.some(experience => /\d/.test(experience.description ?? ''));
    const competencesSuffisantes = this.cv.competences.length >= 5;

    return [
      {
        icone: '👤',
        titre: 'Ajoutez un résumé professionnel',
        description: 'Un résumé en haut de CV peut mieux mettre en valeur votre profil.',
        badge: resumeComplet ? 'Excellent' : 'Important'
      },
      {
        icone: '📈',
        titre: 'Quantifiez vos réalisations',
        description: 'Utilisez des chiffres et résultats concrets dans vos expériences et projets.',
        badge: realisationsChiffrees ? 'Excellent' : 'Important'
      },
      {
        icone: '</>',
        titre: 'Compétences manquantes',
        description: 'Certaines compétences recherchées dans votre domaine pourraient être ajoutées.',
        badge: competencesSuffisantes ? 'Excellent' : 'Suggestion'
      },
      {
        icone: '🔍',
        titre: 'Optimisez vos mots-clés',
        description: "Votre CV pourrait être mieux aligné avec les offres d'emploi actuelles.",
        badge: 'Suggestion'
      },
      {
        icone: '✅',
        titre: "Vérifiez l'orthographe et la grammaire",
        description: 'Aucune erreur majeure détectée. Bravo !',
        badge: 'Excellent'
      }
    ];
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
    this.enregistrerEtape(() => {
      if (this.stepActif < this.steps.length) {
        this.stepActif += 1;
      }
    });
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
}

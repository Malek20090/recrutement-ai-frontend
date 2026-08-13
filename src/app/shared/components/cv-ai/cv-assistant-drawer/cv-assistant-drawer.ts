import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { CvAiService } from '../../../../core/services/cv-ai.service';
import {
  CategorieDetectee,
  ChatMessage,
  ChatMessageAssistant,
  ChatTurn,
  DetectedCVData,
  detectedDataVide
} from '../../../models/cv-ai.model';

export interface CvAiAppliedEvent {
  data: DetectedCVData;
  resume?: string;
}

const SOUS_MESSAGES_CHARGEMENT = [
  'Analyse de votre parcours…',
  'Identification des expériences…',
  'Recherche des compétences…',
  'Analyse des formations…',
  'Organisation des informations…'
];

interface ItemRef {
  categorie: CategorieDetectee;
  index: number;
}

@Component({
  selector: 'app-cv-assistant-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cv-assistant-drawer.html',
  styleUrl: './cv-assistant-drawer.css'
})
export class CvAssistantDrawer implements OnDestroy {
  private readonly cvAiService = inject(CvAiService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  @Input() open = false;
  @Output() closed = new EventEmitter<void>();
  @Output() applied = new EventEmitter<CvAiAppliedEvent>();

  readonly messages: ChatMessage[] = [];
  texte = '';
  chargement = false;
  erreur: string | null = null;
  sousMessageIndex = 0;

  resumeChargement = false;
  resumeErreur: string | null = null;

  private minuteur: ReturnType<typeof setInterval> | null = null;

  ngOnDestroy(): void {
    this.arreterAnimationChargement();
  }

  fermer(): void {
    this.closed.emit();
  }

  vider(): void {
    this.texte = '';
  }

  onComposerKeydown(evenement: Event): void {
    const clavier = evenement as KeyboardEvent;

    if (clavier.ctrlKey || clavier.metaKey) {
      this.analyser();
    }
  }

  analyser(): void {
    const texteEnvoye = this.texte.trim();

    if (!texteEnvoye || this.chargement) {
      return;
    }

    this.messages.push({ role: 'user', texte: texteEnvoye });
    this.texte = '';
    this.chargement = true;
    this.erreur = null;
    this.demarrerAnimationChargement();

    const historique = this.construireHistorique();

    this.cvAiService.analyser(texteEnvoye, historique).subscribe({
      next: reponse => {
        this.arreterAnimationChargement();
        this.chargement = false;

        const message: ChatMessageAssistant = {
          role: 'assistant',
          texte: reponse.message,
          donnees: reponse.detectedData,
          itemsDetectedCount: reponse.itemsDetectedCount,
          warnings: reponse.warnings,
          suggestions: reponse.suggestions
        };

        this.selections.set(message, this.construireSelectionInitiale(reponse.detectedData));
        this.appliques.set(message, new Set());
        this.edites.set(message, new Set());
        this.messages.push(message);
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.arreterAnimationChargement();
        this.chargement = false;
        this.erreur = "L'analyse a échoué. Vérifiez votre connexion et réessayez.";
        this.changeDetector.detectChanges();
      }
    });
  }

  genererResume(): void {
    if (this.resumeChargement) {
      return;
    }

    this.resumeChargement = true;
    this.resumeErreur = null;

    this.cvAiService.genererResume().subscribe({
      next: reponse => {
        this.resumeChargement = false;

        const message: ChatMessageAssistant = {
          role: 'assistant',
          texte: 'Voici quelques propositions de résumé professionnel basées sur votre profil :',
          suggestions: reponse.suggestions
        };

        this.messages.push(message);
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.resumeChargement = false;
        this.resumeErreur = 'Impossible de générer un résumé pour le moment.';
        this.changeDetector.detectChanges();
      }
    });
  }

  choisirResume(suggestion: string): void {
    this.applied.emit({ data: detectedDataVide(), resume: suggestion });
  }

  // --- Sélection / édition par carte ---

  private readonly selections = new Map<ChatMessageAssistant, Set<string>>();
  private readonly appliques = new Map<ChatMessageAssistant, Set<string>>();
  private readonly edites = new Map<ChatMessageAssistant, Set<string>>();
  private readonly personalAppliques = new Set<ChatMessageAssistant>();
  private readonly cartesAnnulees = new Set<ChatMessageAssistant>();

  private idItem(categorie: CategorieDetectee, index: number): string {
    return `${categorie}:${index}`;
  }

  estSelectionne(message: ChatMessageAssistant, categorie: CategorieDetectee, index: number): boolean {
    return this.selections.get(message)?.has(this.idItem(categorie, index)) ?? false;
  }

  estApplique(message: ChatMessageAssistant, categorie: CategorieDetectee, index: number): boolean {
    return this.appliques.get(message)?.has(this.idItem(categorie, index)) ?? false;
  }

  estEnEdition(message: ChatMessageAssistant, categorie: CategorieDetectee, index: number): boolean {
    return this.edites.get(message)?.has(this.idItem(categorie, index)) ?? false;
  }

  estPersonalApplique(message: ChatMessageAssistant): boolean {
    return this.personalAppliques.has(message);
  }

  estAnnulee(message: ChatMessageAssistant): boolean {
    return this.cartesAnnulees.has(message);
  }

  toggleSelection(message: ChatMessageAssistant, categorie: CategorieDetectee, index: number): void {
    if (this.estApplique(message, categorie, index)) {
      return;
    }

    const id = this.idItem(categorie, index);
    const set = this.selections.get(message);

    if (!set) {
      return;
    }

    if (set.has(id)) {
      set.delete(id);
    } else {
      set.add(id);
    }
  }

  basculerEdition(message: ChatMessageAssistant, categorie: CategorieDetectee, index: number): void {
    const id = this.idItem(categorie, index);
    const set = this.edites.get(message);

    if (!set) {
      return;
    }

    if (set.has(id)) {
      set.delete(id);
    } else {
      set.add(id);
    }
  }

  ajouterUnItem(message: ChatMessageAssistant, categorie: CategorieDetectee, index: number): void {
    if (!message.donnees || this.estApplique(message, categorie, index)) {
      return;
    }

    const payload = this.construirePayload(message.donnees, [{ categorie, index }], false);
    this.applied.emit({ data: payload });

    const id = this.idItem(categorie, index);
    this.appliques.get(message)?.add(id);
    this.selections.get(message)?.delete(id);
  }

  ajouterInfosPersonnelles(message: ChatMessageAssistant): void {
    if (!message.donnees || this.estPersonalApplique(message)) {
      return;
    }

    const payload = this.construirePayload(message.donnees, [], true);
    this.applied.emit({ data: payload });
    this.personalAppliques.add(message);
  }

  ajouterCategorieSelectionnee(message: ChatMessageAssistant, categorie: CategorieDetectee): void {
    if (!message.donnees) {
      return;
    }

    const selections = this.selections.get(message);
    const appliques = this.appliques.get(message) ?? new Set<string>();

    if (!selections) {
      return;
    }

    const items: ItemRef[] = Array.from(selections)
      .filter(id => id.startsWith(`${categorie}:`) && !appliques.has(id))
      .map(id => ({ categorie, index: Number(id.split(':')[1]) }));

    if (items.length === 0) {
      return;
    }

    const payload = this.construirePayload(message.donnees, items, false);
    this.applied.emit({ data: payload });

    for (const item of items) {
      appliques.add(this.idItem(item.categorie, item.index));
    }
    this.appliques.set(message, appliques);
  }

  compteSelectionCategorie(message: ChatMessageAssistant, categorie: CategorieDetectee): number {
    const selections = this.selections.get(message);
    const appliques = this.appliques.get(message);

    if (!selections) {
      return 0;
    }

    return Array.from(selections)
      .filter(id => id.startsWith(`${categorie}:`) && !(appliques?.has(id) ?? false))
      .length;
  }

  ajouterTout(message: ChatMessageAssistant): void {
    if (!message.donnees) {
      return;
    }

    const selections = this.selections.get(message);
    const appliques = this.appliques.get(message) ?? new Set<string>();

    if (!selections) {
      return;
    }

    const items: ItemRef[] = Array.from(selections)
      .filter(id => !appliques.has(id))
      .map(id => {
        const [categorie, indexTexte] = id.split(':');
        return { categorie: categorie as CategorieDetectee, index: Number(indexTexte) };
      });

    const inclurePersonal = !this.estPersonalApplique(message)
      && Boolean(message.donnees.personalInfo || message.donnees.summary);

    if (items.length === 0 && !inclurePersonal) {
      return;
    }

    const payload = this.construirePayload(message.donnees, items, inclurePersonal);
    this.applied.emit({ data: payload });

    for (const item of items) {
      appliques.add(this.idItem(item.categorie, item.index));
    }
    this.appliques.set(message, appliques);
    this.selections.set(message, new Set());

    if (inclurePersonal) {
      this.personalAppliques.add(message);
    }

    message.appliquee = true;
  }

  annulerTout(message: ChatMessageAssistant): void {
    this.cartesAnnulees.add(message);
  }

  private construireSelectionInitiale(data: DetectedCVData): Set<string> {
    const ids: string[] = [];

    data.experiences.forEach((_, index) => ids.push(this.idItem('experience', index)));
    data.education.forEach((_, index) => ids.push(this.idItem('education', index)));
    data.technicalSkills.forEach((_, index) => ids.push(this.idItem('technicalSkill', index)));
    data.softSkills.forEach((_, index) => ids.push(this.idItem('softSkill', index)));
    data.projects.forEach((_, index) => ids.push(this.idItem('project', index)));
    data.languages.forEach((_, index) => ids.push(this.idItem('language', index)));
    data.certifications.forEach((_, index) => ids.push(this.idItem('certification', index)));

    return new Set(ids);
  }

  private construirePayload(
    donnees: DetectedCVData,
    items: ItemRef[],
    inclurePersonal: boolean
  ): DetectedCVData {
    const parCategorie = (categorie: CategorieDetectee): number[] =>
      items.filter(item => item.categorie === categorie).map(item => item.index);

    return {
      personalInfo: inclurePersonal ? donnees.personalInfo : null,
      summary: inclurePersonal ? donnees.summary : null,
      experiences: parCategorie('experience').map(index => donnees.experiences[index]),
      education: parCategorie('education').map(index => donnees.education[index]),
      technicalSkills: parCategorie('technicalSkill').map(index => donnees.technicalSkills[index]),
      softSkills: parCategorie('softSkill').map(index => donnees.softSkills[index]),
      projects: parCategorie('project').map(index => donnees.projects[index]),
      languages: parCategorie('language').map(index => donnees.languages[index]),
      certifications: parCategorie('certification').map(index => donnees.certifications[index]),
      links: inclurePersonal ? donnees.links : []
    };
  }

  private construireHistorique(): ChatTurn[] {
    return this.messages
      .slice(-8)
      .map(message => ({
        role: message.role,
        content: message.texte
      }));
  }

  private demarrerAnimationChargement(): void {
    this.sousMessageIndex = 0;
    this.minuteur = setInterval(() => {
      this.sousMessageIndex = (this.sousMessageIndex + 1) % SOUS_MESSAGES_CHARGEMENT.length;
      this.changeDetector.detectChanges();
    }, 1800);
  }

  private arreterAnimationChargement(): void {
    if (this.minuteur) {
      clearInterval(this.minuteur);
      this.minuteur = null;
    }
  }

  get sousMessageActuel(): string {
    return SOUS_MESSAGES_CHARGEMENT[this.sousMessageIndex];
  }
}

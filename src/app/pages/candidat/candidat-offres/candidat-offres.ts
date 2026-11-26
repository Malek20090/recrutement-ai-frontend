import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  finalize,
  forkJoin,
  of
} from 'rxjs';
import { catchError } from 'rxjs/operators';

import { AuthService } from '../../../core/services/auth.service';
import { CandidatureService } from '../../../core/services/candidature.service';
import { OffreService } from '../../../core/services/offre.service';
import { Candidature } from '../../../shared/models/candidature.model';
import { Offre } from '../../../shared/components/models/offre.model';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { environment } from '../../../../environments/environment';

const TECHNOLOGIES_CONNUES = [
  'React', 'Angular', 'Vue.js', 'Node.js', 'TypeScript', 'JavaScript', 'Python', 'Java',
  'Spring Boot', 'Spring', 'Django', 'Flask', 'PHP', 'Laravel', 'Symfony', 'SQL', 'MongoDB',
  'PostgreSQL', 'MySQL', 'AWS', 'Azure', 'Docker', 'Kubernetes', 'Git', 'Figma', 'UI/UX',
  'Excel', 'Power BI', 'Tableau', 'SAP', 'C#', '.NET', 'Swift', 'Kotlin', 'Flutter', 'GraphQL',
  'Redux', 'Tailwind', 'Sass'
];

const MOTS_CLES_TELETRAVAIL = ['télétravail', 'remote', 'hybride', 'distance'];

const COULEURS_CATEGORIES = ['#6366F1', '#10B981', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6', '#94A3B8'];

interface OffreEnrichie {
  offre: Offre;
  technologies: string[];
  teletravail: boolean;
  publieeLe: Date | null;
  estNouvelle: boolean;
}

interface EntrepriseAgregat {
  nom: string;
  nombreOffres: number;
}

interface CategorieAgregat {
  nom: string;
  nombre: number;
  pourcentage: number;
  couleur: string;
}

@Component({
  selector: 'app-candidat-offres',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StatCard, PageHeader],
  templateUrl: './candidat-offres.html',
  styleUrl: './candidat-offres.css'
})
export class CandidatOffres implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly offreService = inject(OffreService);
  private readonly candidatureService = inject(CandidatureService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly route = inject(ActivatedRoute);

  chargement = false;
  erreur: string | null = null;

  offresBrutes: Offre[] = [];
  mesCandidatures: Candidature[] = [];

  texteRecherche = '';
  categorieChoisie = '';
  lieuChoisi = '';
  contratChoisi = '';
  tri: 'recentes' | 'salaire' = 'recentes';

  page = 1;
  readonly parPage = 6;

  private readonly offresSauvegardees = new Set<number>();

  ngOnInit(): void {
    const entreprise = this.route.snapshot.queryParamMap.get('entreprise');
    if (entreprise) {
      this.texteRecherche = entreprise;
    }

    this.charger();
  }

  charger(): void {
    this.chargement = true;
    this.erreur = null;

    forkJoin({
      offres: this.offreService.getAll().pipe(catchError(() => of([] as Offre[]))),
      candidatures: this.candidatureService.getAll().pipe(catchError(() => of([] as Candidature[]))),
      sauvegardees: this.offreService.getIdsSauvegardes().pipe(catchError(() => of([] as number[])))
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ offres, candidatures, sauvegardees }) => {
        this.offresBrutes = offres.filter(offre => offre.statut !== 'INACTIVE' && offre.statut !== 'BROUILLON');

        const monEmail = (this.authService.utilisateur()?.email ?? '').toLocaleLowerCase('fr-FR');
        this.mesCandidatures = candidatures.filter(
          candidature => candidature.candidatEmail.toLocaleLowerCase('fr-FR') === monEmail
        );

        this.offresSauvegardees.clear();
        sauvegardees.forEach(id => this.offresSauvegardees.add(id));

        this.page = 1;
      });
  }

  // --- Enrichissement (dérivé de données réelles, pas de valeurs inventées) ---

  get offresEnrichies(): OffreEnrichie[] {
    return this.offresBrutes.map(offre => this.enrichir(offre));
  }

  private enrichir(offre: Offre): OffreEnrichie {
    const publieeLe = this.parserDate(offre.datePublication);
    const texteComplet = `${offre.titre} ${offre.description} ${offre.lieu}`;

    return {
      offre,
      technologies: this.extraireTechnologies(texteComplet),
      teletravail: this.contientMotCle(texteComplet, MOTS_CLES_TELETRAVAIL),
      publieeLe,
      estNouvelle: publieeLe !== null && this.joursDepuis(publieeLe) <= 7
    };
  }

  private parserDate(valeur: string | null | undefined): Date | null {
    if (!valeur) {
      return null;
    }

    const date = new Date(valeur);

    return Number.isNaN(date.getTime()) ? null : date;
  }

  private joursDepuis(date: Date): number {
    return Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
  }

  private extraireTechnologies(texte: string): string[] {
    const texteNormalise = texte.toLocaleLowerCase('fr-FR');

    return TECHNOLOGIES_CONNUES
      .filter(techno => texteNormalise.includes(techno.toLocaleLowerCase('fr-FR')))
      .slice(0, 5);
  }

  private contientMotCle(texte: string, motsCles: string[]): boolean {
    const texteNormalise = texte.toLocaleLowerCase('fr-FR');

    return motsCles.some(mot => texteNormalise.includes(mot));
  }

  ilYA(date: Date | null): string {
    if (!date) {
      return 'Date non précisée';
    }

    const minutes = Math.floor((Date.now() - date.getTime()) / 60000);

    if (minutes < 1) {
      return "À l'instant";
    }
    if (minutes < 60) {
      return `Il y a ${minutes} min`;
    }

    const heures = Math.floor(minutes / 60);
    if (heures < 24) {
      return `Il y a ${heures} h`;
    }

    const jours = Math.floor(heures / 24);
    if (jours < 30) {
      return `Il y a ${jours} j`;
    }

    return date.toLocaleDateString('fr-FR');
  }

  formaterSalaire(salaire: string): string {
    return salaire?.trim() ? salaire : 'Salaire non précisé';
  }

  // --- Filtres ---

  get categoriesDisponibles(): string[] {
    return this.valeursDistinctes(this.offresBrutes.map(offre => offre.departement).filter((v): v is string => !!v));
  }

  get lieuxDisponibles(): string[] {
    return this.valeursDistinctes(this.offresBrutes.map(offre => offre.lieu).filter((v): v is string => !!v));
  }

  get contratsDisponibles(): string[] {
    return this.valeursDistinctes(this.offresBrutes.map(offre => offre.typeContrat).filter((v): v is string => !!v));
  }

  private valeursDistinctes(valeurs: string[]): string[] {
    return Array.from(new Set(valeurs)).sort((a, b) => a.localeCompare(b, 'fr-FR'));
  }

  get filtresActifsCount(): number {
    return [this.categorieChoisie, this.lieuChoisi, this.contratChoisi].filter(Boolean).length;
  }

  reinitialiserFiltres(): void {
    this.categorieChoisie = '';
    this.lieuChoisi = '';
    this.contratChoisi = '';
    this.texteRecherche = '';
    this.page = 1;
  }

  get offresFiltrees(): OffreEnrichie[] {
    const texte = this.texteRecherche.trim().toLocaleLowerCase('fr-FR');

    const resultat = this.offresEnrichies.filter(item => {
      const offre = item.offre;

      if (texte) {
        const contenu = `${offre.titre} ${offre.entreprise} ${offre.description}`.toLocaleLowerCase('fr-FR');
        if (!contenu.includes(texte)) {
          return false;
        }
      }

      if (this.categorieChoisie && offre.departement !== this.categorieChoisie) {
        return false;
      }

      if (this.lieuChoisi && offre.lieu !== this.lieuChoisi) {
        return false;
      }

      if (this.contratChoisi && offre.typeContrat !== this.contratChoisi) {
        return false;
      }

      return true;
    });

    return resultat.sort((a, b) => {
      if (this.tri === 'salaire') {
        return this.salaireNumerique(b.offre.salaire) - this.salaireNumerique(a.offre.salaire);
      }

      return (b.publieeLe?.getTime() ?? 0) - (a.publieeLe?.getTime() ?? 0);
    });
  }

  private salaireNumerique(salaire: string): number {
    const correspondance = salaire?.match(/\d+([.,]\d+)?/);
    return correspondance ? Number(correspondance[0].replace(',', '.')) : 0;
  }

  // --- Pagination ---

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.offresFiltrees.length / this.parPage));
  }

  get offresPage(): OffreEnrichie[] {
    const debut = (this.page - 1) * this.parPage;
    return this.offresFiltrees.slice(debut, debut + this.parPage);
  }

  allerPage(numero: number): void {
    this.page = Math.min(Math.max(1, numero), this.totalPages);
  }

  get pagesArray(): number[] {
    return Array.from({ length: this.totalPages }, (_, index) => index + 1);
  }

  surChangementFiltre(): void {
    this.page = 1;
  }

  // --- Statistiques réelles ---

  get totalOffres(): number {
    return this.offresBrutes.length;
  }

  get nouvellesCetteSemaine(): number {
    return this.offresEnrichies.filter(item => item.estNouvelle).length;
  }

  get entreprisesActives(): number {
    return this.valeursDistinctes(this.offresBrutes.map(offre => offre.entreprise).filter(Boolean)).length;
  }

  get nouvellesEntreprisesCeMois(): number {
    const maintenant = new Date();
    const premieresDatesParEntreprise = new Map<string, Date>();

    for (const item of this.offresEnrichies) {
      if (!item.publieeLe) {
        continue;
      }

      const nom = item.offre.entreprise;
      const dateActuelle = premieresDatesParEntreprise.get(nom);

      if (!dateActuelle || item.publieeLe < dateActuelle) {
        premieresDatesParEntreprise.set(nom, item.publieeLe);
      }
    }

    return Array.from(premieresDatesParEntreprise.values()).filter(
      date => date.getMonth() === maintenant.getMonth() && date.getFullYear() === maintenant.getFullYear()
    ).length;
  }

  get candidaturesEnCours(): number {
    return this.mesCandidatures.filter(
      candidature => candidature.statut !== 'ACCEPTEE' && candidature.statut !== 'REFUSEE'
    ).length;
  }

  // --- Widgets latéraux ---

  get repartitionCategories(): CategorieAgregat[] {
    const compteurs = new Map<string, number>();

    for (const offre of this.offresBrutes) {
      const categorie = offre.departement || 'Autres';
      compteurs.set(categorie, (compteurs.get(categorie) ?? 0) + 1);
    }

    const total = this.offresBrutes.length || 1;

    return Array.from(compteurs.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([nom, nombre], index) => ({
        nom,
        nombre,
        pourcentage: Math.round((nombre / total) * 100),
        couleur: COULEURS_CATEGORIES[index % COULEURS_CATEGORIES.length]
      }));
  }

  readonly circonferenceDonut = 2 * Math.PI * 40;

  get segmentsDonut(): Array<CategorieAgregat & { dashOffset: number; dashLength: number; reste: number }> {
    let cumul = 0;

    return this.repartitionCategories.map(categorie => {
      const longueur = (categorie.pourcentage / 100) * this.circonferenceDonut;
      const segment = {
        ...categorie,
        dashLength: longueur,
        reste: this.circonferenceDonut - longueur,
        dashOffset: this.circonferenceDonut - cumul
      };
      cumul += longueur;
      return segment;
    });
  }

  get offresRecentes(): OffreEnrichie[] {
    return [...this.offresEnrichies]
      .sort((a, b) => (b.publieeLe?.getTime() ?? 0) - (a.publieeLe?.getTime() ?? 0))
      .slice(0, 3);
  }

  get entreprisesQuiRecrutent(): EntrepriseAgregat[] {
    const compteurs = new Map<string, number>();

    for (const offre of this.offresBrutes) {
      if (!offre.entreprise) {
        continue;
      }
      compteurs.set(offre.entreprise, (compteurs.get(offre.entreprise) ?? 0) + 1);
    }

    return Array.from(compteurs.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([nom, nombreOffres]) => ({ nom, nombreOffres }));
  }

  initiale(nom: string): string {
    return nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  private readonly logosEnEchec = new Set<string>();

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

  logoDisponible(nom: string): boolean {
    return nom.trim().length >= 3 && !this.logosEnEchec.has(nom);
  }

  logoAffiche(offre: Offre): string | null {
    const logoUploade = offre.entrepriseInfo?.logoUrl;

    if (logoUploade) {
      return logoUploade.startsWith('http') || logoUploade.startsWith('data:')
        ? logoUploade
        : `${environment.apiBaseUrl.replace(/\/api$/, '')}${logoUploade}`;
    }

    return this.logoDisponible(offre.entreprise) ? this.logoUrl(offre.entreprise) : null;
  }

  logoEchoue(nom: string): void {
    this.logosEnEchec.add(nom);
  }

  // --- Offres sauvegardées (persistées côté backend) ---

  estSauvegardee(id: number | undefined): boolean {
    return id !== undefined && this.offresSauvegardees.has(id);
  }

  toggleSauvegarde(id: number | undefined, evenement?: Event): void {
    evenement?.preventDefault();
    evenement?.stopPropagation();

    if (id === undefined) {
      return;
    }

    const etaitSauvegardee = this.offresSauvegardees.has(id);
    const action = etaitSauvegardee
      ? this.offreService.retirerSauvegarde(id)
      : this.offreService.sauvegarder(id);

    if (etaitSauvegardee) {
      this.offresSauvegardees.delete(id);
    } else {
      this.offresSauvegardees.add(id);
    }

    action.pipe(catchError(() => {
      if (etaitSauvegardee) {
        this.offresSauvegardees.add(id);
      } else {
        this.offresSauvegardees.delete(id);
      }
      this.changeDetector.detectChanges();
      return of(void 0);
    })).subscribe();
  }
}

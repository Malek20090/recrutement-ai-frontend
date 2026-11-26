import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, Subscription, forkJoin, interval, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, filter, map } from 'rxjs/operators';

import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { PreferencesService } from '../../core/services/preferences.service';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import {
  Notification,
  NotificationPriority,
  NotificationType
} from '../../shared/models/notification.model';

type FiltreNotifications =
  | 'TOUTES'
  | 'NON_LUES'
  | 'PRIORITAIRES'
  | 'CANDIDATURE'
  | 'ENTRETIEN'
  | 'OFFRE'
  | 'IA'
  | 'SYSTEME';

interface GroupeNotifications {
  label: string;
  items: Notification[];
}

type TriNotifications = 'recentes' | 'anciennes' | 'priorite';

/** Fonctionnalité ajoutée (Phase 4 : temps réel) — cadence du rafraîchissement silencieux de la liste. */
const INTERVALLE_POLLING_MS = 20000;

const LABELS_TYPE: Record<NotificationType, string> = {
  CANDIDATURE: 'Candidature',
  CANDIDAT: 'Candidat',
  ENTRETIEN: 'Entretien',
  OFFRE: 'Offre',
  IA: 'IA',
  SYSTEME: 'Système',
  ALERTE: 'Alerte'
};

const LABELS_PRIORITE: Record<NotificationPriority, string> = {
  NORMAL: '',
  IMPORTANT: 'Important',
  URGENT: 'Urgent'
};

/**
 * Centre de notifications (PHASE 1) : liste réelle, recherche, filtres,
 * lu/non lu, suppression et pagination, entièrement connectés à
 * NotificationService / NotificationController (aucune donnée simulée).
 *
 * La colonne "Résumé IA / Actions recommandées / Insight" prévue par la
 * maquette n'est volontairement PAS affichée ici : elle dépend des
 * endpoints IA de la Phase 3 (non encore développés), et afficher un
 * encart vide ou un chiffre inventé irait à l'encontre de la règle
 * "aucune fausse statistique".
 */
@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, FormsModule, LoadingSpinner, EmptyState],
  templateUrl: './notifications.html',
  styleUrl: './notifications.css'
})
export class Notifications implements OnInit, OnDestroy {

  chargement = true;
  erreur = false;

  notifications: Notification[] = [];
  recherche = '';
  filtreActif: FiltreNotifications = 'TOUTES';
  tri: TriNotifications = 'recentes';

  menuOuvertId: number | null = null;
  message: { type: 'success' | 'error'; text: string } | null = null;

  /** Taille de page par défaut (Admin > Paramètres > Préférences) — réellement envoyée au backend ci-dessous. */
  readonly pageSize: number;
  page = 0;
  totalPages = 1;
  totalElements = 0;

  /** Sélection multiple (actions groupées) — vidée à chaque changement de filtre/page/tri. */
  readonly selectionnes = new Set<number>();
  actionGroupeEnCours = false;

  readonly filtres: Array<{ value: FiltreNotifications; label: string }> = [
    { value: 'TOUTES', label: 'Toutes' },
    { value: 'NON_LUES', label: 'Non lues' },
    { value: 'PRIORITAIRES', label: 'Prioritaires' },
    { value: 'CANDIDATURE', label: 'Candidatures' },
    { value: 'ENTRETIEN', label: 'Entretiens' },
    { value: 'OFFRE', label: 'Offres' },
    { value: 'IA', label: 'IA' },
    { value: 'SYSTEME', label: 'Système' }
  ];

  readonly optionsTri: Array<{ value: TriNotifications; label: string }> = [
    { value: 'recentes', label: 'Plus récentes' },
    { value: 'anciennes', label: 'Plus anciennes' },
    { value: 'priorite', label: 'Priorité' }
  ];

  private readonly rechercheSubject = new Subject<string>();
  private rechercheSubscription?: Subscription;
  private pollingSubscription?: Subscription;

  constructor(
    readonly notificationService: NotificationService,
    private readonly authService: AuthService,
    private readonly preferencesService: PreferencesService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) {
    this.pageSize = this.preferencesService.taillePage();
  }

  ngOnInit(): void {
    this.rechercheSubscription = this.rechercheSubject
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(() => this.charger());

    this.charger();

    // Bug corrigé : les compteurs (badges + Résumé intelligent) ne se
    // rafraîchissaient qu'au premier chargement de l'appli (constructeur de
    // NotificationService) ou après une action lu/non lu/suppression —
    // jamais en revenant simplement sur cette page en navigation SPA. Du
    // coup la liste affichait des notifications réelles pendant que les
    // compteurs restaient bloqués à 0 depuis le tout premier chargement.
    this.notificationService.rafraichirCompteurs();

    // Fonctionnalité ajoutée (Phase 4 : temps réel) — retente
    // silencieusement la liste (mêmes filtres/tri/page, sans afficher le
    // spinner) pendant que la page reste ouverte, pour voir arriver de
    // nouvelles notifications sans recharger. Suspendu pendant une action
    // groupée en cours, un menu contextuel ouvert, ou un onglet en
    // arrière-plan, pour ne pas perturber l'utilisateur ni gaspiller
    // d'appels API inutiles.
    this.pollingSubscription = interval(INTERVALLE_POLLING_MS)
      .pipe(filter(() => !document.hidden && !this.actionGroupeEnCours && this.menuOuvertId === null))
      .subscribe(() => this.rafraichirSilencieusement());
  }

  ngOnDestroy(): void {
    this.rechercheSubscription?.unsubscribe();
    this.pollingSubscription?.unsubscribe();
  }

  charger(reinitialiserPage = true): void {
    if (reinitialiserPage) {
      this.page = 0;
    }

    this.chargement = true;
    this.erreur = false;
    this.selectionnes.clear();

    const { type, priority } = this.criteresFiltre();

    this.notificationService
      .rechercher({
        search: this.recherche.trim() || undefined,
        type,
        priority,
        read: this.filtreActif === 'NON_LUES' ? false : undefined,
        tri: this.tri,
        page: this.page,
        size: this.pageSize
      })
      .subscribe({
        next: resultat => {
          this.notifications = resultat.content;
          this.page = resultat.page;
          this.totalPages = resultat.totalPages;
          this.totalElements = resultat.totalElements;
          this.chargement = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.erreur = true;
          this.chargement = false;
          this.cdr.detectChanges();
        }
      });
  }

  /** Fonctionnalité ajoutée : tri serveur (même pattern que EntretienService.rechercher). */
  changerTri(tri: TriNotifications): void {
    if (this.tri === tri) {
      return;
    }
    this.tri = tri;
    this.charger();
  }

  /**
   * Fonctionnalité ajoutée (Phase 4 : temps réel) — recharge la liste en
   * arrière-plan (mêmes filtres/recherche/tri/page que charger()) sans
   * afficher le spinner ni l'état d'erreur : un échec ponctuel de polling ne
   * doit pas perturber l'utilisateur, la tentative suivante réessaiera.
   */
  private rafraichirSilencieusement(): void {
    const { type, priority } = this.criteresFiltre();

    this.notificationService
      .rechercher({
        search: this.recherche.trim() || undefined,
        type,
        priority,
        read: this.filtreActif === 'NON_LUES' ? false : undefined,
        tri: this.tri,
        page: this.page,
        size: this.pageSize
      })
      .subscribe({
        next: resultat => {
          this.notifications = resultat.content;
          this.totalPages = resultat.totalPages;
          this.totalElements = resultat.totalElements;
          this.cdr.detectChanges();
        },
        error: () => {
          // Échec silencieux : pas de message d'erreur pour un
          // rafraîchissement en arrière-plan.
        }
      });
  }

  private criteresFiltre(): { type?: NotificationType; priority?: string } {
    switch (this.filtreActif) {
      case 'PRIORITAIRES':
        return { priority: 'IMPORTANT,URGENT' };
      case 'CANDIDATURE':
      case 'ENTRETIEN':
      case 'OFFRE':
      case 'IA':
      case 'SYSTEME':
        return { type: this.filtreActif };
      default:
        return {};
    }
  }

  onRechercheChange(valeur: string): void {
    this.recherche = valeur;
    this.rechercheSubject.next(valeur);
  }

  setFiltre(filtre: FiltreNotifications): void {
    if (this.filtreActif === filtre) {
      return;
    }
    this.filtreActif = filtre;
    this.charger();
  }

  /**
   * PHASE 3 : bandeau "Résumé intelligent" — calculé uniquement à partir
   * des compteurs réels déjà exposés par NotificationService (unreadCount /
   * priorityCount / iaCount / todayCount, tenus à jour après chaque action),
   * jamais de texte ou de chiffre inventé. Priorité d'affichage : alertes
   * prioritaires > alertes IA > non lues > tout est à jour.
   */
  get resumeIntelligent(): { texte: string; filtre: FiltreNotifications | null } {
    const prioritaires = this.notificationService.priorityCount();
    const ia = this.notificationService.iaCount();
    const nonLues = this.notificationService.unreadCount();
    const aujourdhui = this.notificationService.todayCount();

    if (prioritaires > 0) {
      return {
        texte: prioritaires === 1
          ? '1 notification prioritaire nécessite votre attention.'
          : `${prioritaires} notifications prioritaires nécessitent votre attention.`,
        filtre: 'PRIORITAIRES'
      };
    }

    if (ia > 0) {
      return {
        texte: ia === 1
          ? '1 alerte IA non lue (score de compatibilité élevé) à consulter.'
          : `${ia} alertes IA non lues (score de compatibilité élevé) à consulter.`,
        filtre: 'IA'
      };
    }

    if (nonLues > 0) {
      const suffixe = aujourdhui > 0
        ? `, dont ${aujourdhui} reçue${aujourdhui > 1 ? 's' : ''} aujourd'hui.`
        : '.';
      return {
        texte: (nonLues === 1 ? '1 notification non lue' : `${nonLues} notifications non lues`) + suffixe,
        filtre: 'NON_LUES'
      };
    }

    return {
      texte: 'Tout est à jour, aucune alerte en attente.',
      filtre: null
    };
  }

  onClicResume(): void {
    const filtre = this.resumeIntelligent.filtre;
    if (filtre) {
      this.setFiltre(filtre);
    }
  }

  changerPage(page: number): void {
    if (page < 0 || page >= this.totalPages) {
      return;
    }
    this.page = page;
    this.charger(false);
  }

  /**
   * Fonctionnalité ajoutée : sélection multiple + actions groupées. Reprend
   * le pattern de sélection de analyse-ia.ts (toggleTout/toutSelectionne),
   * mais via un Set<id> plutôt qu'un champ "selected" sur le modèle, pour ne
   * pas modifier l'interface Notification partagée avec le reste de l'app.
   */
  estSelectionne(notification: Notification): boolean {
    return this.selectionnes.has(notification.id);
  }

  toggleSelection(notification: Notification, event: Event): void {
    event.stopPropagation();
    if (this.selectionnes.has(notification.id)) {
      this.selectionnes.delete(notification.id);
    } else {
      this.selectionnes.add(notification.id);
    }
  }

  toutSelectionnePage(): boolean {
    return this.notifications.length > 0 && this.notifications.every(n => this.selectionnes.has(n.id));
  }

  toggleToutPage(event: Event): void {
    const coche = (event.target as HTMLInputElement).checked;
    if (coche) {
      this.notifications.forEach(n => this.selectionnes.add(n.id));
    } else {
      this.notifications.forEach(n => this.selectionnes.delete(n.id));
    }
  }

  viderSelection(): void {
    this.selectionnes.clear();
  }

  get selectionCount(): number {
    return this.selectionnes.size;
  }

  /**
   * Marque comme lues toutes les notifications sélectionnées (déjà lues
   * ignorées). Réutilise l'endpoint existant /{id}/read en boucle plutôt que
   * d'ajouter un endpoint groupé côté backend — le volume (sélection
   * visible à l'écran) reste faible.
   */
  marquerSelectionLu(): void {
    const ids = this.notifications
      .filter(notification => this.selectionnes.has(notification.id) && !notification.read)
      .map(notification => notification.id);

    if (ids.length === 0) {
      this.viderSelection();
      return;
    }

    this.actionGroupeEnCours = true;

    forkJoin(
      ids.map(id =>
        this.notificationService.marquerLu(id).pipe(
          map(() => true),
          catchError(() => of(false))
        )
      )
    ).subscribe(resultats => {
      const reussies = resultats.filter(Boolean).length;
      this.notifications.forEach(notification => {
        if (this.selectionnes.has(notification.id)) {
          notification.read = true;
        }
      });
      this.message = {
        type: reussies === ids.length ? 'success' : 'error',
        text:
          reussies === ids.length
            ? `${reussies} notification(s) marquée(s) comme lue(s).`
            : `${reussies}/${ids.length} notification(s) marquée(s) comme lue(s).`
      };
      this.viderSelection();
      this.actionGroupeEnCours = false;
      this.cdr.detectChanges();
    });
  }

  /**
   * Supprime toutes les notifications sélectionnées. Réutilise l'endpoint
   * existant DELETE /{id} en boucle, comme marquerSelectionLu().
   */
  supprimerSelection(): void {
    const ids = Array.from(this.selectionnes);

    if (ids.length === 0) {
      return;
    }

    this.actionGroupeEnCours = true;

    forkJoin(
      ids.map(id =>
        this.notificationService.supprimer(id).pipe(
          map(() => true),
          catchError(() => of(false))
        )
      )
    ).subscribe(resultats => {
      const reussies = resultats.filter(Boolean).length;
      const idsSupprimes = new Set(ids.filter((_, index) => resultats[index]));

      this.notifications = this.notifications.filter(notification => !idsSupprimes.has(notification.id));
      this.totalElements = Math.max(0, this.totalElements - reussies);
      this.message = {
        type: reussies === ids.length ? 'success' : 'error',
        text:
          reussies === ids.length
            ? `${reussies} notification(s) supprimée(s).`
            : `${reussies}/${ids.length} notification(s) supprimée(s).`
      };
      this.viderSelection();
      this.actionGroupeEnCours = false;

      if (this.notifications.length === 0 && this.page > 0) {
        this.page -= 1;
        this.charger(false);
        return;
      }

      this.cdr.detectChanges();
    });
  }

  /**
   * Export CSV des notifications correspondant aux filtres/tri actifs (pas
   * seulement la page affichée) — même pattern que analyse-ia.ts.exporterCsv :
   * on va chercher un lot plus large via l'endpoint de recherche existant
   * plutôt que d'exporter uniquement les données déjà en mémoire côté page.
   */
  exporterCsv(): void {
    const { type, priority } = this.criteresFiltre();

    this.notificationService
      .rechercher({
        search: this.recherche.trim() || undefined,
        type,
        priority,
        read: this.filtreActif === 'NON_LUES' ? false : undefined,
        tri: this.tri,
        page: 0,
        size: 1000
      })
      .subscribe({
        next: resultat => this.telechargerCsv(resultat.content),
        error: () => {
          this.message = { type: 'error', text: "Impossible d'exporter les notifications pour le moment." };
          this.cdr.detectChanges();
        }
      });
  }

  private telechargerCsv(notifications: Notification[]): void {
    const entetes = ['Titre', 'Message', 'Type', 'Priorité', 'Statut', 'Date'];

    const lignes = notifications.map(notification => [
      notification.title,
      notification.message ?? '',
      this.labelType(notification.type),
      notification.priority === 'NORMAL' ? 'Normal' : this.labelPriorite(notification.priority),
      notification.read ? 'Lue' : 'Non lue',
      new Date(notification.createdAt).toLocaleString('fr-FR')
    ]);

    const echapper = (valeur: string): string => `"${valeur.replace(/"/g, '""')}"`;

    const contenu = [entetes, ...lignes]
      .map(ligne => ligne.map(echapper).join(','))
      .join('\r\n');

    const blob = new Blob(['﻿' + contenu], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = `notifications-${new Date().toISOString().slice(0, 10)}.csv`;
    lien.click();
    URL.revokeObjectURL(url);
  }

  marquerLu(notification: Notification): void {
    if (notification.read) {
      return;
    }
    this.notificationService.marquerLu(notification.id).subscribe({
      next: () => {
        notification.read = true;
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = { type: 'error', text: 'Impossible de marquer cette notification comme lue.' };
        this.cdr.detectChanges();
      }
    });
  }

  marquerNonLu(notification: Notification): void {
    this.menuOuvertId = null;
    this.notificationService.marquerNonLu(notification.id).subscribe({
      next: () => {
        notification.read = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = { type: 'error', text: 'Impossible de marquer cette notification comme non lue.' };
        this.cdr.detectChanges();
      }
    });
  }

  marquerToutLu(): void {
    this.notificationService.marquerToutLu().subscribe({
      next: ({ updated }) => {
        this.notifications.forEach(notification => (notification.read = true));
        this.message = {
          type: 'success',
          text: updated > 0 ? `${updated} notification(s) marquée(s) comme lues.` : 'Tout est déjà à jour.'
        };
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = { type: 'error', text: 'Impossible de tout marquer comme lu pour le moment.' };
        this.cdr.detectChanges();
      }
    });
  }

  supprimer(notification: Notification): void {
    this.menuOuvertId = null;
    this.notificationService.supprimer(notification.id).subscribe({
      next: () => {
        this.notifications = this.notifications.filter(item => item.id !== notification.id);
        this.totalElements = Math.max(0, this.totalElements - 1);
        this.message = { type: 'success', text: 'Notification supprimée.' };

        if (this.notifications.length === 0 && this.page > 0) {
          this.page -= 1;
          this.charger(false);
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.message = { type: 'error', text: 'Impossible de supprimer cette notification pour le moment.' };
        this.cdr.detectChanges();
      }
    });
  }

  onOuvrir(notification: Notification): void {
    this.marquerLu(notification);
    const route = this.actionRoute(notification);
    if (route) {
      this.router.navigate(route);
    }
  }

  toggleMenu(notification: Notification, event: Event): void {
    event.stopPropagation();
    this.menuOuvertId = this.menuOuvertId === notification.id ? null : notification.id;
  }

  fermerMenu(): void {
    this.menuOuvertId = null;
  }

  @HostListener('document:click')
  onClicDocument(): void {
    this.fermerMenu();
  }

  private basePath(): string {
    switch (this.authService.role()) {
      case 'MANAGER':
        return 'manager';
      case 'CANDIDAT':
        return 'candidat';
      default:
        return 'recruteur';
    }
  }

  /**
   * Route Angular réelle associée au type de notification. Utilise
   * toujours le Router (jamais window.location.href). Les types
   * CANDIDATURE / ENTRETIEN / IA n'ont pas de page de détail dédiée dans
   * le projet : ils renvoient vers la liste correspondante, ce qui reste
   * une vraie route existante plutôt qu'un lien fictif.
   *
   * Le rôle CANDIDAT n'a ni /candidatures ni /entretiens (voir
   * app.routes.ts) : ses candidatures ET ses entretiens à venir se
   * consultent tous les deux depuis /candidat/mes-candidatures (Phase 2 :
   * notifications de changement de statut / entretien planifié envoyées
   * au candidat lui-même).
   */
  actionRoute(notification: Notification): string[] | null {
    const base = this.basePath();

    switch (notification.type) {
      case 'CANDIDATURE':
        return base === 'candidat' ? ['/candidat/mes-candidatures'] : [`/${base}/candidatures`];
      case 'CANDIDAT':
        return notification.candidatId ? [`/${base}/candidats`, String(notification.candidatId)] : null;
      case 'ENTRETIEN':
        if (base === 'candidat') {
          return ['/candidat/mes-candidatures'];
        }
        return [`/${base}/entretiens`];
      case 'OFFRE':
        return notification.offreId ? [`/${base}/offres`, String(notification.offreId)] : null;
      case 'IA':
        return [`/${base}/analyse-ia`];
      default:
        return null;
    }
  }

  actionLabel(notification: Notification): string | null {
    switch (notification.type) {
      case 'CANDIDATURE':
        return this.actionRoute(notification) ? 'Voir les candidatures' : null;
      case 'CANDIDAT':
        return this.actionRoute(notification) ? 'Voir le candidat' : null;
      case 'ENTRETIEN':
        return this.actionRoute(notification) ? 'Voir les entretiens' : null;
      case 'OFFRE':
        return this.actionRoute(notification) ? 'Voir l\'offre' : null;
      case 'IA':
        return 'Voir l\'analyse';
      default:
        return null;
    }
  }

  labelType(type: NotificationType): string {
    return LABELS_TYPE[type] ?? type;
  }

  labelPriorite(priority: NotificationPriority): string {
    return LABELS_PRIORITE[priority] ?? '';
  }

  /**
   * Regroupe les notifications déjà triées côté backend par période
   * relative. Calculé uniquement à partir des dates réelles renvoyées par
   * l'API.
   *
   * Fonctionnalité ajoutée (tri) : le regroupement par jour n'a pas de sens
   * pour le tri "Priorité" (il casserait l'ordre par importance en le
   * redécoupant par date) — dans ce cas on affiche un seul groupe qui
   * respecte l'ordre renvoyé par le backend.
   */
  get groupes(): GroupeNotifications[] {
    if (this.tri === 'priorite') {
      return this.notifications.length > 0
        ? [{ label: 'Triées par priorité', items: this.notifications }]
        : [];
    }

    const maintenant = new Date();
    const debutAujourdhui = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
    const debutHier = new Date(debutAujourdhui);
    debutHier.setDate(debutHier.getDate() - 1);
    const debutSemaine = new Date(debutAujourdhui);
    debutSemaine.setDate(debutSemaine.getDate() - 7);

    const groupes: GroupeNotifications[] = [
      { label: "Aujourd'hui", items: [] },
      { label: 'Hier', items: [] },
      { label: 'Cette semaine', items: [] },
      { label: 'Plus anciennes', items: [] }
    ];

    this.notifications.forEach(notification => {
      const date = new Date(notification.createdAt);

      if (Number.isNaN(date.getTime())) {
        groupes[3].items.push(notification);
        return;
      }

      if (date >= debutAujourdhui) {
        groupes[0].items.push(notification);
      } else if (date >= debutHier) {
        groupes[1].items.push(notification);
      } else if (date >= debutSemaine) {
        groupes[2].items.push(notification);
      } else {
        groupes[3].items.push(notification);
      }
    });

    return groupes.filter(groupe => groupe.items.length > 0);
  }

  dateRelative(iso: string): string {
    const date = new Date(iso);

    if (Number.isNaN(date.getTime())) {
      return '—';
    }

    const maintenant = new Date();
    const diffMs = maintenant.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);

    if (diffMin < 1) {
      return "À l'instant";
    }
    if (diffMin < 60) {
      return `Il y a ${diffMin} min`;
    }

    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24 && date.toDateString() === maintenant.toDateString()) {
      return `Il y a ${diffH} h`;
    }

    const hier = new Date(maintenant);
    hier.setDate(hier.getDate() - 1);
    if (date.toDateString() === hier.toDateString()) {
      return `Hier à ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
    }

    return this.preferencesService.formaterDate(date);
  }
}

import { HttpInterceptorFn } from '@angular/common/http';
import { NgZone, inject } from '@angular/core';
import { tap } from 'rxjs/operators';

/**
 * Filet de sécurité pour la détection de changements.
 *
 * Plusieurs pages (Dashboard, Analyse IA, Notifications, et plus
 * généralement toute page qui met à jour un champ simple dans un
 * .subscribe() plutôt que via un signal, comme c'est le cas partout
 * dans ce projet) restaient bloquées sur leur spinner de chargement
 * ("Chargement...") tant qu'aucun événement DOM (clic...) ne forçait
 * un nouveau cycle de détection de changements : les données étaient
 * bien reçues et affectées aux champs du composant, mais la vue ne se
 * rafraîchissait pas toute seule.
 *
 * Ce correctif force, après CHAQUE réponse HTTP (succès ou erreur)
 * reçue du backend, une entrée/sortie de la zone Angular (NgZone.run)
 * au macro-tick suivant (setTimeout 0) : cela reproduit exactement ce
 * qui se passe lors d'un clic (qui, lui, déclenche toujours un cycle
 * de détection) et garantit que la vue se met à jour automatiquement,
 * quelle que soit la cause exacte du problème (zone.js absent,
 * patch XMLHttpRequest inopérant dans cet environnement de dev, etc.).
 *
 * Le setTimeout(0) est essentiel : il s'exécute après que le
 * .subscribe() du composant (plus loin dans la chaîne) a déjà mis à
 * jour ses champs de façon synchrone, donc NgZone.run() déclenche bien
 * un cycle de détection APRÈS que les nouvelles données sont en place.
 */
export const detectionChangementsInterceptor: HttpInterceptorFn = (request, next) => {
  const ngZone = inject(NgZone);

  return next(request).pipe(
    tap({
      next: () => planifierRafraichissement(ngZone),
      error: () => planifierRafraichissement(ngZone)
    })
  );
};

function planifierRafraichissement(ngZone: NgZone): void {
  setTimeout(() => {
    ngZone.run(() => {});
  }, 0);
}

import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class SplashService {
  private readonly document = inject(DOCUMENT);
  private completed = false;

  shouldShowSplash(): boolean {
    return !this.completed;
  }

  markCompleted(): void {
    this.completed = true;
  }

  getDisplayDuration(): number {
    return this.prefersReducedMotion() ? 1000 : 2500;
  }

  getExitDuration(): number {
    return this.prefersReducedMotion() ? 0 : 450;
  }

  getNextRoute(): string {
    return '/login';
  }

  private prefersReducedMotion(): boolean {
    return Boolean(
      this.document.defaultView?.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches
    );
  }
}

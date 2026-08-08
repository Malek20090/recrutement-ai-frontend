import { CommonModule } from '@angular/common';
import {
  Component,
  OnDestroy,
  OnInit,
  inject
} from '@angular/core';
import { Router } from '@angular/router';

import { SplashService } from '../../core/services/splash.service';

interface SplashStep {
  label: string;
  delay: string;
}

@Component({
  selector: 'app-splash',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './splash.component.html',
  styleUrl: './splash.component.scss'
})
export class SplashComponent implements OnInit, OnDestroy {
  private readonly splashService = inject(SplashService);
  private readonly router = inject(Router);
  private readonly timers: ReturnType<typeof setTimeout>[] = [];

  readonly steps: SplashStep[] = [
    {
      label: 'Chargement des composants',
      delay: '850ms'
    },
    {
      label: 'Initialisation des services',
      delay: '1150ms'
    },
    {
      label: 'Vérification des paramètres',
      delay: '1450ms'
    },
    {
      label: "Préparation de l'interface",
      delay: '1750ms'
    }
  ];

  isLeaving = false;

  ngOnInit(): void {
    if (!this.splashService.shouldShowSplash()) {
      void this.router.navigateByUrl(
        this.splashService.getNextRoute(),
        {
          replaceUrl: true
        }
      );
      return;
    }

    const leaveTimer = setTimeout(() => {
      this.isLeaving = true;

      const navigationTimer = setTimeout(() => {
        this.splashService.markCompleted();

        void this.router.navigateByUrl(
          this.splashService.getNextRoute(),
          {
            replaceUrl: true
          }
        );
      }, this.splashService.getExitDuration());

      this.timers.push(navigationTimer);
    }, this.splashService.getDisplayDuration());

    this.timers.push(leaveTimer);
  }

  ngOnDestroy(): void {
    this.timers.forEach(timer => clearTimeout(timer));
  }

}

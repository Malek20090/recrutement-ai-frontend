import {
  Component,
  inject
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard {
  private readonly authService = inject(AuthService);

  get actionPrincipaleRoute(): string {
    switch (this.authService.role()) {
      case 'ADMIN':
        return '/admin/utilisateurs';
      case 'MANAGER':
        return '/manager/candidatures';
      default:
        return '/recruteur/candidats/nouveau';
    }
  }

  get actionPrincipaleLabel(): string {
    switch (this.authService.role()) {
      case 'ADMIN':
        return 'Gérer les utilisateurs';
      case 'MANAGER':
        return 'Voir les candidatures';
      default:
        return 'Nouveau candidat';
    }
  }
}

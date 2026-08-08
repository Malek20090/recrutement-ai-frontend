import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  inject,
  Output
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './navbar.html',
  styleUrls: ['./navbar.css']
})
export class Navbar {
  @Output() toggleSidebar = new EventEmitter<void>();

  private readonly authService = inject(AuthService);

  globalSearch = '';
  profileOpen = false;

  toggleProfile(): void {
    this.profileOpen = !this.profileOpen;
  }

  logout(): void {
    this.authService.logout();
  }

  get initiales(): string {
    const utilisateur = this.authService.utilisateur();

    return utilisateur
      ? `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`
          .toLocaleUpperCase('fr-FR')
      : 'AR';
  }

  get nom(): string {
    const utilisateur = this.authService.utilisateur();

    return utilisateur
      ? utilisateur.prenom || utilisateur.nom
      : 'Admin';
  }

  get role(): string {
    return this.authService.role() ?? 'RECRUTEUR';
  }
}

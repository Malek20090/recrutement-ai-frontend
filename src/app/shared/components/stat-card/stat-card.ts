import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

export type StatCardIcon = 'users' | 'user-plus' | 'calendar' | 'badge';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './stat-card.html',
  styleUrls: ['./stat-card.css']
})
export class StatCard {
  @Input({ required: true }) label = '';
  @Input({ required: true }) value = '';
  @Input() variation = '';
  @Input() icon: StatCardIcon = 'users';
  @Input() tone: 'primary' | 'success' | 'warning' | 'info' = 'primary';
}

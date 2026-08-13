import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-cv-assistant-button',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './cv-assistant-button.html',
  styleUrl: './cv-assistant-button.css'
})
export class CvAssistantButton {
  @Input() ouvert = false;
  @Output() basculer = new EventEmitter<void>();
}

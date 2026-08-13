import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-ai-rewrite-popover',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ai-rewrite-popover.html',
  styleUrl: './ai-rewrite-popover.css'
})
export class AiRewritePopover {
  @Input() ouvert = false;
  @Input() chargement = false;
  @Input() erreur: string | null = null;
  @Input() titre = 'Suggestion IA';
  @Input() original: string | null = null;
  @Input() suggestion: string | null = null;
  @Input() bullets: string[] | null = null;
  @Input() libelleUtiliser = 'Utiliser cette version';

  @Output() utiliser = new EventEmitter<void>();
  @Output() fermer = new EventEmitter<void>();
}

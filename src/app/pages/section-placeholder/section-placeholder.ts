import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-section-placeholder',
  standalone: true,
  templateUrl: './section-placeholder.html',
  styleUrl: './section-placeholder.css'
})
export class SectionPlaceholder {
  private readonly route = inject(ActivatedRoute);

  readonly titre =
    this.route.snapshot.data['title'] as string;
  readonly description =
    this.route.snapshot.data['description'] as string;
}

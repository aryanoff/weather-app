import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CompassOtter } from '../../components/compass-otter/compass-otter';

@Component({
  selector: 'app-not-found-page',
  imports: [CompassOtter],
  template: `
    <app-compass-otter
      code="404"
      headline="Uh-oh! This chart is lost"
      message="We couldn't find that location or route on our weather map. Let's steer you back to familiar waters."
      actionLabel="Take me home"
      (action)="goHome()"
    />
  `,
  styles: `:host { display: block; max-width: 820px; margin: 0 auto; }`,
})
export class NotFoundPage {
  private readonly router = inject(Router);

  goHome(): void {
    void this.router.navigate(['/']);
  }
}

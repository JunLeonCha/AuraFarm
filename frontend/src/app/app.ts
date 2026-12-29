import { Component, PLATFORM_ID, afterNextRender, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Auth } from './core/services/auth';
import { Cart } from './core/services/cart';
import { errorMessage } from './core/services/api';

@Component({
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  readonly auth = inject(Auth);
  readonly cart = inject(Cart);
  readonly menuOpen = signal(false);
  readonly year = new Date().getFullYear();
  readonly categories = [
    { slug: 'bagues', name: 'Bagues' },
    { slug: 'colliers', name: 'Colliers' },
    { slug: 'bracelets', name: 'Bracelets' },
    { slug: 'boucles-oreilles', name: 'Boucles d’oreilles' },
  ];
  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));
    afterNextRender(() => {
      if (browser)
        void this.auth
          .initialize()
          .then(() => this.cart.initialize())
          .catch((error) => this.cart.notice.set(errorMessage(error)));
    });
  }
}

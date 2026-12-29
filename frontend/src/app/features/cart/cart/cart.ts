import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Cart as CartStore } from '../../../core/services/cart';
import { Auth } from '../../../core/services/auth';
import { errorMessage } from '../../../core/services/api';
import { CartLine } from '../../../core/models/models';

@Component({
  imports: [CommonModule, RouterLink],
  selector: 'app-cart',
  styleUrl: './cart.css',
  templateUrl: './cart.html',
})
export class Cart implements OnInit {
  readonly cart = inject(CartStore);
  readonly auth = inject(Auth);
  readonly error = signal('');
  readonly busy = signal(false);
  ngOnInit(): void {
    if (this.auth.user())
      void this.cart.refresh().catch((error) => this.error.set(errorMessage(error)));
  }
  private async execute(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
  update(line: CartLine, quantity: number): Promise<void> {
    return this.execute(() => this.cart.update(line, quantity));
  }
  remove(line: CartLine): Promise<void> {
    return this.execute(() => this.cart.remove(line));
  }
  clear(): Promise<void> {
    return this.execute(() => this.cart.clear());
  }
}

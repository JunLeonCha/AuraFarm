import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../../core/services/api';
import { Order, statusLabel } from '../../../core/models/models';

@Component({
  imports: [CommonModule, RouterLink],
  selector: 'app-order-detail',
  styleUrl: './order-detail.css',
  templateUrl: './order-detail.html',
})
export class OrderDetail implements OnInit {
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly admin = inject(Router).url.startsWith('/admin');
  readonly order = signal<Order | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly statusLabel = statusLabel;
  private readonly id = this.route.snapshot.paramMap.get('id');
  ngOnInit(): void {
    void this.load();
  }
  async load(): Promise<void> {
    try {
      this.order.set(
        await this.api.get<Order>((this.admin ? '/admin/orders/' : '/orders/') + this.id),
      );
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
  nextStatus(): string {
    return (
      ({ PAID: 'PREPARING', PREPARING: 'SHIPPED', SHIPPED: 'DELIVERED' } as Record<string, string>)[
        this.order()?.status ?? ''
      ] ?? ''
    );
  }
  async advance(): Promise<void> {
    if (!this.nextStatus()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.patch('/admin/orders/' + this.id + '/status', { status: this.nextStatus() });
      await this.load();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}

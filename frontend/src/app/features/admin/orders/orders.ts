import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../../core/services/api';
import { Order, ORDER_LABELS, statusLabel } from '../../../core/models/models';

@Component({
  imports: [CommonModule, FormsModule, RouterLink],
  selector: 'app-orders',
  styleUrl: './orders.css',
  templateUrl: './orders.html',
})
export class Orders implements OnInit {
  private readonly api = inject(Api);
  readonly orders = signal<Order[]>([]);
  readonly filter = signal('');
  readonly filtered = computed(() =>
    this.orders().filter((o) => !this.filter() || o.status === this.filter()),
  );
  readonly statuses = Object.entries(ORDER_LABELS).map(([key, value]) => ({ key, value }));
  readonly statusLabel = statusLabel;
  readonly error = signal('');
  readonly loading = signal(true);
  ngOnInit(): void {
    void this.api
      .get<Order[]>('/admin/orders')
      .then((orders) => this.orders.set(orders))
      .catch((error) => this.error.set(errorMessage(error)))
      .finally(() => this.loading.set(false));
  }
}

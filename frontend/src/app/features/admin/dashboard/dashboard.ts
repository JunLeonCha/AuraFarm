import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../../core/services/api';
import { Order, Product } from '../../../core/models/models';

@Component({
  imports: [CommonModule, RouterLink],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private readonly api = inject(Api);
  readonly productCount = signal(0);
  readonly orderCount = signal(0);
  readonly toPrepare = signal(0);
  readonly loading = signal(true);
  readonly error = signal('');
  ngOnInit(): void {
    void Promise.all([
      this.api.get<Product[]>('/admin/products'),
      this.api.get<Order[]>('/admin/orders'),
    ])
      .then(([products, orders]) => {
        this.productCount.set(products.length);
        this.orderCount.set(orders.length);
        this.toPrepare.set(orders.filter((o) => o.status === 'PAID').length);
      })
      .catch((error) => this.error.set(errorMessage(error)))
      .finally(() => this.loading.set(false));
  }
}

import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../../core/services/api';
import { Order, statusLabel } from '../../../core/models/models';

@Component({
  imports: [RouterLink],
  selector: 'app-payment-result',
  styleUrl: './payment-result.css',
  templateUrl: './payment-result.html',
})
export class PaymentResult implements OnInit {
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly cancelled = inject(Router).url.includes('annulation');
  readonly order = signal<Order | null>(null);
  readonly error = signal('');
  readonly statusLabel = statusLabel;
  ngOnInit(): void {
    const id = this.route.snapshot.queryParamMap.get('orderId');
    if (id)
      void this.api
        .get<Order>('/orders/' + id)
        .then((order) => this.order.set(order))
        .catch((error) => this.error.set(errorMessage(error)));
  }
}

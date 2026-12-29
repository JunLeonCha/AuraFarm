import { Component, OnInit, RESPONSE_INIT, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title, Meta } from '@angular/platform-browser';
import { Api, errorMessage } from '../../../core/services/api';
import { Cart } from '../../../core/services/cart';
import { Product as ProductModel, Variant, availableStock } from '../../../core/models/models';

@Component({
  imports: [CommonModule, RouterLink],
  selector: 'app-product',
  styleUrl: './product.css',
  templateUrl: './product.html',
})
export class Product implements OnInit {
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly cart = inject(Cart);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  readonly product = signal<ProductModel | null>(null);
  readonly selected = signal<Variant | null>(null);
  readonly imageIndex = signal(0);
  readonly quantity = signal(1);
  readonly stock = computed(() => (this.selected() ? availableStock(this.selected()!) : 0));
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  ngOnInit(): void {
    void this.load();
  }
  async load(): Promise<void> {
    try {
      const product = await this.api.get<ProductModel>(
        '/products/' + this.route.snapshot.paramMap.get('slug'),
      );
      this.product.set(product);
      this.selected.set(product.variants[0] ?? null);
      this.title.setTitle(product.name + ' — AuraFarm');
      this.meta.updateTag({ name: 'description', content: product.description });
    } catch (error) {
      if (this.response && error instanceof HttpErrorResponse && error.status === 404)
        this.response.status = 404;
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
  select(variant: Variant): void {
    this.selected.set(variant);
    this.quantity.set(1);
    this.error.set('');
  }
  async add(): Promise<void> {
    if (!this.product() || !this.selected()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.cart.add(this.product()!, this.selected()!, this.quantity());
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}

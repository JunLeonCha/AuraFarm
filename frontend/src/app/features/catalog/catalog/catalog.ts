import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  OnDestroy,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Api, errorMessage } from '../../../core/services/api';
import { Category, ProductPage } from '../../../core/models/models';
import { ProductCard } from '../../../shared/product-card/product-card';

@Component({
  imports: [CommonModule, FormsModule, RouterLink, ProductCard],
  selector: 'app-catalog',
  styleUrl: './catalog.css',
  templateUrl: './catalog.html',
})
export class Catalog implements OnInit, OnDestroy {
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private subscription?: Subscription;
  private loadSequence = 0;
  readonly categories = signal<Category[]>([]);
  readonly page = signal<ProductPage>({ items: [], total: 0, page: 1, limit: 12, totalPages: 0 });
  readonly loading = signal(true);
  readonly error = signal('');
  filters = { q: '', category: '', material: '', minPrice: '', maxPrice: '', sort: 'recent' };
  constructor() {
    afterNextRender(() => {
      const subscription = this.route.fragment.subscribe((fragment) => {
        if (fragment === 'search')
          this.host.nativeElement
            .querySelector<HTMLInputElement>('#search')
            ?.focus({ preventScroll: true });
      });
      this.destroyRef.onDestroy(() => subscription.unsubscribe());
    });
  }
  ngOnInit(): void {
    void this.api
      .get<Category[]>('/categories')
      .then((categories) => this.categories.set(categories))
      .catch(() => undefined);
    this.subscription = this.route.queryParamMap.subscribe((params) => {
      this.filters = {
        q: params.get('q') ?? '',
        category: params.get('category') ?? '',
        material: params.get('material') ?? '',
        minPrice: params.get('minPrice') ?? '',
        maxPrice: params.get('maxPrice') ?? '',
        sort: params.get('sort') ?? 'recent',
      };
      void this.load();
    });
  }
  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }
  async load(): Promise<void> {
    const sequence = ++this.loadSequence;
    this.loading.set(true);
    this.error.set('');
    try {
      const query: Record<string, string | number | undefined> = {
        search: this.filters.q,
        category: this.filters.category,
        material: this.filters.material,
        sort: this.filters.sort,
        minPrice: this.filters.minPrice
          ? Math.round(Number(this.filters.minPrice) * 100)
          : undefined,
        maxPrice: this.filters.maxPrice
          ? Math.round(Number(this.filters.maxPrice) * 100)
          : undefined,
        page: Number(this.route.snapshot.queryParamMap.get('page') ?? 1),
        limit: 12,
      };
      const result = await this.api.get<ProductPage>('/products', query);
      if (sequence === this.loadSequence) this.page.set(result);
    } catch (error) {
      if (sequence === this.loadSequence) this.error.set(errorMessage(error));
    } finally {
      if (sequence === this.loadSequence) this.loading.set(false);
    }
  }
  apply(): void {
    void this.router.navigate(['/catalogue'], { queryParams: { ...this.filters, page: 1 } });
  }
  reset(): void {
    void this.router.navigate(['/catalogue']);
  }
  goPage(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page },
      queryParamsHandling: 'merge',
    });
  }
}

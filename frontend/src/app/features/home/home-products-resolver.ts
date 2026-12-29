import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { Api, errorMessage } from '../../core/services/api';
import { Product, ProductPage } from '../../core/models/models';

export interface HomeCollection {
  items: Product[];
  error: string;
}

/** Le layout est complet à l'activation, avant la restauration du scroll par le routeur. */
export const homeProductsResolver: ResolveFn<HomeCollection> = async () => {
  const api = inject(Api);
  try {
    const page = await api.get<ProductPage>('/products', { limit: 8, sort: 'recent' });
    return { items: page.items, error: '' };
  } catch (error) {
    return { items: [], error: errorMessage(error) };
  }
};

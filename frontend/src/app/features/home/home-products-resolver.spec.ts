import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { vi } from 'vitest';
import { sampleProduct, testDoubles } from '../../../testing';
import { Home } from './home/home';
import { Api } from '../../core/services/api';
import { ProductPage } from '../../core/models/models';
import { homeProductsResolver } from './home-products-resolver';

describe('homeProductsResolver', () => {
  it('attend le catalogue avant de rendre le layout complet de l’accueil', async () => {
    const doubles = testDoubles();
    let release!: () => void;
    const get = vi.fn<() => Promise<ProductPage>>();
    get.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({ items: [sampleProduct], total: 1, page: 1, limit: 8, totalPages: 1 });
        }),
    );
    TestBed.configureTestingModule({
      providers: [
        ...doubles.providers,
        { provide: Api, useValue: { ...doubles.api, get } },
        provideRouter([
          { path: '', component: Home, resolve: { collection: homeProductsResolver } },
        ]),
      ],
    });
    let activated = false;
    const navigation = RouterTestingHarness.create('/').then((harness) => {
      activated = true;
      return harness;
    });
    await vi.waitFor(() =>
      expect(get).toHaveBeenCalledWith('/products', { limit: 8, sort: 'recent' }),
    );
    expect(activated).toBe(false);
    release();
    const harness = await navigation;
    expect(harness.routeNativeElement?.textContent).toContain(sampleProduct.name);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('garde une page et un bouton de réessai si le catalogue est indisponible', async () => {
    const doubles = testDoubles();
    doubles.api.get.mockRejectedValueOnce(new HttpErrorResponse({ status: 503 }));
    TestBed.configureTestingModule({
      providers: [
        ...doubles.providers,
        provideRouter([
          { path: '', component: Home, resolve: { collection: homeProductsResolver } },
        ]),
      ],
    });
    const harness = await RouterTestingHarness.create('/');
    expect(harness.routeNativeElement?.querySelector('[role="alert"]')?.textContent).toContain(
      'momentanément indisponible',
    );
    expect(
      harness.routeNativeElement?.querySelector('[role="alert"] button')?.textContent,
    ).toContain('Réessayer');
  });
});

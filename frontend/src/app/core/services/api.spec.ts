import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Api, errorMessage } from './api';

describe('Api — transport et erreurs', () => {
  let api: Api;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(Api);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('encode les filtres et exclut les valeurs absentes', async () => {
    const result = api.get('/products', {
      search: 'bague or',
      page: 2,
      material: '',
      minPrice: undefined,
    });
    const request = http.expectOne('/api/v1/products?search=bague%20or&page=2');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ items: [] });
    expect(await result).toEqual({ items: [] });
  });
  it('masque les détails internes sur une erreur serveur', () => {
    expect(
      errorMessage(
        new HttpErrorResponse({ status: 500, error: { message: 'SQL password database' } }),
      ),
    ).not.toContain('SQL');
  });
  it('expose les messages de validation utiles', () => {
    expect(
      errorMessage(
        new HttpErrorResponse({
          status: 400,
          error: { message: ['Email invalide', 'Adresse requise'] },
        }),
      ),
    ).toBe('Email invalide · Adresse requise');
  });
});

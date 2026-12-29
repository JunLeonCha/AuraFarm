import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth-interceptor';
import { Auth } from '../services/auth';
import { testDoubles } from '../../../testing';
describe('authInterceptor', () => {
  it('ne transmet jamais le token AURA à un domaine externe', async () => {
    const { auth } = testDoubles();
    auth.accessToken.set('secret-access');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Auth, useValue: auth },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const result = firstValueFrom(TestBed.inject(HttpClient).get('https://external.example/data'));
    const request = http.expectOne('https://external.example/data');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
    await result;
    http.verify();
  });
  it('ajoute le bearer aux requêtes de l’API locale', async () => {
    const { auth } = testDoubles();
    auth.accessToken.set('access');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Auth, useValue: auth },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const result = firstValueFrom(TestBed.inject(HttpClient).get('/api/v1/orders'));
    const request = http.expectOne('/api/v1/orders');
    expect(request.request.headers.get('Authorization')).toBe('Bearer access');
    request.flush([]);
    await result;
    http.verify();
  });
});

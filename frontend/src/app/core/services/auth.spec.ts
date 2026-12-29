import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Auth } from './auth';
import { sampleUser } from '../../../testing';

describe('Auth — cycle de session', () => {
  let auth: Auth;
  let http: HttpTestingController;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(Auth);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('conserve le JWT uniquement en mémoire et normalise le profil reçu', async () => {
    const login = auth.login('camille@aura.local', 'AuraClient2026!');
    const request = http.expectOne('/api/v1/auth/login');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ accessToken: 'access-test', user: sampleUser });
    await login;
    expect(auth.user()).toEqual(sampleUser);
    expect(auth.accessToken()).toBe('access-test');
    expect(localStorage.length).toBe(0);
  });
  it('mutualise les renouvellements parallèles pour ne pas rejouer le refresh rotatif', async () => {
    const one = auth.refresh();
    const two = auth.refresh();
    expect(one).toBe(two);
    http.expectOne('/api/v1/auth/refresh').flush({ accessToken: 'rotated', user: sampleUser });
    expect(await one).toBe(true);
    expect(await two).toBe(true);
    expect(auth.accessToken()).toBe('rotated');
  });
  it('efface la session si le refresh est révoqué', async () => {
    auth.user.set(sampleUser);
    auth.accessToken.set('old');
    const result = auth.refresh();
    http
      .expectOne('/api/v1/auth/refresh')
      .flush({ message: 'Session expirée' }, { status: 401, statusText: 'Unauthorized' });
    expect(await result).toBe(false);
    expect(auth.user()).toBeNull();
    expect(auth.accessToken()).toBeNull();
  });
  it('révoque la session serveur à la déconnexion', async () => {
    auth.user.set(sampleUser);
    auth.accessToken.set('old');
    const result = auth.logout();
    const request = http.expectOne('/api/v1/auth/logout');
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    request.flush({});
    await result;
    expect(auth.user()).toBeNull();
    expect(auth.accessToken()).toBeNull();
  });
});

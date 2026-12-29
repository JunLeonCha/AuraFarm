import assert from 'node:assert/strict';

// Le seed de démonstration doit avoir été exécuté. Tous les appels traversent Caddy.
const origin = process.env.SMOKE_BASE_URL ?? 'http://localhost:8080';
const checks = [];
const sessions = [];

async function request(path, status = 200, options = {}) {
  const response = await fetch(`${origin}${path}`, {
    ...options,
    headers: { Origin: origin, ...options.headers },
    signal: AbortSignal.timeout(15_000),
    redirect: 'manual',
  });
  assert.equal(response.status, status, `${options.method ?? 'GET'} ${path}`);
  checks.push(`${options.method ?? 'GET'} ${path} → ${status}`);
  return response;
}

const json = (value) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(value),
});
const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const cookieFrom = (response) => response.headers.getSetCookie()[0]?.split(';')[0];

async function login(email, password, role) {
  const response = await request('/api/v1/auth/login', 200, json({ email, password }));
  const data = await response.json();
  assert.equal(data.user.role, role);
  assert.ok(data.accessToken);
  const cookie = cookieFrom(response);
  assert.ok(cookie, 'Cookie de rafraîchissement absent');
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i);
  const session = { token: data.accessToken, cookie };
  sessions.push(session);
  return session;
}

try {
  const health = await (await request('/api/v1/health')).json();
  assert.equal(health.status, 'ok');
  assert.equal(health.database, 'up');
  const catalog = await (await request('/api/v1/products?limit=12')).json();
  assert.ok(catalog.total >= 8, 'Catalogue de démonstration incomplet');
  assert.ok(catalog.items.length > 0);
  await request(`/api/v1/products/${catalog.items[0].slug}`);
  await request('/api/v1/shop/config');
  await request('/images/hero.jpg');
  const home = await (await request('/')).text();
  assert.match(home, /AuraFarm/);
  const renderedCatalog = await (await request('/catalogue')).text();
  assert.ok(renderedCatalog.includes(catalog.items[0].name), 'Le catalogue SSR ne contient pas le produit');
  await request('/api/docs-json');
  await request('/api/v1/admin/products', 401);
  await request('/api/v1/products?unknownProperty=1', 400);

  const customer = await login('camille@aura.local', 'AuraClient2026!', 'CUSTOMER');
  await request('/api/v1/auth/me', 200, { headers: bearer(customer.token) });
  await request('/api/v1/cart', 200, { headers: bearer(customer.token) });
  await request('/api/v1/me/addresses', 200, { headers: bearer(customer.token) });
  await request('/api/v1/orders', 200, { headers: bearer(customer.token) });
  await request('/api/v1/admin/products', 403, { headers: bearer(customer.token) });
  await request('/api/v1/auth/refresh', 403, {
    method: 'POST', headers: { Cookie: customer.cookie, Origin: 'https://evil.example' },
  });
  const oldCookie = customer.cookie;
  const rotated = await request('/api/v1/auth/refresh', 200, {
    method: 'POST', headers: { Cookie: oldCookie },
  });
  customer.cookie = cookieFrom(rotated);
  assert.ok(customer.cookie);
  await request('/api/v1/auth/refresh', 401, {
    method: 'POST', headers: { Cookie: oldCookie },
  });

  const admin = await login('admin@aura.local', 'AuraAdmin2026!', 'ADMIN');
  await request('/api/v1/admin/products', 200, { headers: bearer(admin.token) });
  await request('/api/v1/admin/categories', 200, { headers: bearer(admin.token) });
  await request('/api/v1/admin/orders', 200, { headers: bearer(admin.token) });
} finally {
  for (const session of sessions) {
    await request('/api/v1/auth/logout', 200, {
      method: 'POST', headers: { Cookie: session.cookie },
    });
  }
}

console.log(JSON.stringify({ origin, passed: checks.length, checks }, null, 2));

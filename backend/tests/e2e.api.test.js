const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { before, test } = require('node:test');

const apiUrl = process.env.CAMPUSSHARE_API_URL || 'http://localhost:5000/api';
const day = 24 * 60 * 60 * 1000;
const today = Date.now();
const loanDates = {
  start_date: new Date(today + day).toISOString().slice(0, 10),
  end_date: new Date(today + 3 * day).toISOString().slice(0, 10),
};
let aarav;
let priya;
let kabir;

async function call(path, expectedStatus, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  const text = await response.text();
  assert.equal(response.status, expectedStatus, `${method} ${path}: ${text}`);
  return JSON.parse(text);
}

before(async () => {
  [aarav, priya, kabir] = await Promise.all(
    ['Aarav', 'Priya', 'Kabir'].map(async (name) => {
      const email = `${name.toLowerCase()}@campus.edu`;
      const { token, user } = await call('/auth/login', 200, {
        method: 'POST',
        body: { email, password: 'password123' },
      });
      assert.ok(token, `${name} should receive a token`);
      assert.equal(user.name, name);
      assert.equal(user.email, email);
      return { token, user };
    })
  );
});

async function createListing(t) {
  const marker = randomUUID();
  const item = await call('/items', 201, {
    method: 'POST',
    token: aarav.token,
    body: { title: `API test calculator ${marker}`, category: 'Calculators', condition: 'Good' },
  });
  t.after(() => call(`/items/${item.id}`, 200, { method: 'DELETE', token: aarav.token }));
  return { item, marker };
}

function borrow(itemId, token, expectedStatus, dates = loanDates) {
  return call('/requests', expectedStatus, {
    method: 'POST',
    token,
    body: { item_id: itemId, ...dates },
  });
}

function changeStatus(requestId, status, expectedStatus = 200) {
  return call(`/requests/${requestId}/status`, expectedStatus, {
    method: 'PATCH',
    token: aarav.token,
    body: { status },
  });
}

test('seeded users can log in and use their JWTs', async () => {
  await call('/auth/me', 401);
  for (const { token, user } of [aarav, priya, kabir]) {
    const profile = await call('/auth/me', 200, { token });
    assert.equal(profile.user.id, user.id);
    assert.equal(profile.user.email, user.email);
  }
});

test('a newly created listing is discoverable by search and category', async (t) => {
  const { item, marker } = await createListing(t);
  assert.equal(item.owner_id, aarav.user.id);
  assert.equal(item.status, 'available');

  const search = new URLSearchParams({ search: marker, category: item.category });
  const matches = await call(`/items?${search}`, 200);
  assert.deepEqual(matches.map(({ id }) => id), [item.id]);

  search.set('category', 'Books');
  assert.deepEqual(await call(`/items?${search}`, 200), []);
  search.set('category', item.category);
  search.set('search', `${marker}-no-match`);
  assert.deepEqual(await call(`/items?${search}`, 200), []);
});

test('borrow requests reject self-borrowing and reversed dates', async (t) => {
  const { item } = await createListing(t);
  const ownItem = await borrow(item.id, aarav.token, 400);
  assert.match(ownItem.error, /cannot borrow your own item/i);

  const reversedDates = await borrow(item.id, priya.token, 400, {
    start_date: loanDates.end_date,
    end_date: loanDates.start_date,
  });
  assert.match(reversedDates.error, /end_date must be greater than or equal to start_date/i);
});

test('approval blocks a competing request and a return restores availability and credits the borrower', async (t) => {
  const { item } = await createListing(t);
  const statsPath = `/users/${priya.user.id}/stats`;
  const beforeReturn = await call(statsPath, 200);
  const first = await borrow(item.id, priya.token, 201);
  const competing = await borrow(item.id, kabir.token, 201);
  assert.equal(first.status, 'pending');
  assert.equal(competing.status, 'pending');

  const approved = await changeStatus(first.id, 'approve');
  let returned;
  try {
    assert.equal(approved.status, 'approved');
    assert.equal((await call(`/items/${item.id}`, 200)).status, 'borrowed');

    const kabirRequests = await call('/requests/outgoing', 200, { token: kabir.token });
    assert.equal(kabirRequests.find(({ id }) => id === competing.id)?.status, 'rejected');
    await changeStatus(competing.id, 'approve', 400);
  } finally {
    returned = await changeStatus(first.id, 'mark_returned');
  }

  assert.equal(returned.status, 'returned');
  assert.equal((await call(`/items/${item.id}`, 200)).status, 'available');
  assert.equal((await call(statsPath, 200)).completed_returns, beforeReturn.completed_returns + 1);
});

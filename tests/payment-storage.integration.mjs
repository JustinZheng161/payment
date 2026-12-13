// All requests go to a temporary loopback-only instance using fake credentials.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const app = fileURLToPath(new URL('../dist/app.js', import.meta.url));
const storageFile = new URL('../dist/services/payment.storage.js', import.meta.url);

async function pickPort() {
  const socket = net.createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  return port;
}

function sign(secret, components) {
  return createHmac('sha512', secret).update(components.join(':')).digest('hex');
}

function order(secret, index, amount = 12.34) {
  const args = {
    merchantId: 'fixture-merchant',
    orderId: 'fixture-order-' + index,
    amount,
    currency: 'CNY',
    description: 'Synthetic test only',
    customerEmail: 'fixture@example.test',
    callbackUrl: 'https://example.test/callback',
    timestamp: Math.floor(Date.now() / 1000),
  };
  return { ...args, signature: sign(secret,
    [args.merchantId, args.orderId, args.amount, args.currency, args.timestamp]) };
}

function post(body) {
  return { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } };
}

async function json(endpoint, options) {
  const result = await fetch(endpoint, { ...options, redirect: 'error', signal: AbortSignal.timeout(10000) });
  return { status: result.status, body: await result.json() };
}

async function start(dataDir, temp, secret) {
  const port = await pickPort();
  const origin = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, [app], {
    cwd: temp,
    env: {
      NODE_ENV: 'test',
      HOST: '127.0.0.1',
      PORT: String(port),
      PAYMENT_STORE_DIR: dataDir,
      LOG_FILE: path.join(temp, 'local-test.log'),
      RATE_LIMIT_MAX: '2000',
      HMAC_SECRET: secret,
      ENCRYPTION_KEY: 'fake-fixture-only-do-not-reuse',
      JWT_SECRET: 'fake-fixture-only',
      CSRF_SECRET: 'fake-fixture-only',
      PAYMENT_GATEWAY_KEY: 'fake-provider-key',
      PAYMENT_GATEWAY_SECRET: 'fake-provider-secret',
      FEEDBACK_URL_SECRET: 'fake-storage-test-secret',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  for (const pipe of [child.stdout, child.stderr]) {
    pipe.on('data', chunk => { output = (output + chunk).slice(-6000); });
  }
  const finished = once(child, 'exit');
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    await finished;
  };
  try {
    for (let i = 0; i < 180; i++) {
      if (child.exitCode !== null) throw new Error('Local server exited: ' + output);
      let ready;
      try { ready = await json(origin + '/api/health'); } catch { /* still starting */ }
      if (ready?.status === 200 && ready.body.success === true) return { origin, stop };
      await pause(30);
    }
    throw new Error('Local server not ready: ' + output);
  } catch (error) {
    await stop();
    throw error;
  }
}

test('fake transaction state survives restart; bad storage is preserved, then recovers', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'payment-storage-check-'));
  const store = path.join(temp, 'store');
  const file = path.join(store, 'payments.json');
  const secret = randomBytes(32).toString('hex');
  let service;
  try {
    service = await start(store, temp, secret);
    const first = await json(service.origin + '/api/payments', post(order(secret, 'first')));
    assert.equal(first.status, 200);
    assert.equal(first.body.success, true);
    const id = first.body.data.transactionId;
    assert.equal(new URL(first.body.data.paymentUrl).hostname, 'payment-gateway.example.com');
    const route = '/api/payments/' + id + '/status';
    const pending = await json(service.origin + route);
    assert.equal(pending.body.data.status, 'pending');
    assert.equal(pending.body.data.amount, 12.34);
    assert.equal(pending.body.data.currency, 'CNY');
    const feedback = { transactionId: id, status: 'success', timestamp: Math.floor(Date.now() / 1000) };
    const finished = await json(service.origin + '/api/feedback/' + id, post({
      ...feedback,
      signature: sign(secret, [feedback.transactionId, feedback.status, feedback.timestamp]),
    }));
    assert.equal(finished.status, 200);
    assert.equal(finished.body.data.transactionId, id);
    await service.stop();
    service = await start(store, temp, secret);
    const retained = await json(service.origin + route);
    assert.equal(retained.status, 200);
    assert.equal(retained.body.data.status, 'completed');
    assert.equal(retained.body.data.createdAt, pending.body.data.createdAt);
    assert.ok(Date.parse(retained.body.data.updatedAt) >= Date.parse(retained.body.data.createdAt));
    const recoverySnapshot = await readFile(file);
    if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600);

    for (const bad of ['{\n', '[]', JSON.stringify({[id]: { ...retained.body.data, createdAt: 'bad date' }})]) {
      await writeFile(file, bad);
      const readError = await json(service.origin + route);
      assert.equal(readError.status, 503);
      assert.equal(readError.body.error, 'Payment storage is temporarily unavailable');
      assert.equal(typeof readError.body.requestId, 'string');

      const writeError = await json(service.origin + '/api/payments', post(order(secret, 'blocked')));
      assert.equal(writeError.status, 503);
      assert.equal(writeError.body.error, readError.body.error);
      assert.deepEqual(await readFile(file), Buffer.from(bad));
      assert.deepEqual(await readdir(store), ['payments.json']);
    }

    await writeFile(file, recoverySnapshot);
    const recovered = await json(service.origin + route);
    assert.equal(recovered.status, 200);
    assert.equal(recovered.body.data.status, 'completed');

    const previousStore = process.env.PAYMENT_STORE_DIR;
    process.env.PAYMENT_STORE_DIR = store;
    try {
      const { PaymentStorage } = await import(storageFile);
      const record = await PaymentStorage.get(id);
      assert.ok(record.createdAt instanceof Date && record.updatedAt instanceof Date);
      assert.equal(record.createdAt.toISOString(), pending.body.data.createdAt);
    } finally {
      if (previousStore === undefined) delete process.env.PAYMENT_STORE_DIR;
      else process.env.PAYMENT_STORE_DIR = previousStore;
    }

    const count = Number(process.env.PAYMENT_TEST_CONCURRENT_WRITES || '24');
    const startTime = performance.now();
    const persisted = await Promise.all(Array.from({ length: count }, async (_, i) => {
      const amount = (1234 + i) / 100;
      const item = order(secret, i, amount);
      const created = await json(service.origin + '/api/payments', post(item));
      assert.equal(created.status, 200);
      const tx = created.body.data.transactionId;
      const verified = await json(service.origin + '/api/payments/' + tx + '/status');
      assert.equal(verified.status, 200);
      assert.equal(verified.body.data.status, 'pending');
      assert.equal(verified.body.data.amount, amount);
      assert.equal(verified.body.data.orderId, item.orderId);
      assert.equal(verified.body.data.merchantId, item.merchantId);
      return tx;
    }));
    assert.equal(new Set(persisted).size, count);
    const all = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(Object.keys(all).length, count + 1);
    assert.equal(all[id].status, 'completed');
    assert.deepEqual(await readdir(store), ['payments.json']);
    console.log(JSON.stringify({ concurrentWriteReadPairs: count, wallMs: Math.round(performance.now() - startTime),
      persistedCount: count + 1, faultCases: 3, externalCalls: 0 }));
  } finally {
    if (service) await service.stop();
    await rm(temp, { recursive: true, force: true });
  }
});

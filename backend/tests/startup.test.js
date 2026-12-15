const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const mongoose = require('mongoose');
const {once} = require('node:events');

test('production answers during database startup without exposing protected data', async t => {
  Object.assign(process.env, {
    NODE_ENV:'production', PORT:'0', BIND_HOST:'127.0.0.1',
    APP_ORIGIN:'https://example.test', SESSION_SECRET:'x'.repeat(40),
    MONGODB_URI:'mongodb://127.0.0.1:1/startup-test', VERCEL:'',
  });
  t.mock.method(mongoose,'connect',() => new Promise(() => {}));
  const listen = t.mock.method(express.application,'listen');
  require('../server');
  const server = listen.mock.calls[0].result;
  t.after(() => server.close());
  await once(server,'listening');
  for (const path of ['/healthz','/api/auth/me','/api/records','/api/test']) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`);
    assert.equal(response.status,503);
    assert.equal(response.headers.get('cache-control'),'no-store');
    if (path.startsWith('/api/')) assert.equal(response.headers.get('retry-after'),'5');
  }
});

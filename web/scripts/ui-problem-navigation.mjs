/** Self-contained regression against the production bundle; no real database is used. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
assert.ok(fs.existsSync(path.join(dist, 'index.html')), 'Run npm run build first');
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const target = path.resolve(dist, `.${pathname}`);
  if (!target.startsWith(`${path.resolve(dist)}${path.sep}`) && target !== path.resolve(dist)) {
    res.writeHead(403).end();
    return;
  }
  const file = fs.existsSync(target) && fs.statSync(target).isFile() ? target : path.join(dist, 'index.html');
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  res.end(fs.readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
let browser;

function gate() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
}

function problem(id) {
  return {
    problem: { id, title: `Navigation problem ${id}`, difficulty: 'easy', description: 'Compute $a+b$.', input_format: '', output_format: '', hint: '', time_limit_ms: 2000, memory_limit_mb: 256 },
    samples: [{ id, input: `${id} ${id}\n`, expected_output: `${id * 2}\n`, ord: 1 }],
    stats: { submitCount: 0, acCount: 0, solvedUsers: 0, acRate: null },
    mine: { submitCount: 0, lastStatus: null, solved: false }, tags: [], favorited: false,
  };
}

try {
  const channel = process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined);
  browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
  const landing = await browser.newPage();
  const scripts = [];
  landing.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await landing.goto(`${base}/login`);
  await landing.getByRole('button', { name: '登录', exact: true }).waitFor();
  assert.equal(scripts.some((url) => /(?:CodeEditor|codemirror|katex|markdown|ProblemDetailPage)/i.test(url)), false,
    'login must not preload editor or math bundles');
  assert.equal(await landing.getByText(/admin123/).count(), 0);
  await landing.close();
  console.log('PASS lazy landing and hidden demo credentials');
  for (const scenario of ['live-stream', 'pending-submit', 'pending-ticket', 'pending-poll', 'pending-detail']) {
    const page = await browser.newPage();
    const held = gate();
    const reached = gate();
    const errors = [];
    let detailRequests = 0;
    page.on('pageerror', (err) => errors.push(err.message));
    await page.addInitScript(() => {
      localStorage.setItem('oj_token', 'navigation-test');
      localStorage.setItem('oj_user', JSON.stringify({ id: 1, username: 'navigation-test', role: 'user' }));
      window.__streams = [];
      window.EventSource = class {
        constructor(url) { this.url = url; this.closed = false; window.__streams.push(this); }
        close() { this.closed = true; }
      };
    });
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      let json;
      if (url.pathname === '/api/auth/me') json = { user: { id: 1, username: 'navigation-test', role: 'user' } };
      else if (url.pathname === '/api/meta/languages') json = { languages: [{ id: 'cpp', label: 'C++' }] };
      else if (url.pathname === '/api/templates' || (url.pathname === '/api/submissions' && route.request().method() === 'GET')) json = { items: [] };
      else if (/^\/api\/problems\/\d+$/.test(url.pathname)) json = problem(Number(url.pathname.split('/').at(-1)));
      else if (url.pathname === '/api/submissions' && route.request().method() === 'POST') {
        if (scenario === 'pending-submit') { reached.resolve(); await held.promise; }
        json = { id: 101, status: 'PENDING' };
      } else if (url.pathname.endsWith('/stream-ticket')) {
        if (scenario === 'pending-ticket') { reached.resolve(); await held.promise; }
        if (scenario === 'pending-poll') {
          await route.fulfill({ status: 503, json: { error: { message: 'Use polling fallback' } } });
          return;
        }
        json = { ticket: 'navigation-ticket' };
      } else if (url.pathname === '/api/submissions/101') {
        detailRequests += 1;
        reached.resolve();
        await held.promise;
        json = { submission: { id: 101, problem_id: 1, status: scenario === 'pending-poll' ? 'JUDGING' : 'AC', time_ms: 10, memory_kb: 0, pass_count: 1, total_count: 1, compile_msg: null }, cases: [] };
      } else {
        errors.push(`Unexpected API request: ${url.pathname}`);
        json = {};
      }
      await route.fulfill({ json });
    });

    try {
      await page.goto(`${base}/problems/1`);
      await page.getByRole('heading', { name: 'Navigation problem 1', exact: true }).waitFor();
      await page.getByRole('button', { name: '提交代码', exact: true }).click();
      if (scenario === 'live-stream' || scenario === 'pending-detail') {
        await page.waitForFunction(() => window.__streams.length === 1);
        if (scenario === 'pending-detail') {
          await page.evaluate(() => window.__streams[0].onmessage({ data: JSON.stringify({ type: 'done', status: 'AC' }) }));
          await reached.promise;
        }
      } else await reached.promise;

      // BrowserRouter parameter navigation, deliberately without a document reload.
      await page.evaluate(() => {
        history.pushState({}, '', '/problems/2');
        dispatchEvent(new PopStateEvent('popstate'));
      });
      await page.getByRole('heading', { name: 'Navigation problem 2', exact: true }).waitFor();
      held.resolve();
      if (scenario === 'live-stream') {
        // A message already queued before close() must also be ignored.
        await page.evaluate(() => window.__streams[0].onmessage({ data: JSON.stringify({ type: 'done', status: 'AC' }) }));
      }
      await page.waitForTimeout(scenario === 'pending-poll' ? 1800 : 250);
      assert.equal(await page.getByText('(0/0)', { exact: true }).count(), 1, `${scenario}: problem 2 statistics stay untouched`);
      assert.equal(await page.getByText(/^我的提交\s*0$/).count(), 1, `${scenario}: no foreign submission is counted`);
      assert.equal(await page.locator('textarea').first().inputValue(), '2 2\n', `${scenario}: sample input belongs to problem 2`);
      assert.equal(await page.getByRole('button', { name: '提交代码', exact: true }).isEnabled(), true);
      assert.equal(await page.evaluate(() => window.__streams.some((stream) => !stream.closed)), false, `${scenario}: no old subscription survives`);
      assert.equal(detailRequests, ['pending-poll', 'pending-detail'].includes(scenario) ? 1 : 0, `${scenario}: no old request restarts polling`);
      assert.deepEqual(errors, [], scenario);
      console.log(`PASS ${scenario}`);
    } finally {
      held.resolve();
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}

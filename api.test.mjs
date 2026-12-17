import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
test(
  'API checks policy, detects stale updates and persists after restart',
  { timeout: 10000 },
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ig-'));
    const origin = 'http://127.0.0.1:8787';
    let child;
    async function start() {
      child = spawn(process.execPath, ['server.mjs'], {
        env: { ...process.env, DB_FILE: join(dir, 'test.sqlite') },
      });
      await Promise.race([
        once(child.stdout, 'data'),
        once(child, 'exit').then(() => {
          throw Error('Could not start API. Is port 8787 free?');
        }),
      ]);
    }
    const post = (type) =>
      fetch(origin + '/api/action', {
        method: 'POST',
        headers: { origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: 0,
          action: { type, index: 0, id: 1001, role: 'Approve payments' },
        }),
      });
    try {
      await start();
      assert.equal((await post('approve')).status, 400);
      assert.equal((await post('reject')).status, 200);
      assert.equal((await post('reset')).status, 409);
      child.kill();
      await once(child, 'exit');
      await start();
      const data = await (await fetch(origin + '/api/state')).json();
      assert.equal(data.state.requests[0].status, 'Rejected');
    } finally {
      if (child?.exitCode === null && !child.killed) {
        child.kill();
        await once(child, 'exit');
      }
      rmSync(dir, { recursive: true, force: true });
    }
  },
);

import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { act, seed } from './dist/policy.mjs';
const db = new DatabaseSync(process.env.DB_FILE || 'lab.sqlite');
db.exec(
  'CREATE TABLE IF NOT EXISTS lab (id INTEGER PRIMARY KEY, version INTEGER, data TEXT)',
);
db.prepare('INSERT OR IGNORE INTO lab VALUES (1,0,?)').run(
  JSON.stringify(seed()),
);
const origin = 'http://127.0.0.1:8787';
createServer(async (req, res) => {
  const reply = (status, data) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(data));
  };
  try {
    if (req.headers.host !== '127.0.0.1:8787')
      return reply(403, 'Invalid host');
    if (req.url === '/api/state' && req.method === 'GET') {
      const { version, data } = db.prepare('SELECT * FROM lab').get();
      return reply(200, { version, state: JSON.parse(data) });
    }
    if (req.url === '/api/action' && req.method === 'POST') {
      if (
        req.headers.origin !== origin ||
        req.headers['content-type'] !== 'application/json'
      )
        return reply(403, 'Invalid origin or content type');
      let raw = '';
      for await (const part of req.setEncoding('utf8')) {
        raw += part;
        if (raw.length > 4096) return reply(413, 'Too large');
      }
      const { version, action } = JSON.parse(raw);
      const row = db.prepare('SELECT * FROM lab').get();
      if (row.version !== version)
        return reply(409, 'Data changed. Refresh the browser.');
      const state = action.type === 'reset' ? seed() : JSON.parse(row.data);
      if (action.type !== 'reset') act(state, action);
      db.prepare('UPDATE lab SET data=?,version=version+1').run(
        JSON.stringify(state),
      );
      return reply(200, { state, version: version + 1 });
    }
    const mime = new Map([
      ['/', 'text/html'],
      ['/style.css', 'text/css'],
      ['/app.mjs', 'text/javascript'],
      ['/policy.mjs', 'text/javascript'],
    ]);
    if (!mime.has(req.url)) return reply(404, 'Not found');
    const body = readFileSync(
      new URL(
        './dist' + (req.url === '/' ? '/index.html' : req.url),
        import.meta.url,
      ),
    );
    res.writeHead(200, {
      'Content-Type': mime.get(req.url) + '; charset=utf-8',
    });
    res.end(body);
  } catch (e) {
    reply(400, e.message);
  }
}).listen(8787, '127.0.0.1', () => console.log(origin));

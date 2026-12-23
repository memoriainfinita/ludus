// A copy of LUDUS in a temporary folder with three invented games, served on a free port.
// The server writes next to itself, so the tests never reach the real games.js or img/.
import { copyFileSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.LUDUS_DIR || resolve(dirname(fileURLToPath(import.meta.url)), '..');
const freePort = () => new Promise(ok => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

const GAMES = `window.GAMES = [
  {id:"g1", name:"Uno", aka:[], platform:"PC / DOS", year:1985, dev:"A", note:"nota", archive_id:"uno", video:"", images:["g1-a.png","g1-b.png"]},
  {id:"g2", name:"Dos", aka:[], platform:"Game Gear", year:1991, dev:"B", note:"", archive_id:"", video:"", images:["g2-a.png"]},
  {id:"g3", name:"Tres", aka:[], platform:"PC / DOS", year:1992, dev:"C", note:"", archive_id:"tres", video:"", images:[]},
];
`;

export async function lab() {
  const dir = mkdtempSync(join(tmpdir(), 'ludus-test-'));
  for (const f of ['server.mjs', 'index.html']) copyFileSync(join(ROOT, f), join(dir, f));
  mkdirSync(join(dir, 'img')); writeFileSync(join(dir, 'games.js'), GAMES);
  for (const f of ['g1-a.png', 'g1-b.png', 'g2-a.png']) writeFileSync(join(dir, 'img', f), f);
  const port = await freePort(), url = `http://127.0.0.1:${port}`;
  const p = spawn(process.execPath, ['server.mjs'], { cwd: dir, env: { ...process.env, PORT: String(port), HOST: '' }, stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise((ok, ko) => { p.stdout.once('data', ok); p.once('exit', () => ko(new Error('server did not start'))); });
  const api = async (method, path, body) => {
    const r = await fetch(url + path, { method, body: body === undefined || Buffer.isBuffer(body) ? body : JSON.stringify(body) });
    return { status: r.status, ...(await r.json()) };
  };
  return {
    dir, port, url, api, original: GAMES,
    games: async () => (await fetch(url + '/api/games')).json(),
    ls: d => { try { return readdirSync(join(dir, d)); } catch { return []; } },
    read: f => readFileSync(join(dir, f), 'utf8'),
    close: () => new Promise(ok => { p.once('exit', () => { rmSync(dir, { recursive: true, force: true }); ok(); }); if (p.exitCode === null) p.kill(); else { rmSync(dir, { recursive: true, force: true }); ok(); } }),
  };
}

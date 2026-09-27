// LUDUS local server. Zero dependencies. Run: node server.mjs
// Serves this folder and writes games.js / img/ on behalf of the page.
import http from 'node:http';
import { readFile, writeFile, rename, mkdir, copyFile, stat } from 'node:fs/promises';
import { join, dirname, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8286;
const HOST = process.env.HOST || '127.0.0.1';
const GAMES = join(ROOT, 'games.js');
const IMG = join(ROOT, 'img');
const BACKUPS = join(ROOT, '.backups');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8'
};
const IMG_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];

const HEADER = [
  '// One game per line. Fields: id, name, aka, platform, year, dev, note, archive_id, video, images',
  '// aka: other names it was known by (searchable)',
  '// year: release year; null if unknown',
  '// archive_id: the part after archive.org/details/ ; "" if none',
  '// video: full URL of a longplay or gameplay video ; "" if none',
  '// images: file names inside img/'
];

/* ---------- games.js read / write ---------- */

function clean(g) {
  const y = parseInt(g.year, 10);
  const str = v => String(v ?? '').trim();
  return {
    id: str(g.id), name: str(g.name),
    aka: (Array.isArray(g.aka) ? g.aka : []).map(str).filter(Boolean),
    platform: str(g.platform) || 'Otra', year: Number.isNaN(y) ? null : y,
    dev: str(g.dev), note: str(g.note), archive_id: str(g.archive_id),
    video: /^https?:\/\//i.test(str(g.video)) ? str(g.video) : '',
    images: (Array.isArray(g.images) ? g.images : []).map(str).filter(Boolean)
  };
}

async function readGames() {
  const src = await readFile(GAMES, 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(src, ctx, { timeout: 1000 });
  return (ctx.window.GAMES || []).map(clean);
}

function serialize(list) {
  const J = JSON.stringify;
  const lines = list.map(g =>
    `  {id:${J(g.id)}, name:${J(g.name)}, aka:${J(g.aka)}, platform:${J(g.platform)}, year:${g.year ?? 'null'}, ` +
    `dev:${J(g.dev)}, note:${J(g.note)}, archive_id:${J(g.archive_id)}, video:${J(g.video)}, images:${J(g.images)}},`);
  return [...HEADER, 'window.GAMES = [', ...lines, '];', ''].join('\n');
}

function stamp() { return new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15); }

async function writeGames(list) {
  await mkdir(BACKUPS, { recursive: true });
  await copyFile(GAMES, join(BACKUPS, `games-${stamp()}.js`));
  const tmp = GAMES + '.tmp';
  await writeFile(tmp, serialize(list), 'utf8');
  await rename(tmp, GAMES);
}

// one mutation at a time: read, change, write
let queue = Promise.resolve();
function mutate(fn) {
  const run = queue.then(async () => { const list = await readGames(); const out = await fn(list); await writeGames(list); return out; });
  queue = run.catch(() => {});
  return run;
}

function nextId(list) {
  const max = list.reduce((m, g) => Math.max(m, parseInt(g.id.replace(/^g/, ''), 10) || 0), 0);
  return 'g' + (max + 1);
}

/* ---------- http helpers ---------- */

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Demasiado grande')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  try { return JSON.parse((await readBody(req, 1e6)).toString('utf8')); }
  catch (e) { throw e instanceof HttpError ? e : new HttpError(400, 'JSON no válido'); }
}

function checkOrigin(req) {
  const o = req.headers.origin;
  if (o && o !== `http://127.0.0.1:${PORT}` && o !== `http://localhost:${PORT}`) throw new HttpError(403, 'Origen no permitido');
}

function findGame(list, id) {
  const g = list.find(x => x.id === id);
  if (!g) throw new HttpError(404, 'No existe el juego ' + id);
  return g;
}

function safeImgName(name) {
  const ext = extname(name).toLowerCase();
  if (!IMG_EXT.includes(ext)) throw new HttpError(415, 'Formato no admitido. Usa PNG, JPG, GIF o WebP');
  const base = name.slice(0, -ext.length).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'img';
  return { base, ext };
}

async function freeName(base, ext) {
  for (let i = 1; ; i++) {
    const name = i === 1 ? base + ext : `${base}-${i}${ext}`;
    try { await stat(join(IMG, name)); } catch { return name; }
  }
}

/* ---------- api ---------- */

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const m = req.method;

  if (parts[1] === 'ping' && m === 'GET') return send(res, 200, { ok: true });
  if (parts[1] === 'games' && m === 'GET' && parts.length === 2) return send(res, 200, await readGames());

  checkOrigin(req);

  if (parts[1] === 'games' && m === 'POST' && parts.length === 2) {
    const body = clean(await readJson(req));
    if (!body.name) throw new HttpError(400, 'Falta el nombre');
    const game = await mutate(list => { const g = { ...body, id: nextId(list), images: [] }; list.push(g); return g; });
    return send(res, 201, { game, games: await readGames() });
  }

  if (parts[1] === 'games' && parts.length === 3) {
    const id = decodeURIComponent(parts[2]);
    if (m === 'PUT') {
      const body = clean(await readJson(req));
      if (!body.name) throw new HttpError(400, 'Falta el nombre');
      const game = await mutate(list => {
        const i = list.indexOf(findGame(list, id));
        list[i] = { ...body, id, images: list[i].images }; // images are managed by /api/img
        return list[i];
      });
      return send(res, 200, { game, games: await readGames() });
    }
    if (m === 'DELETE') {
      await mutate(list => { list.splice(list.indexOf(findGame(list, id)), 1); });
      return send(res, 200, { games: await readGames() });
    }
  }

  if (parts[1] === 'img' && m === 'POST') {
    const id = url.searchParams.get('game') || '';
    const { base, ext } = safeImgName(url.searchParams.get('name') || '');
    const data = await readBody(req, 20e6);
    if (!data.length) throw new HttpError(400, 'Imagen vacía');
    let file;
    await mutate(async list => {
      const g = findGame(list, id);
      await mkdir(IMG, { recursive: true });
      file = await freeName(`${id}-${base}`, ext);
      await writeFile(join(IMG, file), data);
      g.images.push(file);
    });
    return send(res, 201, { file, games: await readGames() });
  }

  if (parts[1] === 'img' && m === 'DELETE') {
    const id = url.searchParams.get('game') || '';
    const file = url.searchParams.get('file') || '';
    await mutate(async list => {
      const g = findGame(list, id);
      if (!g.images.includes(file)) throw new HttpError(404, 'La imagen no está en ese juego');
      g.images = g.images.filter(f => f !== file);
      // never delete: move the file to .backups/img/
      await mkdir(join(BACKUPS, 'img'), { recursive: true });
      try { await rename(join(IMG, file), join(BACKUPS, 'img', `${stamp()}-${file}`)); } catch {}
    });
    return send(res, 200, { games: await readGames() });
  }

  throw new HttpError(404, 'Ruta desconocida');
}

/* ---------- static ---------- */

async function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Método no permitido');
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = normalize(join(ROOT, rel));
  if (!file.startsWith(ROOT + sep)) throw new HttpError(403, 'Fuera de la carpeta');
  if (file.slice(ROOT.length + 1).split(sep).some(p => p.startsWith('.'))) throw new HttpError(404, 'No encontrado');
  let data;
  try { data = await readFile(file); } catch { throw new HttpError(404, 'No encontrado'); }
  send(res, 200, data, MIME[extname(file).toLowerCase()] || 'application/octet-stream');
}

/* ---------- main ---------- */

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else await serveStatic(req, res, url);
  } catch (e) {
    const code = e instanceof HttpError ? e.code : 500;
    if (code === 500) console.error(e);
    if (!res.headersSent) send(res, code, { error: e.message });
  }
}).listen(PORT, HOST, () => console.log(`LUDUS en http://${HOST}:${PORT}/`));

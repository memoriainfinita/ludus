// node --test "test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { lab } from './lab.mjs';

const it = (name, fn) => test(name, async () => { const l = await lab(); try { await fn(l); } finally { await l.close(); } });

it('every write leaves its own backup, also within the same second', async l => {
  for (const name of ['x', 'y', 'z']) await l.api('POST', '/api/games', { name });
  const files = l.ls('.backups').filter(f => f.startsWith('games-'));
  assert.equal(files.length, 3);
  assert.ok(files.some(f => l.read('.backups/' + f) === l.original), 'the first state is kept');
});

it('saving over a change made meanwhile is refused, and says what there is now', async l => {
  const [base] = await l.games();
  await l.api('PUT', '/api/games/g1', { ...base, note: 'de fuera' });
  const r = await l.api('PUT', '/api/games/g1', { ...base, dev: 'mío', base });
  assert.equal(r.status, 409);
  assert.equal(r.game.note, 'de fuera');
  assert.equal((await l.games())[0].dev, 'A');
});

it('an image added meanwhile is not a conflict, and base is optional', async l => {
  const [base] = await l.games();
  await l.api('POST', '/api/img?game=g1&name=c.png', Buffer.from('c'));
  assert.equal((await l.api('PUT', '/api/games/g1', { ...base, dev: 'mío', base })).status, 200);
  assert.equal((await l.api('PUT', '/api/games/g1', { ...base, dev: 'otro' })).status, 200);
});

it('a year that is not a number is refused', async l => {
  const [g] = await l.games();
  assert.equal((await l.api('POST', '/api/games', { name: 'x', year: 'hacia 1990' })).status, 400);
  assert.equal((await l.api('PUT', '/api/games/g1', { ...g, year: '1987-88' })).status, 400);
  assert.equal((await l.games())[0].year, 1985);
  for (const [year, saved] of [[1990, 1990], [' 1990 ', 1990], ['', null], [null, null]])
    assert.equal((await l.api('POST', '/api/games', { name: 'x', year })).game.year, saved);
});

it('a .jfif image is saved as .jpg', async l => {
  const r = await l.api('POST', '/api/img?game=g3&name=foto.jfif', Buffer.from('x'));
  assert.equal(r.file, 'g3-foto.jpg');
});

it('an image over the limit gets its answer', async l => {
  const r = await l.api('POST', '/api/img?game=g3&name=a.png', Buffer.alloc(21e6));
  assert.equal(r.status, 413);
  assert.match(r.error, /máximo son 20 MB/);
  assert.deepEqual(l.ls('img').filter(f => f.startsWith('g3')), []);
});

it('an address that cannot be read is an error, not the end of the server', async l => {
  // raw: fetch would tidy the address up
  const answer = await new Promise((ok, ko) => {
    let s = ''; const c = net.connect(l.port, '127.0.0.1', () => c.write('GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'));
    c.on('data', d => (s += d)).on('close', () => ok(s)).on('error', ko);
  });
  assert.match(answer, /^HTTP\/1\.1 400/);
  assert.equal((await l.games()).length, 3);
});

it('deleting a game moves its images to the backups', async l => {
  assert.equal((await l.api('DELETE', '/api/games/g1')).games.length, 2);
  assert.deepEqual(l.ls('img'), ['g2-a.png']);
  assert.deepEqual(l.ls('.backups/img').map(f => f.replace(/^\d+-\d+-/, '')).sort(), ['g1-a.png', 'g1-b.png']);
});

it('removing one image keeps it in the backups', async l => {
  await l.api('DELETE', '/api/img?game=g1&file=g1-a.png');
  assert.deepEqual(l.ls('img'), ['g1-b.png', 'g2-a.png']);
  assert.equal(l.ls('.backups/img').length, 1);
});

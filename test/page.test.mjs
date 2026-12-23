// The page in Firefox, muted, with archive.org replaced by a stand-in. LUDUS has no
// dependencies: Playwright is borrowed from nona (or $PLAYWRIGHT), and without it these
// tests are skipped.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lab } from './lab.mjs';

const path = process.env.PLAYWRIGHT || fileURLToPath(new URL('../../../2_finished/nona/node_modules/playwright/index.mjs', import.meta.url));
const skip = existsSync(path) ? false : 'no Playwright at ' + path;
let browser;
if (!skip) {
  const { firefox } = await import(pathToFileURL(path).href);
  browser = await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0' } });
}
after(() => browser?.close());

const it = (name, fn) => test(name, { skip }, async () => {
  const l = await lab(), context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  try {
    const p = await context.newPage();
    p.setDefaultTimeout(5000);
    // counts its own loads: a game that starts again would load twice
    l.loads = 0;
    await context.route(/archive\.org/, r => { if (r.request().url().includes('/embed/')) l.loads++; return r.fulfill({ contentType: 'text/html', body: '<p>juego</p><input>' }); });
    l.open = async (hash = '') => { await p.goto(l.url + '/' + hash); await p.waitForSelector('#add'); };
    l.game = id => p.locator(`#tl [data-g="${id}"]`);
    l.edit = async id => { await l.game(id).click(); await p.click('[data-edit]'); };
    await l.open();
    await fn(p, l);
  } finally { await context.close(); await l.close(); }
});

const discards = {
  Esc: p => p.locator('#f-note').press('Escape'),
  'another game': (p, l) => l.game('g3').click(),
  'random game': p => p.click('#rnd'),
};
for (const [how, act] of Object.entries(discards)) it(`unsaved changes: ${how} asks before leaving`, async (p, l) => {
  await l.edit('g1');
  await p.fill('#f-note', 'texto nuevo');
  await act(p, l);
  assert.equal(await p.inputValue('#f-note'), 'texto nuevo');
  assert.match(await p.textContent('.form-msg'), /cambios sin guardar/);
  // writing again takes the question back
  await p.locator('#f-note').pressSequentially('!');
  assert.equal(await p.textContent('.form-msg'), '');
  await act(p, l);
  assert.equal(await p.locator('#form').count(), 1);
  await act(p, l);
  assert.equal(await p.locator('#form').count(), 0);
});

it('Esc closes a form without changes at once, and only the form', async (p, l) => {
  await l.edit('g1');
  await p.locator('#f-note').press('Escape');
  assert.equal(await p.locator('#form').count(), 0);
  assert.equal(await p.locator('.card').count(), 1);
});

it('a new game being written survives an attempt to edit another', async (p, l) => {
  await p.click('#add'); await p.fill('#f-name', 'Nuevo');
  await l.game('g1').click(); await p.click('[data-edit]');
  assert.equal(await p.inputValue('#f-name'), 'Nuevo');
});

it('a filter does not take the form away', async (p, l) => {
  await l.edit('g1'); await p.fill('#f-note', 'texto nuevo');
  await p.click('.chip[data-p="Game Gear"]');
  assert.equal(await p.inputValue('#f-note'), 'texto nuevo');
  assert.match(await p.textContent('#result'), /1 de 3/);
});

it('a change from outside in another field is kept when saving', async (p, l) => {
  const [g] = await l.games();
  await l.edit('g1'); await p.fill('#f-dev', 'mío');
  await l.api('PUT', '/api/games/g1', { ...g, note: 'de fuera' });
  await p.click('[data-save]'); await p.waitForSelector('#form', { state: 'detached' });
  const [now] = await l.games();
  assert.deepEqual([now.dev, now.note], ['mío', 'de fuera']);
});

it('a change from outside in the same field asks which one stays', async (p, l) => {
  const [g] = await l.games();
  await l.edit('g1'); await p.fill('#f-note', 'mía');
  await l.api('PUT', '/api/games/g1', { ...g, note: 'de fuera' });
  await p.click('[data-save]');
  await p.waitForFunction(() => /de fuera/.test(document.querySelector('.form-msg').textContent));
  assert.equal((await l.games())[0].note, 'de fuera');
  await p.click('[data-save]'); await p.waitForSelector('#form', { state: 'detached' });
  assert.equal((await l.games())[0].note, 'mía');
});

it('"e" edits the focused game with its card closed', async (p, l) => {
  await l.game('g2').focus(); await p.keyboard.press('e');
  assert.equal(await p.inputValue('#game-g2 #f-name'), 'Dos');
});

it('searching, filtering and changing the view do not restart the game being played', async (p, l) => {
  await l.game('g1').click(); await p.click('[data-play]');
  const field = p.frameLocator('iframe').locator('input');
  await field.fill('partida a medias');
  await p.fill('#q', 'tres');
  await p.click('.chip[data-p="Game Gear"]');
  await p.click('#v-grid');
  assert.equal(await field.inputValue(), 'partida a medias');
  assert.equal(l.loads, 1);
  assert.equal(await p.locator('iframe').count(), 1);
  assert.equal(await p.locator('.tl').count(), 1);
  await p.click('#clear');
  assert.equal(l.loads, 1);
  await p.click('[data-g="g1"]'); // closing the card ends it
  assert.equal(await p.locator('iframe').count(), 0);
  await p.click('[data-g="g1"]');
  assert.equal(await p.locator('[data-play]').count(), 1);
});

it('a saved game is seen even when a filter would hide it', async (p, l) => {
  await l.open('#p=Game+Gear');
  await p.click('#add'); await p.fill('#f-name', 'Nuevo'); await p.fill('#f-platform', 'PC / DOS'); await p.click('[data-save]');
  await p.waitForSelector('#game-g4');
  assert.equal(await p.locator('#result').isVisible(), false);
});

it('a year that is not a number is not lost in silence', async (p, l) => {
  await l.edit('g1'); await p.fill('#f-year', 'hacia 1990'); await p.click('[data-save]');
  assert.match(await p.textContent('.form-msg'), /cuatro cifras/);
  assert.equal(await p.inputValue('#f-year'), 'hacia 1990');
});

it('images: .jfif goes in, and one too big says so', async (p, l) => {
  await l.edit('g3');
  await p.setInputFiles('#pick', { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.alloc(21e6) });
  await p.waitForFunction(() => /pesa 21 MB/.test(document.querySelector('.form-msg').textContent));
  await p.setInputFiles('#pick', { name: 'foto.jfif', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
  await p.waitForSelector('[data-rmimg="g3-foto.jpg"]');
});

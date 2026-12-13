// Automated check of Photo Guide in a real browser with a fake camera.
// Expected values below are written by hand or come from an independent tool
// (Python's zipfile, Node's sha256, the public CRC-32 check value). Never from the app's own code.
// Run: node tests/e2e.mjs      Test tooling only; it is not part of the app.
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const require = createRequire(process.env.PG_NODE_MODULES || '/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const sharp = require('sharp');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tests', 'out');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  [' + detail + ']' : ''));
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');

// ---- tiny static server (so the page has a normal web address, as it will on the phone)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let slowMs = 0;   // set above 0 to answer like a weak phone signal
const server = http.createServer(async (req, res) => {
  if (slowMs) await new Promise(r => setTimeout(r, slowMs));
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port + '/';

// ---- a synthetic "phone camera" photo (public test pattern, not a real photo)
const samplePath = path.join(OUT, 'sample-camera-photo.jpg');
await sharp({ create: { width: 1600, height: 1200, channels: 3, background: { r: 40, g: 120, b: 90 } } })
  .composite([{ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect x="200" y="150" width="1200" height="900" fill="none" stroke="#fff" stroke-width="12"/><text x="800" y="640" font-size="120" text-anchor="middle" fill="#fff" font-family="sans-serif">SYNTHETIC</text></svg>'), top: 0, left: 0 }])
  .jpeg({ quality: 90 }).toFile(samplePath);
const sampleHash = sha(fs.readFileSync(samplePath));

const browser = await chromium.launch({
  executablePath: process.env.PG_CHROME || '/usr/bin/google-chrome', headless: true,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
});
const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['camera'] });
const page = await context.newPage();
const problems = [];
page.on('pageerror', e => problems.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });

const text = sel => page.locator(sel).innerText();
const shot = name => page.screenshot({ path: path.join(OUT, name + '.png') });
async function waitShot(n, total) { await page.waitForFunction(t => document.getElementById('stepCount').textContent === t, 'Shot ' + n + ' of ' + total); }
async function liveReady() { await page.waitForFunction(() => { const v = document.getElementById('video'); return v.videoWidth > 0 && !document.getElementById('shutter').disabled; }); }
// From v0.5.0 Finish test warns first when needed shots have no photo (a warning, never a block).
// The older flows below finish with shots missing on purpose, so they answer the warning with OK.
async function finishAnyway(pg) {
  await revMore(pg); await pg.click('#finishTest');
  await pg.waitForSelector('#v-home:not([hidden]), #dlg:not([hidden])');
  if (await pg.locator('#dlg').isVisible()) await pg.click('#dlgOk');
  await pg.waitForSelector('#v-home:not([hidden])');
}
const reviewNames = () => page.locator('#photoList .fname').allInnerTexts();
// From v0.8.0 the Live view / Phone camera choice is in the More menu, not on the shooting screen itself.
// From v0.8.0 the start form is on its own New test screen, the camera choice on the home screen is in Setup,
// a photo's details, Name and note and Delete open by tapping its thumbnail, and Keep shooting, Finish test and
// Delete these photos are in the review screen's More menu.
async function openNew(pg) {
  if (await pg.locator('#v-new').isVisible()) return;
  await pg.click('#newBtn'); await pg.waitForSelector('#v-new:not([hidden])');
}
async function setStartMode(pg, value) {
  if (!await pg.locator('#v-home').isVisible()) { await pg.click('#newBack'); await pg.waitForSelector('#v-home:not([hidden])'); }
  await pg.click('#setupBtn'); await pg.waitForSelector('#v-setup:not([hidden])');
  await pg.locator('input[name="mode"][value="' + value + '"]').check({ force: true });
  await pg.click('#setupClose'); await pg.waitForSelector('#v-home:not([hidden])');
}
async function openPhoto(pg, n) {
  await pg.locator('#photoList li').nth(n).locator('button.thumb').click();
  await pg.waitForSelector('#photoSheet:not([hidden])');
}
async function revMore(pg) { await pg.click('#revMoreBtn'); await pg.waitForSelector('#revMore:not([hidden])'); }
async function setMode(pg, value) {
  await pg.click('#moreBtn'); await pg.waitForSelector('#more:not([hidden])');
  await pg.locator('input[name="smode"][value="' + value + '"]').check({ force: true });
  await pg.waitForSelector('#more', { state: 'hidden' });
}

try {
  await page.goto(BASE);
  await page.waitForSelector('#v-home:not([hidden])');

  // 1. one version number everywhere
  const swVersion = /const VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'))[1];
  check('version: page title shows 0.18.0', (await page.title()) === 'Photo Guide v0.18.0');
  check('version: page code and offline worker agree', (await page.evaluate(() => window.photoGuide.VERSION)) === '0.18.0' && swVersion === '0.18.0');
  check('version: shown on the home screen', (await text('#ver')) === 'Proof v0.18.0');

  // 2. naming rules (expected names written by hand)
  const names = await page.evaluate(() => { const g = window.photoGuide; return [
    g.cleanId('T 1042/A'), g.cleanId('  t-77  '), g.cleanId('###'),
    g.cleanStep('Before, right side'), g.cleanStep('After - top'), g.cleanStep('<img src=x>'), g.cleanStep('???'),
    g.baseName('T-1042', 3, 'Before, back', 1), g.baseName('T-1042', 3, 'Before, back', 2), g.baseName('LAB7', 12, 'After, top', 1)
  ]; });
  check('names: test ID and shot names clean up as expected', same(names, [
    'T-1042A', 't-77', '',
    'Before-right-side', 'After-top', 'img-srcx', 'shot',
    'T-1042_03_Before-back', 'T-1042_03_Before-back_2', 'LAB7_12_After-top'
  ]), JSON.stringify(names));

  // 3. CRC-32 against the public check value for "123456789"
  const crc = await page.evaluate(() => window.photoGuide.crc32(new TextEncoder().encode('123456789')));
  check('zip maths: CRC-32 of "123456789" is CBF43926', crc === 0xCBF43926, crc.toString(16));

  await shot('01-home-empty');

  // v0.8.0 (R2): the home screen is a list; the start form is on its own screen behind New test
  check('home: no start form on the home screen, one New test button', await page.locator('#startForm').isHidden() && await page.locator('#newBtn').isVisible() &&
    (await text('#newBtn')) === 'New test' && await page.locator('#noTests').isVisible());
  await page.click('#setupBtn'); await page.waitForSelector('#v-setup:not([hidden])');
  check('setup: one screen holds the camera choice, the guides and the defect names', await page.locator('input[name="mode"][value="live"]').isChecked() &&
    (await text('#modeNote')) === 'Live view: the shot name stays on screen while you frame the photo.' && await page.locator('#gNew').isVisible() && await page.locator('#dNames').isVisible());
  check('setup: lists each saved guide with its stages and shots', same(await page.locator('#guideList .gname').allInnerTexts(), ['Pallet load, before and after (starter)']) &&
    (await page.locator('#guideList .gmeta').count()) === 1, await page.locator('#guideList .gmeta').allInnerTexts());
  await shot('24-setup-screen');
  await page.click('#setupClose'); await page.waitForSelector('#v-home:not([hidden])');
  await page.click('#newBtn'); await page.waitForSelector('#v-new:not([hidden])');
  check('new test: the start form opens on its own screen and names the camera', await page.locator('#startForm').isVisible() && await page.locator('#v-home').isHidden() &&
    (await text('#newMode')) === 'Camera: Live view. Change it in Setup on the home screen, or in More while shooting.');
  await page.click('#newBack'); await page.waitForSelector('#v-home:not([hidden])');

  // 4. the test ID is cleaned in the open, not silently
  await openNew(page); await page.fill('#testId', 'T 1042');
  check('test ID: the cleaned ID is shown before starting', (await text('#idNote')).includes('Your entry is saved as T-1042'));
  await shot('02-home-filled');

  // 5. live view: guided sequence, automatic names, automatic advance
  check('live view is offered on a normal web address', await page.locator('input[name="mode"][value="live"]').isEnabled());
  await setStartMode(page, 'live'); await openNew(page);
  await page.click('#startBtn');
  await waitShot(1, 13); await liveReady();
  check('guide: first shot name on the tag', (await text('#stepName')) === 'Before, front');
  check('guide: file name shown before the photo is taken', (await text('#fileName')) === 'T-1042_01_Before-front.jpg');
  await shot('03-shoot-live');
  await page.click('#shutter'); await waitShot(2, 13);
  check('guide: moves to the next shot by itself', (await text('#stepName')) === 'Before, right side');
  await page.click('#shutter'); await waitShot(3, 13);
  await page.click('#shutter'); await waitShot(4, 13);

  // 6. going back and shooting again keeps both photos
  await page.click('#prevBtn'); await page.click('#prevBtn'); await page.click('#prevBtn'); await waitShot(1, 13);
  check('extra shot: the tag warns that one photo is already saved', (await text('#takenText')).startsWith('1 photo saved for this shot'));
  check('extra shot: the next file name gets _2', (await text('#fileName')) === 'T-1042_01_Before-front_2.jpg');
  await liveReady();
  await page.click('#shutter'); await waitShot(2, 13);

  // 7. phone-camera mode on shot 4: the photo file must come through untouched
  await page.click('#skipBtn'); await page.click('#skipBtn'); await waitShot(4, 13);
  // v0.8.0: the camera choice is off the shooting screen, in More
  check('shooting: the camera choice is not on the shooting screen itself', await page.locator('input[name="smode"][value="app"]').isHidden() && await page.locator('#moreBtn').isVisible());
  await page.click('#moreBtn'); await page.waitForSelector('#more:not([hidden])');
  check('More: offers the camera choice, with Live view marked', await page.locator('input[name="smode"][value="live"]').isChecked() && (await text('#smodeNote')) === 'Live view: the shot name stays on screen while you frame the photo.');
  await shot('22-more-menu');
  await page.locator('input[name="smode"][value="app"]').check({ force: true });
  await page.waitForSelector('#more', { state: 'hidden' });
  await page.waitForSelector('#shutterApp:not([hidden])');
  check('More: picking Phone camera closes the menu and switches', await page.locator('#more').isHidden() && await page.locator('#shutter').isHidden() && (await text('#stepCount')) === 'Shot 4 of 13');
  await shot('04-shoot-phone-camera');
  await page.setInputFiles('#fileCam', samplePath);
  await waitShot(5, 13);

  // 8. a reload in the middle of a test loses nothing
  await page.reload();
  await page.waitForSelector('#v-shoot:not([hidden])');
  await waitShot(5, 13);
  check('reload: the test reopens at the same shot', (await text('#slateId')) === 'T-1042' && (await text('#stepName')) === 'Before, top');

  await page.click('#reviewBtn');
  await page.waitForSelector('#v-review:not([hidden])');
  await page.waitForFunction(() => document.querySelectorAll('#photoList li').length === 5);
  const listed = await reviewNames();
  const liveExt = listed[0].split('.').pop();
  check('live view photos are jpg or png', ['jpg', 'png'].includes(liveExt), liveExt);
  const expectedFiles = [
    'T-1042_01_Before-front.' + liveExt, 'T-1042_01_Before-front_2.' + liveExt,
    'T-1042_02_Before-right-side.' + liveExt, 'T-1042_03_Before-back.' + liveExt,
    'T-1042_04_Before-left-side.jpg'
  ];
  check('review: five photos, named and ordered as expected', same(listed, expectedFiles), JSON.stringify(listed));
  const missing = await text('#revMissing');
  check('review: lists the shots that have no photo yet', missing.startsWith('9 shots have no photo yet: 5 Before, top;'), missing.slice(0, 60));

  const stored = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const r = db.transaction('photos').objectStore('photos').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const out = [];
    for (const p of all) {
      const d = await crypto.subtle.digest('SHA-256', await p.blob.arrayBuffer());
      out.push({ file: p.fileName, mode: p.mode, w: p.width, h: p.height, bytes: p.bytes, type: p.blob.type, hash: [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('') });
    }
    return out;
  });
  const appPhoto = stored.find(p => p.file === 'T-1042_04_Before-left-side.jpg');
  check('phone camera: the stored photo is byte-for-byte the original file', appPhoto && appPhoto.hash === sampleHash && appPhoto.mode === 'camera-app');
  check('phone camera: size read correctly (1600 x 1200)', appPhoto && appPhoto.w === 1600 && appPhoto.h === 1200);
  const liveInfo = stored.filter(p => p.mode !== 'camera-app').map(p => p.mode + ' ' + p.w + 'x' + p.h + ' ' + p.type);
  console.log('INFO  fake-camera live photos: ' + [...new Set(liveInfo)].join(' | '));
  await shot('05-review');

  // 9. zip: checked with Python's zipfile and unzip (independent tools)
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#saveZip')]);
  const zipPath = path.join(OUT, dl.suggestedFilename());
  await dl.saveAs(zipPath);
  check('zip: file is named after the test ID', dl.suggestedFilename() === 'T-1042.zip');
  const py = execFileSync('python3', ['-I', path.join(ROOT, 'tests', 'verify_zip.py'), zipPath], { encoding: 'utf8' });
  const z = JSON.parse(py);
  check('zip: opens cleanly, every checksum good (Python zipfile)', z.bad === null);
  check('zip: holds the five photos and the log, grouped in a T-1042 folder', same(z.names, expectedFiles.map(n => 'T-1042/' + n).concat('T-1042/T-1042_photo-log.csv')), JSON.stringify(z.names));
  check('zip: the phone-camera photo inside is byte-for-byte the original', z.hashes['T-1042/T-1042_04_Before-left-side.jpg'] === sampleHash);
  check('zip: live photos inside match what the app stored', stored.every(p => z.hashes['T-1042/' + p.file] === p.hash));
  let unzipOk = false; try { execFileSync('unzip', ['-tq', zipPath]); unzipOk = true; } catch (e) { unzipOk = false; }
  check('zip: passes the standard unzip integrity test', unzipOk);
  const csv = z.csv.replace(/^﻿/, '').trim().split('\r\n');
  check('photo log: header row as designed', csv[0] === '"test_id","sample_id","guide","stage_code","stage_name","shot_no","shot_name","extra_no","file_name","taken_local_time","camera","width_px","height_px","bytes","note","tool"');
  check('photo log: one row per photo, with the maker line', csv.length === 6 && csv.slice(1).every(r => r.endsWith('"Photo Guide v0.18.0, created by Brent"')));
  check('photo log: phone-camera row is right', csv[5].startsWith('"T-1042","","Pallet load, before and after (starter)","","","4","Before, left side","1","T-1042_04_Before-left-side.jpg",') && csv[5].includes('"phone camera","1600","1200","' + fs.statSync(samplePath).size + '","","Photo Guide v0.18.0, created by Brent"'), csv[5]);

  // 10. save to a folder. The picker itself cannot be driven by a script, so it is pointed at a
  //     private browser folder; everything after the picker is the real code.
  await page.evaluate(() => { window.showDirectoryPicker = async () => navigator.storage.getDirectory(); });
  const folderList = () => page.evaluate(async () => {
    const root = await navigator.storage.getDirectory(); const out = {};
    try { const d = await root.getDirectoryHandle('T-1042'); for await (const [n, h] of d.entries()) out[n] = (await h.getFile()).size; } catch (e) { return null; }
    return out;
  });
  await page.click('#saveFolder');
  await page.waitForFunction(() => document.getElementById('revStatus').textContent.startsWith('Saved 5 photos and a photo log'));
  const f1 = await folderList();
  check('folder: makes a T-1042 folder holding the five photos and the log', f1 && same(Object.keys(f1).sort(), expectedFiles.concat('T-1042_photo-log.csv').sort()), JSON.stringify(f1 && Object.keys(f1)));
  check('folder: file sizes match the stored photos', f1 && stored.every(p => f1[p.file] === p.bytes));
  await page.click('#saveFolder');
  await page.waitForSelector('#dlg:not([hidden])');
  check('folder: asks before replacing files that are already there', (await text('#dlgMsg')) === '6 files with the same name are already in the T-1042 folder. Replace them?');
  await shot('06-replace-question');
  await page.click('#dlgCancel');
  await page.waitForFunction(() => document.getElementById('revStatus').textContent === 'Nothing was saved to the folder.');
  check('folder: Cancel leaves the folder alone', true);

  // 11. delete one photo, with a question first
  await openPhoto(page, 1); await page.click('#psDelete');
  await page.waitForSelector('#dlg:not([hidden])');
  check('delete: names the exact file', (await text('#dlgMsg')) === 'Delete T-1042_01_Before-front_2.' + liveExt + ' from this app?');
  await page.click('#dlgOk');
  await page.waitForFunction(() => document.querySelectorAll('#photoList li').length === 4);
  check('delete: only that photo is gone', same(await reviewNames(), expectedFiles.filter((_, i) => i !== 1)));

  // 12. finish, then the test is listed on the home screen
  await finishAnyway(page);
  await page.waitForSelector('#v-home:not([hidden])');
  await page.waitForFunction(() => document.querySelectorAll('#testList li').length === 1);
  check('home: finished test is listed with its photo count', (await text('#testList .tid')) === 'T-1042' && (await text('#testList .tmeta')).startsWith('4 photos, '));
  await page.click('#testList .btn'); await page.waitForSelector('#v-review:not([hidden])');
  await revMore(page);
  check('review More: a finished test offers Delete only (no Keep shooting or Finish)', await page.locator('#keepShooting').isHidden() && await page.locator('#finishTest').isHidden() &&
    await page.locator('#deleteTest').isVisible() && await page.locator('#revMissBox').isHidden());
  await page.click('#revMoreClose'); await page.click('#revBack'); await page.waitForSelector('#v-home:not([hidden])');
  await openNew(page); await page.fill('#testId', 't-1042'); await openNew(page); await page.fill('#testId', 'T-1042');
  check('home: warns that the ID already has photos', (await text('#idNote')).includes('4 photos are already saved under this ID'));
  await openNew(page); await page.fill('#testId', '');
  await shot('07-home-with-test');

  // 13. custom guide; typed text can never run as code
  await openNew(page); await page.click('#editGuides');
  await page.waitForSelector('#v-setup:not([hidden])');
  await page.click('#gNew'); await page.waitForSelector('#v-guides:not([hidden])');
  check('editor: a new guide opens empty, titled New guide, with no Delete', (await text('#gHead')) === 'New guide' && (await page.inputValue('#gName')) === '' && await page.locator('#gDelete').isHidden());
  await page.fill('#gName', '<b>Drop test</b>');
  await page.fill('#gSteps', 'Label\n\n  <img src=x onerror="window.__xss=1">  \nFace 3 after drop');
  check('guides: counts shots and previews the first file name', (await text('#gCount')) === '3 shots. The first file would be named TESTID_01_Label.jpg.');
  await shot('08-guide-editor');
  await page.click('#gSave');
  await page.waitForFunction(() => document.getElementById('gStatus').textContent.startsWith('Guide saved'));
  check('editor: the preview shows typed text as plain text, never as HTML', (await page.locator('#gPreview img').count()) === 0 &&
    same(await page.locator('#gPreview .pshots li').allInnerTexts(), ['01\nLabel', '02\n<img src=x onerror="window.__xss=1">', '03\nFace 3 after drop']), await page.locator('#gPreview .pshots li').allInnerTexts());
  await page.click('#gBack'); await page.waitForSelector('#v-setup:not([hidden])');
  check('setup: the saved guide is listed', (await page.locator('#guideList .gname').allInnerTexts()).includes('<b>Drop test</b>'));
  await page.click('#setupClose');
  await page.waitForSelector('#v-new:not([hidden])');
  await setStartMode(page, 'app'); await openNew(page);
  await openNew(page); await page.selectOption('#guideSel', { label: '<b>Drop test</b> (3 shots)' });
  await openNew(page); await page.fill('#testId', 'D-7');
  await page.click('#startBtn');
  await waitShot(1, 3);
  await page.click('#skipBtn'); await waitShot(2, 3);
  check('guides: odd text is shown as plain text', (await text('#stepName')) === '<img src=x onerror="window.__xss=1">');
  check('guides: odd text gives a safe file name', (await text('#fileName')) === 'D-7_02_img-srcx-onerrorwindow-xss1.jpg', await text('#fileName'));
  check('guides: typed text did not run as code', (await page.evaluate(() => window.__xss)) === undefined && (await page.locator('#guideSel b, #stepName img').count()) === 0);
  await page.setInputFiles('#fileCam', samplePath); await waitShot(3, 3);
  await page.setInputFiles('#fileCam', samplePath);
  await page.waitForSelector('#v-review:not([hidden])');
  check('guides: after the last shot the review opens for the right test', (await text('#revTitle')) === 'D-7' && same(await reviewNames(), ['D-7_02_img-srcx-onerrorwindow-xss1.jpg', 'D-7_03_Face-3-after-drop.jpg']));
  await finishAnyway(page);
  await page.waitForSelector('#v-home:not([hidden])');

  // 13b. photos with no guide: take it, then name it and add a note
  await openNew(page); await page.selectOption('#guideSel', { label: 'No guide: name each photo' });
  await openNew(page); await page.fill('#testId', 'N-9');
  await page.click('#startBtn');
  await page.waitForFunction(() => document.getElementById('stepCount').textContent === 'Photo 1, no guide');
  check('named photos: the tag shows how the file will be named', (await text('#fileName')) === 'N-9_X01_your-name.jpg');
  await shot('09-named-shoot');
  await page.setInputFiles('#fileCam', samplePath);
  await page.waitForSelector('#namer:not([hidden])');
  check('named photos: asks for a name right after the photo', (await text('#namerTitle')) === 'Photo saved. Give it a name.' && (await text('#namerFile')) === 'File: N-9_X01_Photo.jpg');
  await page.fill('#namerName', 'Corner crush, left');
  await page.fill('#namerNote', 'Board split 40 mm, "outer" flap');
  check('named photos: the file name follows the typed name', (await text('#namerFile')) === 'File: N-9_X01_Corner-crush-left.jpg');
  await shot('10-name-sheet');
  await page.click('#namerSave');
  await page.waitForSelector('#namer', { state: 'hidden' });
  await page.waitForFunction(() => document.getElementById('stepCount').textContent === 'Photo 2, no guide');
  await page.setInputFiles('#fileCam', samplePath);                 // second photo: no name typed
  await page.waitForSelector('#namer:not([hidden])');
  await page.click('#namerSave');
  await page.waitForSelector('#namer', { state: 'hidden' });
  await page.waitForFunction(() => document.getElementById('stepCount').textContent === 'Photo 3, no guide');
  await page.setInputFiles('#fileCam', samplePath);                 // third photo: deleted from the sheet
  await page.waitForSelector('#namer:not([hidden])');
  await page.click('#namerDelete');
  await page.waitForSelector('#dlg:not([hidden])');
  check('named photos: delete asks first and names the file', (await text('#dlgMsg')) === 'Delete N-9_X03_Photo.jpg from this app?');
  await page.click('#dlgOk');
  await page.waitForSelector('#namer', { state: 'hidden' });
  await page.click('#skipBtn');
  await page.waitForSelector('#v-review:not([hidden])');
  await page.waitForFunction(() => document.querySelectorAll('#photoList li').length === 2);
  check('named photos: review lists both, the unnamed one as Photo', same(await reviewNames(), ['N-9_X01_Corner-crush-left.jpg', 'N-9_X02_Photo.jpg']));
  check('named photos: the note shows in the review', (await page.locator('#photoList li').first().innerText()).includes('Note: Board split 40 mm, "outer" flap'));
  await shot('11-named-review');
  await openPhoto(page, 1); await page.click('#psName');
  await page.waitForSelector('#namer:not([hidden])');
  await page.fill('#namerName', 'Label scuff');
  await page.click('#namerSave');
  await page.waitForSelector('#namer', { state: 'hidden' });
  await page.waitForFunction(() => document.querySelectorAll('#photoList li').length === 2);
  check('named photos: a photo can be renamed later from the review', same(await reviewNames(), ['N-9_X01_Corner-crush-left.jpg', 'N-9_X02_Label-scuff.jpg']));
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('#saveZip')]);
  const zip2 = path.join(OUT, dl2.suggestedFilename());
  await dl2.saveAs(zip2);
  const z2 = JSON.parse(execFileSync('python3', ['-I', path.join(ROOT, 'tests', 'verify_zip.py'), zip2], { encoding: 'utf8' }));
  check('named photos: zip holds the named files and the log', z2.bad === null && same(z2.names, ['N-9/N-9_X01_Corner-crush-left.jpg', 'N-9/N-9_X02_Label-scuff.jpg', 'N-9/N-9_photo-log.csv']), JSON.stringify(z2.names));
  check('named photos: naming and renaming never touch the photo itself', z2.hashes['N-9/N-9_X01_Corner-crush-left.jpg'] === sampleHash && z2.hashes['N-9/N-9_X02_Label-scuff.jpg'] === sampleHash);
  const csv2 = z2.csv.replace(/^﻿/, '').trim().split('\r\n');
  check('named photos: the log carries the X number, the name and the note', csv2.length === 3 &&
    csv2[1].startsWith('"N-9","","Named photos (no guide)","","","X01","Corner crush, left","1","N-9_X01_Corner-crush-left.jpg",') &&
    csv2[1].endsWith(',"Board split 40 mm, ""outer"" flap","Photo Guide v0.18.0, created by Brent"') &&
    csv2[2].startsWith('"N-9","","Named photos (no guide)","","","X02","Label scuff","1","N-9_X02_Label-scuff.jpg",') && csv2[2].endsWith(',"","Photo Guide v0.18.0, created by Brent"'), csv2[1]);
  await finishAnyway(page);
  await page.waitForSelector('#v-home:not([hidden])');

  // ======== v0.3.0: samples and stages. Fresh browser storage, so the checks above are not disturbed.
  const ctx2 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['camera'] });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', e => problems.push('pageerror (2): ' + e.message));
  p2.on('console', m => { if (m.type() === 'error') problems.push('console (2): ' + m.text()); });
  const t2 = sel => p2.locator(sel).innerText();
  const names2 = () => p2.locator('#photoList .fname').allInnerTexts();
  const waitFile = name => p2.waitForFunction(n => document.getElementById('fileName').textContent === n, name);
  const zipOf = async () => {
    const [d] = await Promise.all([p2.waitForEvent('download'), p2.click('#saveZip')]);
    const zp = path.join(OUT, 'v3-' + d.suggestedFilename()); await d.saveAs(zp);
    return JSON.parse(execFileSync('python3', ['-I', path.join(ROOT, 'tests', 'verify_zip.py'), zp], { encoding: 'utf8' }));
  };
  await p2.goto(BASE);
  await p2.waitForSelector('#v-home:not([hidden])');

  // 15. stage codes and names (expected values worked out by hand from the rules in D19, D20, D22)
  const codes = await p2.evaluate(() => ['Before', 'After drops', 'After vibration', 'Drop 12', 'Conditioning', 'Pré-test', '!!!', 'After drop 1 to 3 at 23 C', 'x'].map(window.photoGuide.autoCode));
  check('stage codes: made from the name when a # line has none', same(codes, ['BEF', 'AD', 'AV', 'D12', 'CON', 'PT', 'STG', 'AD1T3', 'X']), JSON.stringify(codes));
  const parsed = await p2.evaluate(() => {
    const P = (t, f) => window.photoGuide.parseGuide(t.split('\n'), f === undefined ? 2 : f);
    const brief = pg => ({ staged: pg.staged, shots: pg.shots, optional: pg.optional, errors: pg.errors,
      stages: pg.stages.map(st => [st.code, st.name, st.auto, st.shots.map(x => (x.optional ? '*' : '') + x.name).join('|')]) });
    return {
      plan: brief(P('# PRE Before\nFront\nBack\nTop\n# DRP After drops\nFront\nBack\nTop\n* Bottom')),
      noCodes: brief(P('# Before\nFront\n# After drops\nFront\n# After drops\nTop')),
      clash: brief(P('# After drops\nA\n# AD Assembly\nB')),
      codeOnly: brief(P('#PRE\nFront\n# UV exposure\nFront')),
      above: P('Front\n# PRE Before\nBack').errors,
      empty: P('# PRE Before\n# DRP After drops\nFront').errors,
      twice: P('# AD One\nA\n# AD Two\nB').errors,
      big: P(Array.from({ length: 100 }, (_, i) => 'Shot ' + i).join('\n')).errors,
      old: brief(P('# Label\nFront\n* Top', null))
    };
  });
  check('guide lines: the plan example reads as 2 stages, 7 shots, 1 optional', same(parsed.plan, { staged: true, shots: 7, optional: 1, errors: [],
    stages: [['PRE', 'Before', false, 'Front|Back|Top'], ['DRP', 'After drops', false, 'Front|Back|Top|*Bottom']] }), JSON.stringify(parsed.plan));
  check('guide lines: stages with no code get BEF, AD, then AD2 for a repeat', same(parsed.noCodes.stages.map(s => s[0] + ' ' + s[2]), ['BEF true', 'AD true', 'AD2 true']), JSON.stringify(parsed.noCodes.stages));
  check('guide lines: a typed code wins over a made one (AD typed, After drops gets AD2)', same(parsed.clash.stages.map(s => s[0] + ' ' + s[1]), ['AD2 After drops', 'AD Assembly']));
  check('guide lines: a code on its own is also the name; a short capital word is read as a code', same(parsed.codeOnly.stages.map(s => s[0] + '|' + s[1]), ['PRE|PRE', 'UV|exposure']));
  check('guide lines: shots above the first stage are refused', same(parsed.above, ['1 shot is above the first # stage line. Move it under a stage.']), JSON.stringify(parsed.above));
  check('guide lines: a stage with no shots is refused', same(parsed.empty, ['Stage PRE Before has no shots. Add at least one under it.']), JSON.stringify(parsed.empty));
  check('guide lines: two stages with one code are refused', same(parsed.twice, ['Two stages use the code AD. Each stage needs its own code.']));
  check('guide lines: still at most 99 shots without stages', same(parsed.big, ['A guide can hold up to 99 shots. This one has 100.']));
  check('guide lines: a guide saved before v0.3.0 reads every line as a shot, as it did', same(parsed.old, { staged: false, shots: 3, optional: 0, errors: [], stages: [['', '', false, '# Label|Front|* Top']] }), JSON.stringify(parsed.old));
  const nm = await p2.evaluate(() => { const g = window.photoGuide; return [
    g.shotBase('TEST-01042', 2, 'DRP', 3, 'Front', 1), g.shotBase('TEST-01042', null, 'DRP', 3, 'Front', 1),
    g.shotBase('TEST-01042', 12, '', 1, 'Top', 2), g.shotBase('TEST-01042', 100, 'PRE', 10, 'Label, close-up', 1),
    g.shotBase('T-1042', null, '', 3, 'Front', 1), g.sampleId('TEST-01042', 7), g.sampleId('TEST-01042', null)
  ]; });
  check('names: sample suffix is 3 digits, stage code after it, one sample and no stage as today', same(nm, [
    'TEST-01042-002_DRP_03_Front', 'TEST-01042_DRP_03_Front', 'TEST-01042-012_01_Top_2', 'TEST-01042-100_PRE_10_Label-close-up',
    'T-1042_03_Front', 'TEST-01042-007', 'TEST-01042']), JSON.stringify(nm));

  // 16. guide editor with stages and an optional shot
  await openNew(p2); await p2.click('#editGuides'); await p2.waitForSelector('#v-setup:not([hidden])');
  await p2.click('#gNew'); await p2.waitForSelector('#v-guides:not([hidden])');
  await p2.fill('#gName', 'Stage demo');
  await p2.fill('#gSteps', 'Front\n# PRE Before\nBack');
  check('editor: explains a shot above the first stage', (await t2('#gCount')).endsWith('1 shot is above the first # stage line. Move it under a stage.'), await t2('#gCount'));
  check('editor: the preview marks the shot above the first stage', (await p2.locator('#gPreview .pstage.bad .pname').first().innerText()) === 'Not in a stage' &&
    same(await p2.locator('#gPreview .pstage.bad .pshots li').allInnerTexts(), ['Front']));
  await p2.click('#gSave');
  check('editor: will not save a guide with a problem', (await t2('#gStatus')).startsWith('Not saved. 1 shot is above'));
  await p2.fill('#gSteps', '# PRE Before\nFront\nBack\n# After drops\nFront\n* Bottom');
  check('editor: shows stages, codes and the first file name before saving', (await t2('#gCount')) === '2 stages, 4 shots (1 optional). Stage codes: PRE Before; AD After drops (code made from the name). The first file would be named TESTID_PRE_01_Front.jpg.', await t2('#gCount'));
  check('editor: the live preview shows each stage, its code, numbered shots and the optional mark',
    same(await p2.locator('#gPreview .pcode').allInnerTexts(), ['PRE', 'AD']) && same(await p2.locator('#gPreview .pname').allInnerTexts(), ['Before', 'After drops']) &&
    same(await p2.locator('#gPreview .pstage').nth(1).locator('.pshots li').allInnerTexts(), ['01\nFront', '02\nBottom\noptional']) &&
    same(await p2.locator('#gPreview .pfile').allInnerTexts(), ['TESTID_PRE_01_Front.jpg', 'TESTID_AD_01_Front.jpg']) &&
    (await p2.locator('#gPreview .pauto').count()) === 1 && (await p2.locator('#gPreview .pstage.bad').count()) === 0, await p2.locator('#gPreview').innerText());
  await p2.screenshot({ path: path.join(OUT, '12-guide-stages.png') });
  // Leaving with unsaved changes asks first; Cancel stays on the editor.
  await p2.click('#gBack'); await p2.waitForSelector('#dlg:not([hidden])');
  check('editor: leaving with unsaved changes asks first', (await t2('#dlgMsg')) === 'Leave without saving? Your changes to this guide will be lost.');
  await p2.click('#dlgCancel'); await p2.waitForSelector('#dlg', { state: 'hidden' });
  check('editor: Cancel keeps the typed guide', await p2.locator('#v-guides').isVisible() && (await p2.inputValue('#gName')) === 'Stage demo');
  await p2.click('#gSave');
  await p2.waitForFunction(() => document.getElementById('gStatus').textContent.startsWith('Guide saved'));
  check('editor: after saving, the title says Edit guide and Delete is offered', (await t2('#gHead')) === 'Edit guide' && await p2.locator('#gDelete').isVisible());
  await p2.click('#gBack'); await p2.waitForSelector('#v-setup:not([hidden])');
  check('editor: leaving after saving asks nothing', await p2.locator('#dlg').isHidden());
  check('setup: the staged guide shows its stage codes', (await p2.locator('#guideList .gitem', { hasText: 'Stage demo' }).locator('.gmeta').innerText()) === '2 stages, 4 shots: PRE, AD');
  await p2.click('#setupClose'); await p2.waitForSelector('#v-new:not([hidden])');

  // 17. two samples, two stages, phone camera
  await setStartMode(p2, 'app');
  await openNew(p2); await p2.selectOption('#guideSel', { label: 'Stage demo (2 stages, 4 shots)' });
  check('home: shows the stage codes of the chosen guide', (await t2('#guideNote')) === 'Stage codes used in the file names: PRE Before; AD After drops (code made from the name).');
  await openNew(p2); await p2.fill('#testId', 'TEST-01042');
  await p2.fill('#samples', '0');
  check('samples: 0 is refused', (await t2('#idNote')) === 'Samples must be a whole number from 1 to 999.');
  await p2.click('#startBtn');
  check('samples: the test does not start with a wrong count', await p2.locator('#v-new').isVisible());
  await p2.fill('#samples', '2');
  check('home: first file name and sample folders shown before starting', (await t2('#idNote')) === 'Files are named TEST-01042-001_PRE_01_Front.jpg and grouped under TEST-01042, with a folder for each sample (TEST-01042-001 to TEST-01042-002).', await t2('#idNote'));
  await p2.click('#startBtn');
  await waitFile('TEST-01042-001_PRE_01_Front.jpg');
  check('shooting: tag shows sample ID, sample and stage', (await t2('#slateId')) === 'TEST-01042-001' && (await t2('#stageLine')) === 'Sample 1 of 2 · PRE Before' && (await t2('#stepCount')) === 'Shot 1 of 2');
  check('shooting: the bar shows the 2 shots of this sample and stage', (await p2.locator('#bar i').count()) === 2);
  await p2.screenshot({ path: path.join(OUT, '13-shoot-sample-stage.png') });
  await p2.setInputFiles('#fileCam', samplePath); await waitFile('TEST-01042-001_PRE_02_Back.jpg');
  await p2.setInputFiles('#fileCam', samplePath); await waitFile('TEST-01042-002_PRE_01_Front.jpg');
  check('shooting: after sample 1 the same stage moves on to sample 2', (await t2('#slateId')) === 'TEST-01042-002' && (await t2('#stageLine')) === 'Sample 2 of 2 · PRE Before');
  await p2.setInputFiles('#fileCam', samplePath); await waitFile('TEST-01042-002_PRE_02_Back.jpg');
  await p2.click('#skipBtn'); await waitFile('TEST-01042-001_AD_01_Front.jpg');
  check('shooting: then the next stage starts again at sample 1', (await t2('#stageLine')) === 'Sample 1 of 2 · AD After drops');
  await p2.setInputFiles('#fileCam', samplePath); await waitFile('TEST-01042-001_AD_02_Bottom.jpg');
  check('shooting: an optional shot says so', (await t2('#stepCount')) === 'Shot 2 of 2, optional' && (await t2('#stepName')) === 'Bottom');
  await p2.reload(); await p2.waitForSelector('#v-shoot:not([hidden])'); await waitFile('TEST-01042-001_AD_02_Bottom.jpg');
  check('reload: reopens at the same sample, stage and shot', (await t2('#stageLine')) === 'Sample 1 of 2 · AD After drops' && (await t2('#stepCount')) === 'Shot 2 of 2, optional');
  await p2.click('#skipBtn'); await waitFile('TEST-01042-002_AD_01_Front.jpg');
  await p2.setInputFiles('#fileCam', samplePath); await waitFile('TEST-01042-002_AD_02_Bottom.jpg');
  check('shooting: the last shot offers Review instead of Skip', (await t2('#skipBtn')) === 'Review');
  await p2.setInputFiles('#fileCam', samplePath);
  await p2.waitForSelector('#v-review:not([hidden])');
  await p2.waitForFunction(() => document.querySelectorAll('#photoList li').length === 6);
  const v3files = ['TEST-01042-001_PRE_01_Front.jpg', 'TEST-01042-001_PRE_02_Back.jpg', 'TEST-01042-001_AD_01_Front.jpg',
    'TEST-01042-002_PRE_01_Front.jpg', 'TEST-01042-002_AD_01_Front.jpg', 'TEST-01042-002_AD_02_Bottom.jpg'];
  check('review: six photos, named and listed sample by sample', same(await names2(), v3files), JSON.stringify(await names2()));
  check('review: missing list skips optional shots and names sample and stage', (await t2('#revMissing')) === '1 shot has no photo yet: Sample 2, PRE 2 Back.', await t2('#revMissing'));
  check('review: each photo says its sample and stage', (await p2.locator('#photoList li').nth(5).innerText()).includes('Sample 2, AD After drops, 2. Bottom (optional)'));
  check('review: says there is a folder per sample', (await t2('#folderNote')) === 'Save to a folder makes a folder named TEST-01042 inside the one you pick, with a folder for each sample in it.');
  await p2.screenshot({ path: path.join(OUT, '14-review-samples.png') });

  const z3 = await zipOf();
  check('zip: one subfolder per sample, log at the top (Python zipfile)', z3.bad === null && same(z3.names,
    v3files.map(n => 'TEST-01042/' + n.slice(0, 14) + '/' + n).concat('TEST-01042/TEST-01042_photo-log.csv')), JSON.stringify(z3.names));
  check('zip: every photo inside is byte-for-byte the original', v3files.every(n => z3.hashes['TEST-01042/' + n.slice(0, 14) + '/' + n] === sampleHash));
  const csv3 = z3.csv.replace(/^﻿/, '').trim().split('\r\n');
  check('photo log: sample and stage columns filled in', csv3.length === 7 &&
    csv3[1].startsWith('"TEST-01042","TEST-01042-001","Stage demo","PRE","Before","1","Front","1","TEST-01042-001_PRE_01_Front.jpg",') &&
    csv3[6].startsWith('"TEST-01042","TEST-01042-002","Stage demo","AD","After drops","2","Bottom","1","TEST-01042-002_AD_02_Bottom.jpg",'), csv3[6]);

  await p2.evaluate(() => { window.showDirectoryPicker = async () => navigator.storage.getDirectory(); });
  await p2.click('#saveFolder');
  await p2.waitForFunction(() => document.getElementById('revStatus').textContent.startsWith('Saved 6 photos and a photo log'));
  const tree = await p2.evaluate(async () => {
    const walk = async d => { const o = {}; for await (const [n, h] of d.entries()) o[n] = h.kind === 'directory' ? await walk(h) : (await h.getFile()).size; return o; };
    return walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('TEST-01042'));
  });
  const sz = fs.statSync(samplePath).size;
  check('folder: TEST-01042 holds a folder per sample and the log', same(Object.keys(tree).sort(), ['TEST-01042-001', 'TEST-01042-002', 'TEST-01042_photo-log.csv']) &&
    same(Object.keys(tree['TEST-01042-001']).sort(), v3files.slice(0, 3).sort()) && same(Object.keys(tree['TEST-01042-002']).sort(), v3files.slice(3).sort()) &&
    v3files.every(n => tree[n.slice(0, 14)][n] === sz), JSON.stringify(tree));
  await p2.click('#saveFolder');
  await p2.waitForSelector('#dlg:not([hidden])');
  check('folder: asks before replacing, counting files in the sample folders', (await t2('#dlgMsg')) === '7 files with the same name are already in the TEST-01042 folder. Replace them?');
  await p2.click('#dlgCancel');
  await finishAnyway(p2); await p2.waitForSelector('#v-home:not([hidden])');
  await openNew(p2); await p2.selectOption('#guideSel', { label: 'No guide: name each photo' });
  check('samples: not used for photos with no guide', await p2.locator('#samples').isDisabled());

  // 18. data saved by v0.2.0 still opens: an old guide (one line starts with #, one with *), a test open at shot 2, one photo
  const b64 = fs.readFileSync(samplePath).toString('base64');
  await p2.evaluate(async b => {
    const steps = ['# Label', 'Front', '* Top'];
    localStorage.setItem('pg.guides.v1', JSON.stringify([{ id: 'g-old', name: 'Old guide', steps }]));
    localStorage.setItem('pg.session.v1', JSON.stringify({ testId: 'OLD-1', guide: { id: 'g-old', name: 'Old guide', steps }, stepIndex: 1, startedAt: 1765500000000 }));
    localStorage.setItem('pg.lastGuide.v1', JSON.stringify('g-old'));
    const blob = new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'image/jpeg' });
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => { const t = db.transaction('photos', 'readwrite'); t.objectStore('photos').add({ testId: 'OLD-1', guideName: 'Old guide', blob, thumb: null, takenAt: Date.now() - 60000, mode: 'camera-app', width: 1600, height: 1200, bytes: blob.size, stepNo: 1, stepName: '# Label', shot: 1, fileName: 'OLD-1_01_Label.jpg' }); t.oncomplete = res; t.onerror = () => rej(t.error); });
    db.close();
  }, b64);
  await p2.goto(BASE); await p2.reload(); await p2.waitForSelector('#v-home:not([hidden])');
  // v0.6.0: the open test is a row in the Open tests list. Hand count: old guide, 3 shots (none optional, old format), 1 photo = 1 of 3.
  check('old data: the open test is listed at the same shot', (await p2.locator('#openList li').count()) === 1 && (await t2('#openList .tid')) === 'OLD-1' &&
    (await t2('#openList .oline')) === '1 of 3 needed shots done, 2 missing.' && (await t2('#openList .osoft')).startsWith('At shot 2 of 3. Last photo '), await t2('#openList'));
  await openNew(p2);
  check('old data: the old guide is listed with 3 shots', (await p2.locator('#guideSel option').first().innerText()) === 'Old guide (3 shots)');
  await p2.click('#newBack'); await p2.waitForSelector('#v-home:not([hidden])');
  await p2.click('#openList .keep'); await waitFile('OLD-1_02_Front.jpg');
  check('old data: shot 2 of 3, no sample or stage line, shot 1 shown as done', (await t2('#stepCount')) === 'Shot 2 of 3' && await p2.locator('#stageLine').isHidden() &&
    (await p2.locator('#bar i').count()) === 3 && (await p2.locator('#bar i.done').count()) === 1);
  await p2.setInputFiles('#fileCam', samplePath); await waitFile('OLD-1_03_Top.jpg');
  check('old data: a line starting with * stays an ordinary shot in an old guide', (await t2('#stepName')) === '* Top' && (await t2('#stepCount')) === 'Shot 3 of 3');
  await p2.setInputFiles('#fileCam', samplePath);
  await p2.waitForSelector('#v-review:not([hidden])');
  await p2.waitForFunction(() => document.querySelectorAll('#photoList li').length === 3);
  check('old data: names follow the v0.2.0 pattern, nothing missing', same(await names2(), ['OLD-1_01_Label.jpg', 'OLD-1_02_Front.jpg', 'OLD-1_03_Top.jpg']) && await p2.locator('#revMissing').isHidden());
  const z4 = await zipOf();
  check('old data: zip has no sample folders and the old photo is untouched', z4.bad === null && same(z4.names, ['OLD-1/OLD-1_01_Label.jpg', 'OLD-1/OLD-1_02_Front.jpg', 'OLD-1/OLD-1_03_Top.jpg', 'OLD-1/OLD-1_photo-log.csv']) &&
    z4.hashes['OLD-1/OLD-1_01_Label.jpg'] === sampleHash, JSON.stringify(z4.names));
  const csv4 = z4.csv.replace(/^﻿/, '').trim().split('\r\n');
  check('old data: its log row has empty sample and stage columns', csv4[1].startsWith('"OLD-1","","Old guide","","","1","# Label","1","OLD-1_01_Label.jpg",'), csv4[1]);
  await finishAnyway(p2); await p2.waitForSelector('#v-home:not([hidden])');
  await openNew(p2); await p2.click('#editGuides'); await p2.waitForSelector('#v-setup:not([hidden])');
  await p2.locator('#guideList .gitem', { hasText: 'Old guide' }).click(); await p2.waitForSelector('#v-guides:not([hidden])');
  check('old data: the editor warns before an old guide is read the new way', (await t2('#gOld')).startsWith('This guide was saved before stages existed') &&
    (await t2('#gCount')) === '1 stage, 2 shots (1 optional). Stage codes: LAB Label (code made from the name). The first file would be named TESTID_LAB_01_Front.jpg.', await t2('#gCount'));
  check('old data: the preview reads it the way saving would (LAB stage, Top optional)', same(await p2.locator('#gPreview .pcode').allInnerTexts(), ['LAB']) &&
    same(await p2.locator('#gPreview .pshots li').allInnerTexts(), ['01\nFront', '02\nTop\noptional']));
  await p2.click('#gBack'); await p2.waitForSelector('#v-setup:not([hidden])');
  check('old data: opening the editor changes nothing stored', (await p2.evaluate(() => localStorage.getItem('pg.guides.v1'))) === JSON.stringify([{ id: 'g-old', name: 'Old guide', steps: ['# Label', 'Front', '* Top'] }]));
  await ctx2.close();

  // ======== v0.4.0: defect photos (D17, D21). Fresh browser storage again.
  const ctx3 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['camera'] });
  const p3 = await ctx3.newPage();
  p3.on('pageerror', e => problems.push('pageerror (3): ' + e.message));
  p3.on('console', m => { if (m.type() === 'error') problems.push('console (3): ' + m.text()); });
  const t3 = sel => p3.locator(sel).innerText();
  const names3 = () => p3.locator('#photoList .fname').allInnerTexts();
  const picks3 = () => p3.locator('#namerPicks .pick').allInnerTexts();
  const file3 = name => p3.waitForFunction(n => document.getElementById('fileName').textContent === n, name);
  const sheetOpen = () => p3.waitForSelector('#namer:not([hidden])');
  const sheetSaved = async () => { await p3.click('#namerSave'); await p3.waitForSelector('#namer', { state: 'hidden' }); };
  // v0.8.0: on the quick sheet (a new defect) one tap on a name saves it and closes the sheet.
  const pickSaved = async name => { await p3.locator('#namerPicks .pick', { hasText: name }).click(); await p3.waitForSelector('#namer', { state: 'hidden' }); };
  const lastFile3 = name => p3.waitForFunction(n => !document.getElementById('lastBar').hidden && document.getElementById('lastFile').textContent === n, name);
  const defStore = () => p3.evaluate(() => JSON.parse(localStorage.getItem('pg.defects.v1')));
  await p3.goto(BASE); await p3.waitForSelector('#v-home:not([hidden])');

  // 19. defect names and order (expected values worked out by hand from D19, D20, D21)
  const dn = await p3.evaluate(() => { const g = window.photoGuide; return [
    g.defectBase('TEST-01042', 2, 'DRP', 4, 'Crush'), g.defectBase('T-1042', null, '', 1, 'Product damage'),
    g.defectBase('TEST-01042', 12, '', 10, 'Tear'), g.defectBase('TEST-01042', null, 'PRE', 100, 'Label torn off'),
    g.defectBase('T-1', null, '', 3, '<b>x</b>')
  ]; });
  check('defect names: test ID, sample, stage, D number, then the name', same(dn, ['TEST-01042-002_DRP_D04_Crush', 'T-1042_D01_Product-damage',
    'TEST-01042-012_D10_Tear', 'TEST-01042_PRE_D100_Label-torn-off', 'T-1_D03_bxb']), JSON.stringify(dn));   // <b>x</b>: letters b, x, b kept, symbols dropped
  const ord = await p3.evaluate(() => { const g = window.photoGuide; return [
    g.orderPicks(['Crush', 'Tear', 'Scuff', 'Shift'], { tear: 2, scuff: 2, shift: 5 }),
    g.orderPicks(['Crush', 'Tear'], {}),
    g.cleanNames([' Crush ', 'crush', '', 'Tear', 'TEAR  '])
  ]; });
  check('quick-pick order: most used first, ties keep list order', same(ord[0], ['Shift', 'Tear', 'Scuff', 'Crush']) && same(ord[1], ['Crush', 'Tear']), JSON.stringify(ord));
  check('defect list: blanks and repeats (any case) are dropped', same(ord[2], ['Crush', 'Tear']), JSON.stringify(ord[2]));

  // 20. a guide with two stages, two samples, phone camera
  await p3.evaluate(() => {
    localStorage.setItem('pg.guides.v1', JSON.stringify([{ id: 'g-def', name: 'Defect demo', steps: ['# PRE Before', 'Front', '# DRP After drops', 'Front'], format: 2 }]));
    localStorage.setItem('pg.mode.v1', JSON.stringify('app'));
  });
  await p3.reload(); await p3.waitForSelector('#v-home:not([hidden])');
  await openNew(p3); await p3.fill('#testId', 'TEST-01042'); await p3.fill('#samples', '2');
  await p3.click('#startBtn'); await file3('TEST-01042-001_PRE_01_Front.jpg');
  check('shooting: a Defect button is on the shooting screen', await p3.locator('#defectApp').isVisible() && await p3.locator('#defectBtn').isHidden());
  await p3.screenshot({ path: path.join(OUT, '15-shoot-defect-button.png') });
  await p3.setInputFiles('#fileDefect', samplePath); await sheetOpen();
  check('defect sheet: opens at once, the photo already stored as D01_Defect', (await t3('#namerTitle')) === 'Defect D01 saved. What is it?' && (await t3('#namerFile')) === 'File: TEST-01042-001_PRE_D01_Defect.jpg', await t3('#namerFile'));
  check('defect sheet: the 8 starter names (D21) in order, then Other', same(await picks3(), ['Crush', 'Deformation', 'Puncture', 'Tear', 'Scuff', 'Opening', 'Shift', 'Product damage', 'Other (type a name)']), JSON.stringify(await picks3()));
  // v0.8.0: a new defect opens the quick sheet: names only, one tap saves. The full form is behind "Add a note first" or Other.
  check('quick sheet: names, a hint, no name box, no note box, no Save button', (await t3('#namerQuickHint')) === 'Tap a name to save it and go back to the camera.' &&
    await p3.locator('#namerName').isHidden() && await p3.locator('#namerNote').isHidden() && await p3.locator('#namerSave').isHidden() && await p3.locator('#namerMore').isHidden() &&
    await p3.locator('#namerAddNote').isVisible() && await p3.locator('#namerSkip').isVisible() && await p3.locator('#namerDelete').isVisible());
  await p3.screenshot({ path: path.join(OUT, '16a-defect-quick-sheet.png') });
  await p3.click('#namerAddNote');
  check('quick sheet: "Add a note first" opens the full form with nothing saved yet', await p3.locator('#namerNote').isVisible() && await p3.locator('#namerSave').isVisible() && await p3.locator('#namerQuickHint').isHidden() &&
    (await t3('#namerFile')) === 'File: TEST-01042-001_PRE_D01_Defect.jpg');
  check('defect sheet: offers a spoken note through the keyboard microphone', (await t3('#namerVoice')) === 'To speak the note, tap the microphone on your phone keyboard.');
  await p3.locator('#namerPicks .pick', { hasText: 'Crush' }).click();
  check('defect sheet: a picked name shows in the file name and is marked', (await t3('#namerFile')) === 'File: TEST-01042-001_PRE_D01_Crush.jpg' &&
    (await p3.locator('#namerPicks .pick[aria-pressed="true"]').allInnerTexts()).join() === 'Crush');
  await p3.fill('#namerNote', 'Corner, 20 mm');
  await p3.screenshot({ path: path.join(OUT, '16-defect-sheet.png') });
  await sheetSaved();
  await file3('TEST-01042-001_PRE_01_Front.jpg');
  check('defect: the guide stays on the same shot', (await t3('#stepCount')) === 'Shot 1 of 1' && (await t3('#stageLine')) === 'Sample 1 of 2 · PRE Before');
  check('defect: the shot itself is still not done', await p3.locator('#takenBar').isHidden());

  await p3.setInputFiles('#fileDefect', samplePath); await sheetOpen();
  await p3.locator('#namerPicks .pick.other').click();
  await p3.fill('#namerName', 'Label torn off');
  check('defect sheet: Other takes a typed name', (await t3('#namerFile')) === 'File: TEST-01042-001_PRE_D02_Label-torn-off.jpg');
  await sheetSaved();

  // never lose a photo: the page closes before a name is picked
  await p3.setInputFiles('#fileDefect', samplePath); await sheetOpen();
  await p3.reload(); await p3.waitForSelector('#v-shoot:not([hidden])'); await file3('TEST-01042-001_PRE_01_Front.jpg');
  check('reload: the defect photo is kept as D03_Defect', await p3.locator('#namer').isHidden());

  await p3.setInputFiles('#fileDefect', samplePath); await sheetOpen();
  check('defect sheet: numbering goes on to D04', (await t3('#namerTitle')) === 'Defect D04 saved. What is it?');
  check('defect sheet: used names move up; the typed one is remembered', same(await picks3(), ['Crush', 'Label torn off', 'Deformation', 'Puncture', 'Tear', 'Scuff', 'Opening', 'Shift', 'Product damage', 'Other (type a name)']), JSON.stringify(await picks3()));
  await p3.locator('#namerPicks .pick.other').click();
  await p3.fill('#namerName', 'crush');
  check('defect sheet: a typed name matching a listed one uses its spelling', (await t3('#namerFile')) === 'File: TEST-01042-001_PRE_D04_Crush.jpg');
  await sheetSaved();

  await p3.setInputFiles('#fileCam', samplePath); await file3('TEST-01042-002_PRE_01_Front.jpg');
  await p3.setInputFiles('#fileDefect', samplePath); await sheetOpen();
  check('defect: numbering starts again at D01 for the next sample', (await t3('#namerFile')) === 'File: TEST-01042-002_PRE_D01_Defect.jpg');
  // v0.8.0 one tap: the name is saved and the camera is back. Hand-worked: sample 2, stage PRE, first defect, Tear.
  await pickSaved('Tear');
  check('one tap: tapping a name saves it and closes the sheet', await p3.locator('#namer').isHidden() && (await t3('#lastTitle')) === 'Saved: D01 Tear' && (await t3('#lastFile')) === 'TEST-01042-002_PRE_D01_Tear.jpg', await t3('#lastFile'));
  check('one tap: the saved bar offers Edit and another photo', await p3.locator('#lastEdit').isVisible() && await p3.locator('#lastMore').isVisible());
  check('one tap: the guide stays on its shot', (await t3('#fileName')) === 'TEST-01042-002_PRE_01_Front.jpg' && (await t3('#stepCount')) === 'Shot 1 of 1');
  await p3.screenshot({ path: path.join(OUT, '23-saved-bar.png') });

  // live view: the Defect button takes the photo straight away
  await setMode(p3, 'live');
  await p3.waitForFunction(() => { const v = document.getElementById('video'); return v.videoWidth > 0 && !document.getElementById('defectBtn').disabled; });
  check('live view: the Defect button is shown', await p3.locator('#defectBtn').isVisible() && await p3.locator('#defectApp').isHidden());
  await p3.click('#defectBtn'); await sheetOpen();
  const liveDef = (await t3('#namerFile')).replace('File: ', '');
  check('live view: the defect is D02 of sample 2', /^TEST-01042-002_PRE_D02_Defect\.(jpg|png)$/.test(liveDef), liveDef);
  const lx = liveDef.split('.').pop();
  await pickSaved('Scuff');
  await setMode(p3, 'app');

  // 21. review, rename, zip and log
  await p3.click('#reviewBtn'); await p3.waitForSelector('#v-review:not([hidden])');
  await p3.waitForFunction(() => document.querySelectorAll('#photoList li').length === 7);
  check('review: defects listed after their sample and stage shots', same(await names3(), ['TEST-01042-001_PRE_01_Front.jpg', 'TEST-01042-001_PRE_D01_Crush.jpg',
    'TEST-01042-001_PRE_D02_Label-torn-off.jpg', 'TEST-01042-001_PRE_D03_Defect.jpg', 'TEST-01042-001_PRE_D04_Crush.jpg',
    'TEST-01042-002_PRE_D01_Tear.jpg', 'TEST-01042-002_PRE_D02_Scuff.' + lx]), JSON.stringify(await names3()));
  const row1 = await p3.locator('#photoList li').nth(1).innerText();
  check('review: a defect says its sample, stage, D number, name and note', row1.includes('Sample 1, PRE Before, Defect D01: Crush') && row1.includes('Note: Corner, 20 mm'), row1);
  check('review: defects never count as missing shots', (await t3('#revMissing')) === '3 shots have no photo yet: Sample 2, PRE 1 Front; Sample 1, DRP 1 Front; Sample 2, DRP 1 Front.', await t3('#revMissing'));
  await p3.screenshot({ path: path.join(OUT, '17-review-defects.png') });
  // Hand count from the 7 names: sample 001 PRE has 01_Front and D01 to D04 (5 photos, 4 defects); sample 002 PRE has D01, D02.
  check('review: thumbnails grouped by sample and stage, with counts', same(await p3.locator('#photoList .ghead h2').allInnerTexts(), ['Sample 1, Before', 'Sample 2, Before']) &&
    same(await p3.locator('#photoList .gcount').allInnerTexts(), ['PRE · 5 photos, 4 defects', 'PRE · 2 photos, 2 defects']), JSON.stringify(await p3.locator('#photoList .gcount').allInnerTexts()));
  check('review: each thumbnail is captioned with its number and name', same(await p3.locator('#photoList .cap').allInnerTexts(),
    ['01 Front', 'D01 Crush', 'D02 Label torn off', 'D03 Defect', 'D04 Crush', 'D01 Tear', 'D02 Scuff']), JSON.stringify(await p3.locator('#photoList .cap').allInnerTexts()));
  check('review: 6 red defect tags and 1 Note tag', (await p3.locator('#photoList .dtag').count()) === 6 && (await p3.locator('#photoList .ntag').count()) === 1);
  await openPhoto(p3, 1);
  check('photo sheet: file name, sample and stage, note and Name and note', (await t3('#psFile')) === 'TEST-01042-001_PRE_D01_Crush.jpg' &&
    (await t3('#psMeta')) === 'Sample 1, PRE Before, Defect D01: Crush' && (await t3('#psNote')) === 'Note: Corner, 20 mm' && await p3.locator('#psName').isVisible());
  await p3.screenshot({ path: path.join(OUT, '25-photo-sheet.png') });
  await p3.click('#psClose'); await openPhoto(p3, 0);
  check('photo sheet: a guided shot has no Name and note button', (await t3('#psFile')) === 'TEST-01042-001_PRE_01_Front.jpg' && await p3.locator('#psName').isHidden() && await p3.locator('#psNote').isHidden());
  await p3.click('#psClose'); await p3.waitForSelector('#photoSheet', { state: 'hidden' });
  await openPhoto(p3, 3); await p3.click('#psName'); await sheetOpen();
  check('rename: the sheet opens for the kept D03', (await t3('#namerTitle')) === 'Name and note for defect D03');
  await p3.locator('#namerPicks .pick', { hasText: 'Puncture' }).click(); await sheetSaved();
  await p3.waitForFunction(() => document.querySelectorAll('#photoList .fname')[3].textContent === 'TEST-01042-001_PRE_D03_Puncture.jpg');
  check('rename: D03 is now Puncture', true);
  check('use counts: worked by hand (Crush 2, Label torn off 1, Tear 1, Scuff 1, Puncture 1)', same(await defStore(), {
    names: ['Crush', 'Deformation', 'Puncture', 'Tear', 'Scuff', 'Opening', 'Shift', 'Product damage', 'Label torn off'],
    uses: { crush: 2, 'label torn off': 1, tear: 1, scuff: 1, puncture: 1 } }), JSON.stringify(await defStore()));

  const [d3] = await Promise.all([p3.waitForEvent('download'), p3.click('#saveZip')]);
  const zp3 = path.join(OUT, 'v4-' + d3.suggestedFilename()); await d3.saveAs(zp3);
  const z5 = JSON.parse(execFileSync('python3', ['-I', path.join(ROOT, 'tests', 'verify_zip.py'), zp3], { encoding: 'utf8' }));
  const appDefects = ['TEST-01042-001_PRE_D01_Crush.jpg', 'TEST-01042-001_PRE_D02_Label-torn-off.jpg', 'TEST-01042-001_PRE_D03_Puncture.jpg', 'TEST-01042-001_PRE_D04_Crush.jpg', 'TEST-01042-002_PRE_D01_Tear.jpg'];
  check('zip: defects go in their sample folder (Python zipfile)', z5.bad === null && appDefects.every(n => ('TEST-01042/' + n.slice(0, 14) + '/' + n) in z5.hashes) &&
    ('TEST-01042/TEST-01042-002/TEST-01042-002_PRE_D02_Scuff.' + lx) in z5.hashes && z5.names.length === 8, JSON.stringify(z5.names));
  check('zip: defect photos are byte-for-byte the originals', appDefects.every(n => z5.hashes['TEST-01042/' + n.slice(0, 14) + '/' + n] === sampleHash));
  const csv5 = z5.csv.replace(/^﻿/, '').trim().split('\r\n');
  check('photo log: the defect row has D01, its name and its note', csv5[2].startsWith('"TEST-01042","TEST-01042-001","Defect demo","PRE","Before","D01","Crush","1","TEST-01042-001_PRE_D01_Crush.jpg",') &&
    csv5[2].endsWith(',"Corner, 20 mm","Photo Guide v0.18.0, created by Brent"') && csv5.length === 8, csv5[2]);

  await openPhoto(p3, 4); await p3.click('#psDelete');
  await p3.waitForSelector('#dlg:not([hidden])');
  check('delete: asks first and names the defect file', (await t3('#dlgMsg')) === 'Delete TEST-01042-001_PRE_D04_Crush.jpg from this app?');
  await p3.click('#dlgOk'); await p3.waitForFunction(() => document.querySelectorAll('#photoList li').length === 6);
  check('delete: a deleted defect no longer counts as a use (Crush 2 to 1)', (await defStore()).uses.crush === 1);

  // 22. edit the list on the guides screen
  await finishAnyway(p3); await p3.waitForSelector('#v-home:not([hidden])');
  await openNew(p3); await p3.click('#editGuides'); await p3.waitForSelector('#v-setup:not([hidden])');
  check('editor: the defect list shows every name, one per line', (await p3.inputValue('#dNames')) === 'Crush\nDeformation\nPuncture\nTear\nScuff\nOpening\nShift\nProduct damage\nLabel torn off');
  await p3.fill('#dNames', 'Crush\nDeformation\nPuncture\nTear\n\nScuff\nOpening\nProduct damage\nLabel torn off\n  Water damage  \ntear');
  await p3.click('#dSave');
  check('editor: saved without the blank line and the repeat', (await t3('#dStatus')) === 'Defect names saved: 9 names. Photos already taken keep their names.', await t3('#dStatus'));
  check('editor: Shift removed, Water damage added, use counts kept', same(await defStore(), {
    names: ['Crush', 'Deformation', 'Puncture', 'Tear', 'Scuff', 'Opening', 'Product damage', 'Label torn off', 'Water damage'],
    uses: { crush: 1, puncture: 1, tear: 1, scuff: 1, 'label torn off': 1 } }), JSON.stringify(await defStore()));
  await p3.screenshot({ path: path.join(OUT, '18-defect-names-editor.png') });
  await p3.fill('#dNames', '  \n');
  await p3.click('#dSave');
  check('editor: an empty list is refused', (await t3('#dStatus')) === 'Not saved. Keep at least one name, or tap Starter list.' && (await defStore()).names.length === 9);
  await p3.click('#setupClose'); await p3.waitForSelector('#v-new:not([hidden])');

  // 23. photos with no guide have no Defect button
  await openNew(p3); await p3.selectOption('#guideSel', { label: 'No guide: name each photo' });
  await openNew(p3); await p3.fill('#testId', 'N-2'); await p3.click('#startBtn');
  await p3.waitForFunction(() => document.getElementById('stepCount').textContent === 'Photo 1, no guide');
  check('no guide: no Defect button (each photo is named anyway)', await p3.locator('#defectApp').isHidden() && await p3.locator('#defectBtn').isHidden());
  check('no guide: no Grid button (there is no shot list)', await p3.locator('#gridBtn').isHidden());
  await p3.setInputFiles('#fileCam', samplePath); await sheetOpen();
  check('no guide: the naming sheet offers the quick-pick names too, most used first', same(await picks3(), ['Crush', 'Puncture', 'Tear', 'Scuff', 'Label torn off', 'Deformation', 'Opening', 'Product damage', 'Water damage', 'Other (type a name)']), JSON.stringify(await picks3()));
  check('no guide: no "another photo of this defect" button', await p3.locator('#namerMore').isHidden());
  await p3.locator('#namerPicks .pick', { hasText: 'Scuff' }).click();
  check('no guide: a picked name gives N-2_X01_Scuff.jpg', (await t3('#namerFile')) === 'File: N-2_X01_Scuff.jpg');
  await sheetSaved();
  await p3.waitForFunction(() => document.getElementById('stepCount').textContent === 'Photo 2, no guide');
  await p3.setInputFiles('#fileCam', samplePath); await sheetOpen();
  await p3.fill('#namerName', 'Odd mark'); await sheetSaved();
  check('no guide: a picked name counts as a use; a typed name is not added to the list (Scuff 1 to 2)', same(await defStore(), {
    names: ['Crush', 'Deformation', 'Puncture', 'Tear', 'Scuff', 'Opening', 'Product damage', 'Label torn off', 'Water damage'],
    uses: { crush: 1, puncture: 1, tear: 1, scuff: 2, 'label torn off': 1 } }), JSON.stringify(await defStore()));
  await p3.click('#reviewBtn'); await p3.waitForSelector('#v-review:not([hidden])');
  await finishAnyway(p3); await p3.waitForSelector('#v-home:not([hidden])');

  // 24. data saved by v0.3.0 (an open test with stages and one photo, no defect list stored) still opens and takes defects
  await p3.evaluate(async b => {
    const steps = ['# PRE Before', 'Front', 'Back'];
    localStorage.setItem('pg.guides.v1', JSON.stringify([{ id: 'g-v3', name: 'V3 guide', steps, format: 2 }]));
    localStorage.setItem('pg.session.v1', JSON.stringify({ testId: 'OLD-3', guide: { id: 'g-v3', name: 'V3 guide', steps, format: 2 }, samples: 1, stepIndex: 1, startedAt: 1765500000000 }));
    localStorage.setItem('pg.defects.v1', '{"names":"not a list"}');   // damaged: the starter list is used instead
    const blob = new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'image/jpeg' });
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => { const t = db.transaction('photos', 'readwrite'); t.objectStore('photos').add({ testId: 'OLD-3', guideName: 'V3 guide', blob, thumb: null, takenAt: Date.now() - 60000, mode: 'camera-app', width: 1600, height: 1200, bytes: blob.size, stepNo: 1, stepName: 'Front', shot: 1, fileName: 'OLD-3_PRE_01_Front.jpg', stageNo: 1, stageCode: 'PRE', stageName: 'Before' }); t.oncomplete = res; t.onerror = () => rej(t.error); });
    db.close();
  }, b64);
  await p3.reload(); await p3.waitForSelector('#v-home:not([hidden])');
  check('old data: the v0.3.0 test is listed at the same shot', (await t3('#openList .tid')) === 'OLD-3' && (await t3('#openList .oline')) === '1 of 2 needed shots done, 1 missing.' &&
    (await t3('#openList .osoft')).startsWith('At stage PRE, shot 2 of 2. Last photo '), await t3('#openList'));
  await p3.click('#openList .keep'); await file3('OLD-3_PRE_02_Back.jpg');
  await p3.click('#gridBtn'); await p3.waitForSelector('#v-grid:not([hidden])');
  check('old data: the v0.3.0 test opens in the grid (1 of 2 done)', (await t3('#gridSum')) === '1 of 2 needed shots done, 1 missing.' &&
    same(await p3.locator('#gridTable thead th').allInnerTexts(), ['', 'PRE']) && (await p3.locator('#gridTable .cell').getAttribute('aria-label')) === 'PRE: 1 of 2 shots done, you are here', await t3('#gridSum'));
  await p3.click('#gridBack'); await file3('OLD-3_PRE_02_Back.jpg');
  await p3.setInputFiles('#fileDefect', samplePath); await sheetOpen();
  check('old data: a damaged defect list falls back to the starter names', same(await picks3(), ['Crush', 'Deformation', 'Puncture', 'Tear', 'Scuff', 'Opening', 'Shift', 'Product damage', 'Other (type a name)']));
  check('old data: a defect in a one-sample test has no sample number', (await t3('#namerFile')) === 'File: OLD-3_PRE_D01_Defect.jpg');
  await pickSaved('Opening');
  await p3.click('#reviewBtn'); await p3.waitForSelector('#v-review:not([hidden])');
  await p3.waitForFunction(() => document.querySelectorAll('#photoList li').length === 2);
  check('old data: the old photo is kept as it was, the defect after it', same(await names3(), ['OLD-3_PRE_01_Front.jpg', 'OLD-3_PRE_D01_Opening.jpg']) &&
    (await t3('#revMissing')) === '1 shot has no photo yet: PRE 2 Back.', await t3('#revMissing'));

  // 25. more than one photo of the same defect (Brent, 12 Dec): D02_Tear, then _2 and _3
  await revMore(p3); await p3.click('#keepShooting'); await file3('OLD-3_PRE_02_Back.jpg');
  await p3.setInputFiles('#fileDefect', samplePath); await sheetOpen();
  // v0.8.0: the name is one tap; another photo is asked for from the saved bar ("+ Photo"). Hand-worked: D01 is Opening, so this is D02.
  await pickSaved('Tear');
  check('saved bar: shows the defect just named', (await t3('#lastTitle')) === 'Saved: D02 Tear' && (await t3('#lastFile')) === 'OLD-3_PRE_D02_Tear.jpg', await t3('#lastFile'));
  await p3.click('#lastMore');
  check('another photo: the tag says the next photo joins D02', (await t3('#addText')) === 'Next photo: defect D02 Tear, photo 2.' && (await t3('#fileName')) === 'OLD-3_PRE_D02_Tear_2.jpg' &&
    (await t3('#stepName')) === 'D02 Tear' && (await t3('#stepCount')) === 'Another photo of a defect', await t3('#addText'));
  check('another photo: "+ Photo" is not offered again while one is being added', await p3.locator('#lastMore').isHidden());
  await p3.screenshot({ path: path.join(OUT, '19-another-defect-photo.png') });
  await p3.setInputFiles('#fileCam', samplePath); await lastFile3('OLD-3_PRE_D02_Tear_2.jpg');
  // v0.8.0: the name is already known, so no sheet opens for photo 2; it shows in the saved bar.
  check('another photo: the round button adds it to D02 with the same name, no sheet', await p3.locator('#namer').isHidden() && (await t3('#lastTitle')) === 'Saved: D02 Tear, photo 2' && (await t3('#lastFile')) === 'OLD-3_PRE_D02_Tear_2.jpg', await t3('#lastTitle'));
  await p3.click('#lastEdit'); await sheetOpen();
  check('saved bar: Edit opens the full form for that photo', (await t3('#namerTitle')) === 'Name and note for defect D02' && (await p3.inputValue('#namerName')) === 'Tear' && (await t3('#namerFile')) === 'File: OLD-3_PRE_D02_Tear_2.jpg');
  await p3.fill('#namerNote', 'Close-up');
  await p3.click('#namerMore'); await p3.waitForSelector('#namer', { state: 'hidden' });
  await p3.setInputFiles('#fileDefect', samplePath); await lastFile3('OLD-3_PRE_D02_Tear_3.jpg');
  check('another photo: the Defect button adds photo 3 to D02 too', await p3.locator('#namer').isHidden() && (await t3('#lastFile')) === 'OLD-3_PRE_D02_Tear_3.jpg');
  await p3.click('#lastEdit'); await sheetOpen();
  await p3.locator('#namerPicks .pick', { hasText: 'Puncture' }).click();
  check('another photo: renaming shows the new name with its _3', (await t3('#namerFile')) === 'File: OLD-3_PRE_D02_Puncture_3.jpg');
  await sheetSaved();
  await file3('OLD-3_PRE_02_Back.jpg');
  check('another photo: then the guide is back on its shot', await p3.locator('#addBar').isHidden() && (await t3('#stepName')) === 'Back');
  check('saved bar: follows the new name', (await t3('#lastTitle')) === 'Saved: D02 Puncture, photo 3' && (await t3('#lastFile')) === 'OLD-3_PRE_D02_Puncture_3.jpg', await t3('#lastTitle'));
  await p3.setInputFiles('#fileDefect', samplePath); await sheetOpen();
  // v0.8.0: Skip the name keeps the photo under the name it was stored with (D03_Defect).
  await p3.click('#namerSkip'); await p3.waitForSelector('#namer', { state: 'hidden' });
  check('quick sheet: Skip the name keeps the photo as D03_Defect', (await t3('#lastTitle')) === 'Saved: D03 Defect' && (await t3('#lastFile')) === 'OLD-3_PRE_D03_Defect.jpg', await t3('#lastFile'));
  await p3.click('#lastMore'); await p3.waitForSelector('#addBar:not([hidden])');
  await p3.click('#addCancel'); await file3('OLD-3_PRE_02_Back.jpg');
  check('another photo: Cancel goes back to the guided shot', await p3.locator('#addBar').isHidden());
  await p3.click('#reviewBtn'); await p3.waitForSelector('#v-review:not([hidden])');
  await p3.waitForFunction(() => document.querySelectorAll('#photoList li').length === 6);
  check('another photo: renaming one photo renames every photo of that defect, in order', same(await names3(), ['OLD-3_PRE_01_Front.jpg', 'OLD-3_PRE_D01_Opening.jpg',
    'OLD-3_PRE_D02_Puncture.jpg', 'OLD-3_PRE_D02_Puncture_2.jpg', 'OLD-3_PRE_D02_Puncture_3.jpg', 'OLD-3_PRE_D03_Defect.jpg']), JSON.stringify(await names3()));
  check('another photo: each photo keeps its own note', (await p3.locator('#photoList li').nth(3).innerText()).includes('Note: Close-up') && !(await p3.locator('#photoList li').nth(2).innerText()).includes('Note:'));
  check('use counts: a defect counts once however many photos (Opening 1, Tear 1 then 0, Puncture 1)', same((await defStore()).uses, { opening: 1, tear: 0, puncture: 1 }), JSON.stringify(await defStore()));
  await openPhoto(p3, 2); await p3.click('#psName'); await sheetOpen();
  check('another photo: not offered from the review screen', await p3.locator('#namerMore').isHidden());
  await p3.click('#namerSave'); await p3.waitForSelector('#namer', { state: 'hidden' });
  await openPhoto(p3, 2); await p3.click('#psDelete');
  await p3.waitForSelector('#dlg:not([hidden])'); await p3.click('#dlgOk');
  await p3.waitForFunction(() => document.querySelectorAll('#photoList li').length === 5);
  check('delete: one photo of a defect with others left keeps its use (Puncture still 1)', (await defStore()).uses.puncture === 1);
  await ctx3.close();

  // ======== v0.5.0: progress grid. Fresh browser storage again.
  const ctx4 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['camera'] });
  const p4 = await ctx4.newPage();
  p4.on('pageerror', e => problems.push('pageerror (4): ' + e.message));
  p4.on('console', m => { if (m.type() === 'error') problems.push('console (4): ' + m.text()); });
  const t4 = sel => p4.locator(sel).innerText();
  const file4 = name => p4.waitForFunction(n => document.getElementById('fileName').textContent === n, name);
  const openGrid = async () => { await p4.click('#gridBtn'); await p4.waitForSelector('#v-grid:not([hidden])'); };
  const label4 = (row, col) => p4.locator('#gridTable tbody tr').nth(row).locator('.cell').nth(col).getAttribute('aria-label');
  const class4 = (row, col) => p4.locator('#gridTable tbody tr').nth(row).locator('.cell').nth(col).getAttribute('class');
  await p4.goto(BASE); await p4.waitForSelector('#v-home:not([hidden])');

  // 26. grid counting rules, worked out by hand. Guide: PRE Front, Back; DRP Front, * Bottom; 2 samples.
  //     Each cell: [sample, stage, needed done, needed, all done, all, defect photos]. Bottom is optional, so DRP needs 1 of 2.
  const gs = await p4.evaluate(() => {
    const g = window.photoGuide;
    const sess = { guide: { steps: ['# PRE Before', 'Front', 'Back', '# DRP After drops', 'Front', '* Bottom'], format: 2 }, samples: 2 };
    const list = [
      { sampleNo: 1, stageCode: 'PRE', stepNo: 1, stepName: 'Front', shot: 1 },
      { sampleNo: 1, stageCode: 'PRE', stepNo: 1, stepName: 'Front', shot: 2 },       // an extra photo: the shot still counts once
      { sampleNo: 2, stageCode: 'DRP', stepNo: 2, stepName: 'Bottom', shot: 1 },      // optional: done, but not a needed shot
      { sampleNo: 2, stageCode: 'DRP', stepNo: 501, stepName: 'Crush', shot: 1, defectNo: 1 },
      { sampleNo: 2, stageCode: 'DRP', stepNo: 501, stepName: 'Crush', shot: 2, defectNo: 1 },
      { sampleNo: 1, stageCode: 'PRE', stepNo: 2, stepName: 'Side', shot: 1 }          // a shot name not in this guide: not counted
    ];
    // a v0.2.0 test: one sample, no stages, no sample or stage stored on the photo
    const old = g.gridSummary({ guide: { steps: ['Label', 'Front', 'Top'] } }, [{ stepNo: 1, stepName: 'Label', shot: 1 }]);
    return [g.gridSummary(sess, list), old];
  });
  check('grid maths: needed and done per sample and stage, extras once, optional not needed, defects counted', same(gs[0], { cells: [
    [1, 'PRE', 1, 2, 1, 2, 0], [2, 'PRE', 0, 2, 0, 2, 0], [1, 'DRP', 0, 1, 0, 2, 0], [2, 'DRP', 0, 1, 1, 2, 2]], missing: 5 }), JSON.stringify(gs[0]));
  check('grid maths: a v0.2.0 test is one cell, 1 of 3 done, 2 missing', same(gs[1], { cells: [[null, '', 1, 3, 1, 3, 0]], missing: 2 }), JSON.stringify(gs[1]));

  // 27. the grid on screen. Shots in order (D23): 0 PRE-1 Front, 1 PRE-1 Back, 2 PRE-2 Front, 3 PRE-2 Back,
  //     4 DRP-1 Front, 5 DRP-1 Bottom*, 6 DRP-2 Front, 7 DRP-2 Bottom*.
  await p4.evaluate(() => {
    localStorage.setItem('pg.guides.v1', JSON.stringify([{ id: 'g-grid', name: 'Grid demo', steps: ['# PRE Before', 'Front', 'Back', '# DRP After drops', 'Front', '* Bottom'], format: 2 }]));
    localStorage.setItem('pg.mode.v1', JSON.stringify('app'));
  });
  await p4.reload(); await p4.waitForSelector('#v-home:not([hidden])');
  await openNew(p4); await p4.fill('#testId', 'GRID-1'); await p4.fill('#samples', '2');
  await p4.click('#startBtn'); await file4('GRID-1-001_PRE_01_Front.jpg');
  check('shooting: the Grid button sits on the progress bar', await p4.locator('#gridBtn').isVisible() && (await p4.locator('#gridBtn .gridlbl').innerText()) === 'Grid');
  // v0.8.0 layout: Defect (the second most used button) sits beside the shutter. 64 px is the height set in the styles.
  const box4 = sel => p4.locator(sel).boundingBox();
  const dB = await box4('.controls .defect:visible'), sB = await box4('.controls .shutter:visible'), kB = await box4('#skipBtn');
  check('shooting: Defect, shutter and Skip share one row, Defect on the left and at least 64 px tall', dB.x + dB.width <= sB.x && sB.x + sB.width <= kB.x &&
    dB.height >= 64 && dB.y < sB.y + sB.height && dB.y + dB.height > sB.y && kB.y < sB.y + sB.height && kB.y + kB.height > sB.y, JSON.stringify([dB, sB, kB]));
  check('shooting: no saved bar before the first photo', await p4.locator('#lastBar').isHidden());
  await p4.click('#stepName'); await p4.waitForSelector('#v-grid:not([hidden])');
  check('shooting: tapping the tag opens the grid', await p4.locator('#v-grid').isVisible());
  await p4.click('#gridBack'); await file4('GRID-1-001_PRE_01_Front.jpg');
  await p4.click('#moreBtn'); await p4.waitForSelector('#more:not([hidden])');
  await p4.click('#moreHome'); await p4.waitForSelector('#v-home:not([hidden])');
  check('More: All tests goes to the home screen and the test stays open', await p4.locator('#more').isHidden() && (await t4('#openList .tid')) === 'GRID-1');
  await p4.click('#openList .keep'); await file4('GRID-1-001_PRE_01_Front.jpg');
  await p4.setInputFiles('#fileCam', samplePath); await file4('GRID-1-001_PRE_02_Back.jpg');
  check('saved bar: a guided shot shows its name and file, with no Edit or + Photo', (await t4('#lastTitle')) === 'Saved: Front' && (await t4('#lastFile')) === 'GRID-1-001_PRE_01_Front.jpg' &&
    await p4.locator('#lastEdit').isHidden() && await p4.locator('#lastMore').isHidden(), await t4('#lastTitle'));
  await p4.click('#skipBtn'); await file4('GRID-1-002_PRE_01_Front.jpg');
  await p4.setInputFiles('#fileCam', samplePath); await file4('GRID-1-002_PRE_02_Back.jpg');
  await p4.setInputFiles('#fileDefect', samplePath); await p4.waitForSelector('#namer:not([hidden])');
  await p4.locator('#namerPicks .pick', { hasText: 'Crush' }).click();
  await p4.waitForSelector('#namer', { state: 'hidden' });   // v0.8.0: one tap saves
  await openGrid();
  // Done: shots 0 and 2. Needed: 0, 1, 2, 3, 4, 6 = 6. Missing: 1, 3, 4, 6 = 4. One defect photo, in sample 2 PRE.
  check('grid: the summary counts needed shots and defect photos', (await t4('#gridSum')) === '2 of 6 needed shots done, 4 missing. 1 defect photo.', await t4('#gridSum'));
  check('grid: samples down, stage codes across', same(await p4.locator('#gridTable thead th').allInnerTexts(), ['Sample', 'PRE', 'DRP']) &&
    same(await p4.locator('#gridTable tbody th').allInnerTexts(), ['1', '2']));
  check('grid: each box says what is done there', same([await label4(0, 0), await label4(0, 1), await label4(1, 0), await label4(1, 1)], [
    'Sample 1, PRE: 1 of 2 shots done', 'Sample 1, DRP: 0 of 1 shots done', 'Sample 2, PRE: 1 of 2 shots done, 1 defect photo, you are here', 'Sample 2, DRP: 0 of 1 shots done']),
    JSON.stringify([await label4(0, 0), await label4(0, 1), await label4(1, 0), await label4(1, 1)]));
  check('grid: part done, not started and where you are are marked', (await class4(0, 0)) === 'cell part' && (await class4(0, 1)) === 'cell none' && (await class4(1, 0)) === 'cell part now' &&
    (await p4.locator('#gridTable .cell[aria-pressed="true"]').count()) === 1 && (await p4.locator('#gridTable tbody tr').nth(1).locator('.cell').nth(0).getAttribute('aria-pressed')) === 'true');
  check('grid: the open box lists its shots, done and missing', (await t4('#cellTitle')) === 'Sample 2, PRE Before' &&
    same(await p4.locator('#cellShots .tid').allInnerTexts(), ['01 Front', '02 Back']) && same(await p4.locator('#cellShots .tmeta').allInnerTexts(), ['Done', 'Missing']) &&
    (await p4.locator('#cellShots li').nth(1).getAttribute('class')) === 'now');
  check('grid: next missing is the first one after where you are (shot 4: sample 1, DRP 1 Front)', (await t4('#nextMissing')) === 'Next missing shot: Sample 1, DRP 1 Front');
  await p4.screenshot({ path: path.join(OUT, '20-progress-grid.png') });

  // jump out of order: sample 1, PRE, shot 2 Back
  await p4.locator('#gridTable tbody tr').nth(0).locator('.cell').nth(0).click();
  check('grid: tapping a box opens its shots', (await t4('#cellTitle')) === 'Sample 1, PRE Before' && same(await p4.locator('#cellShots .tmeta').allInnerTexts(), ['Done', 'Missing']));
  await p4.locator('#cellShots button', { hasText: '02 Back' }).click(); await file4('GRID-1-001_PRE_02_Back.jpg');
  check('jump: the shooting screen is on the chosen shot', (await t4('#stepCount')) === 'Shot 2 of 2' && (await t4('#stageLine')) === 'Sample 1 of 2 · PRE Before' && (await t4('#stepName')) === 'Back');
  await p4.setInputFiles('#fileCam', samplePath); await file4('GRID-1-002_PRE_01_Front_2.jpg');
  await openGrid();
  // Done: 0, 1, 2. Missing: 3, 4, 6. Now at shot 2, so next missing is 3 (sample 2, PRE 2 Back).
  check('grid: counts move on after the jumped shot (3 of 6 done)', (await t4('#gridSum')) === '3 of 6 needed shots done, 3 missing. 1 defect photo.' &&
    (await t4('#nextMissing')) === 'Next missing shot: Sample 2, PRE 2 Back', await t4('#gridSum'));
  await p4.click('#gridBack'); await file4('GRID-1-002_PRE_01_Front_2.jpg');
  check('grid: Back returns to the same shot', (await t4('#stepName')) === 'Front' && (await t4('#stageLine')) === 'Sample 2 of 2 · PRE Before');
  await openGrid(); await p4.goBack(); await file4('GRID-1-002_PRE_01_Front_2.jpg');
  check('grid: the phone back button returns to the shooting screen', await p4.locator('#v-shoot').isVisible());
  await openGrid(); await p4.click('#nextMissing'); await file4('GRID-1-002_PRE_02_Back.jpg');
  check('grid: Next missing shot goes there', (await t4('#stageLine')) === 'Sample 2 of 2 · PRE Before' && (await t4('#stepName')) === 'Back');

  // 28. a warning before finishing with needed shots missing (never a block)
  await p4.click('#reviewBtn'); await p4.waitForSelector('#v-review:not([hidden])');
  await revMore(p4); await p4.click('#finishTest'); await p4.waitForSelector('#dlg:not([hidden])');
  check('finish: warns and names the missing shots', (await t4('#dlgMsg')) === '3 shots have no photo yet: Sample 2, PRE 2 Back; Sample 1, DRP 1 Front; Sample 2, DRP 1 Front. Finish test GRID-1 anyway? Its photos stay saved.' &&
    (await t4('#dlgOk')) === 'Finish anyway', await t4('#dlgMsg'));
  await p4.click('#dlgCancel');
  check('finish: Cancel keeps the test open', await p4.locator('#v-review').isVisible() && await p4.locator('#keepShooting').evaluate(b => !b.hidden) &&
    (await p4.evaluate(() => JSON.parse(localStorage.getItem('pg.session.v1')).testId)) === 'GRID-1');
  await p4.click('#revBack'); await p4.waitForSelector('#v-shoot:not([hidden])');
  // Take them: put the test back at its first shot (Sample 1, PRE Front, done). Hand order: PRE s1 Front, s1 Back, s2 Front, s2 Back;
  // DRP s1 Front, s2 Front. The first missing from there is Sample 2, PRE Back.
  await p4.evaluate(() => { const s = JSON.parse(localStorage.getItem('pg.session.v1')); s.stepIndex = 0; localStorage.setItem('pg.session.v1', JSON.stringify(s)); });
  await p4.reload(); await p4.waitForSelector('#v-shoot:not([hidden])');
  await p4.click('#reviewBtn'); await p4.waitForSelector('#v-review:not([hidden])');
  await p4.click('#takeMissing'); await p4.waitForSelector('#v-shoot:not([hidden])');
  check('review: Take them goes to the first missing shot (Sample 2, PRE Back)', (await t4('#stageLine')) === 'Sample 2 of 2 · PRE Before' && (await t4('#stepName')) === 'Back' &&
    (await t4('#fileName')) === 'GRID-1-002_PRE_02_Back.jpg', await t4('#fileName'));
  await p4.evaluate(() => { location.hash = ''; }); await p4.waitForSelector('#v-home:not([hidden])');
  // 29. v0.6.0 open tests list (D28): starting another test keeps GRID-1 open, no question asked.
  await openNew(p4); await p4.fill('#testId', 'GRID-2'); await p4.click('#startBtn'); await file4('GRID-2_PRE_01_Front.jpg');
  check('open tests: starting GRID-2 asks nothing and keeps GRID-1 open', await p4.locator('#dlg').isHidden() &&
    (await p4.evaluate(() => JSON.parse(localStorage.getItem('pg.session.v1')).testId)) === 'GRID-2' &&
    same(await p4.evaluate(() => JSON.parse(localStorage.getItem('pg.open.v1')).map(x => [x.testId, x.stepIndex, x.samples])), [['GRID-1', 3, 2]]));
  await p4.evaluate(() => { location.hash = ''; }); await p4.waitForSelector('#v-home:not([hidden])');
  // Hand counts. GRID-1: 3 of 6 needed (see 27), 1 defect, 3/6 = 50 %, at shot index 3 = sample 2, PRE 2 Back.
  // GRID-2: 1 sample, needed PRE Front, PRE Back, DRP Front = 3 (Bottom optional), none done, 0 %.
  check('open tests: both listed, newest first', same(await p4.locator('#openList .tid').allInnerTexts(), ['GRID-2', 'GRID-1']) &&
    same(await p4.locator('#openList .tmeta').allInnerTexts(), ['Grid demo', 'Grid demo, 2 samples']));
  check('open tests: progress line for each', same(await p4.locator('#openList .oline').allInnerTexts(), ['0 of 3 needed shots done, 3 missing.', '3 of 6 needed shots done, 3 missing. 1 defect photo.']),
    JSON.stringify(await p4.locator('#openList .oline').allInnerTexts()));
  check('open tests: bar shows needed shots done (0 % and 50 %)', same(await p4.locator('#openList .obar').evaluateAll(b => b.map(x => [x.getAttribute('aria-valuenow'), x.firstChild.style.width])), [['0', '0%'], ['50', '50%']]));
  const soft4 = await p4.locator('#openList .osoft').allInnerTexts();
  check('open tests: where each test is, and when', soft4[0].startsWith('At stage PRE, shot 1 of 2. Started ') && soft4[1].startsWith('At sample 2 of 2, stage PRE, shot 2 of 2. Last photo '), JSON.stringify(soft4));
  await openNew(p4); await p4.fill('#testId', 'GRID-1');
  check('open tests: typing an open test ID says so', (await t4('#idNote')).includes('Test GRID-1 is already open. With the same guide and samples, Start shooting carries on where you left off.'), await t4('#idNote'));
  await openNew(p4); await p4.fill('#testId', '');
  await p4.click('#newBack'); await p4.waitForSelector('#v-home:not([hidden])');
  await p4.screenshot({ path: path.join(OUT, '21-open-tests.png') });
  check('home: open tests are not repeated under Finished tests', !(await p4.locator('#testList .tid').allInnerTexts()).some(t => t.startsWith('GRID-')));
  await p4.locator('#openList li', { hasText: 'GRID-1' }).locator('.keep').click(); await file4('GRID-1-002_PRE_02_Back.jpg');
  check('open tests: Keep shooting goes back to the same shot; GRID-2 stays open', (await t4('#stageLine')) === 'Sample 2 of 2 · PRE Before' &&
    (await p4.evaluate(() => JSON.parse(localStorage.getItem('pg.session.v1')).testId)) === 'GRID-1' &&
    same(await p4.evaluate(() => JSON.parse(localStorage.getItem('pg.open.v1')).map(x => [x.testId, x.stepIndex])), [['GRID-2', 0]]));
  // take the last 3 needed shots: 3, then 4, skip 5 (optional), then 6
  await p4.setInputFiles('#fileCam', samplePath); await file4('GRID-1-001_DRP_01_Front.jpg');
  await p4.setInputFiles('#fileCam', samplePath); await file4('GRID-1-001_DRP_02_Bottom.jpg');
  await p4.click('#skipBtn'); await file4('GRID-1-002_DRP_01_Front.jpg');
  await p4.setInputFiles('#fileCam', samplePath); await file4('GRID-1-002_DRP_02_Bottom.jpg');
  await openGrid();
  check('grid: all needed shots done, optional ones not needed', (await t4('#gridSum')) === '6 of 6 needed shots done. Nothing missing. 1 defect photo.' &&
    (await t4('#nextMissing')) === 'No needed shots missing' && await p4.locator('#nextMissing').isDisabled() &&
    (await p4.locator('#gridTable .cell.full').count()) === 4, await t4('#gridSum'));
  await p4.locator('#gridTable tbody tr').nth(0).locator('.cell').nth(1).click();
  check('grid: an optional shot with no photo says Optional', same(await p4.locator('#cellShots .tmeta').allInnerTexts(), ['Done', 'Optional']));
  await p4.click('#gridBack'); await file4('GRID-1-002_DRP_02_Bottom.jpg');
  await p4.click('#reviewBtn'); await p4.waitForSelector('#v-review:not([hidden])');
  await revMore(p4); await p4.click('#finishTest'); await p4.waitForSelector('#v-home:not([hidden])');
  check('finish: nothing missing, so no warning', await p4.locator('#dlg').isHidden() && (await t4('#homeStatus')) === 'Test GRID-1 is finished. Its photos are under Finished tests.');
  check('open tests: a finished test leaves the list, the other stays', same(await p4.locator('#openList .tid').allInnerTexts(), ['GRID-2']));
  await p4.click('#openList .fin'); await p4.waitForSelector('#dlg:not([hidden])');
  check('open tests: Finish on the list warns with that test\'s missing shots', (await t4('#dlgMsg')) === '3 shots have no photo yet: PRE 1 Front; PRE 2 Back; DRP 1 Front. Finish test GRID-2 anyway? Its photos stay saved.', await t4('#dlgMsg'));
  await p4.click('#dlgCancel');
  check('open tests: Cancel keeps it listed', same(await p4.locator('#openList .tid').allInnerTexts(), ['GRID-2']));
  await p4.click('#openList .fin'); await p4.waitForSelector('#dlg:not([hidden])'); await p4.click('#dlgOk');
  await p4.waitForFunction(() => document.getElementById('openTests').hidden);
  check('open tests: finishing the last one hides the list and clears both stores', (await t4('#homeStatus')) === 'Test GRID-2 is finished. Its photos are under Finished tests.' &&
    (await p4.evaluate(() => [localStorage.getItem('pg.session.v1'), localStorage.getItem('pg.open.v1')])).every(v => v === null));

  // 30. open-test summary maths, worked out by hand
  const os = await p4.evaluate(() => {
    const g = window.photoGuide, at = (d, h, m) => new Date(2026, 11, d, h, m, 0).getTime();
    const a = { testId: 'S-1', guide: { id: 'x', name: 'x', steps: ['# PRE Before', 'Front', 'Back', '* Top', '# DRP After drops', 'Front'], format: 2 }, samples: 3, stepIndex: 4, startedAt: at(10, 8, 0) };
    const ph = (sampleNo, stageCode, stepNo, stepName, h, extra) => Object.assign({ testId: 'S-1', sampleNo, stageCode, stepNo, stepName, shot: 1, takenAt: at(12, h, 0) }, extra || {});
    const la = [ph(1, 'PRE', 1, 'Front', 9), ph(1, 'PRE', 2, 'Back', 9), ph(1, 'PRE', 2, 'Back', 10, { shot: 2 }), ph(2, 'PRE', 3, 'Top', 10), ph(3, 'DRP', 1, 'Front', 11),
      ph(1, 'PRE', 500 + 1, 'Crush', 11, { defectNo: 1 }), ph(null, '', 1001, 'Photo', 14, { freeNo: 1 })];
    const b = { testId: 'S-2', guide: { id: 'y', name: 'y', steps: ['A', 'B', 'C'] }, stepIndex: 2, startedAt: at(11, 7, 0) };
    const lb = [{ testId: 'S-2', stepNo: 1, stepName: 'A', shot: 1, takenAt: at(12, 9, 5) }, { testId: 'S-2', stepNo: 2, stepName: 'B', shot: 1, takenAt: at(12, 8, 30) }];
    const c = { testId: 'S-3', free: true, guide: { id: 'free', name: 'n', steps: [] }, stepIndex: 0, startedAt: at(10, 8, 0) };
    return [g.openSummary(a, la), g.openSummary(b, lb), g.openSummary(c, []), g.openSummary(c, [{ testId: 'S-3', freeNo: 1, takenAt: at(12, 16, 45) }])];
  });
  // S-1: needed per sample PRE Front, PRE Back, DRP Front = 3, x 3 samples = 9. Done: s1 Front, s1 Back (2 photos count once), s3 DRP Front = 3.
  //      Top is optional, the defect and the free photo are not shots. 3/9 = 33.3 % -> 33. stepIndex 4: PRE has 3 shots x 3 samples = 0..8, index 4 = sample 2, shot 2.
  //      Last photo: the free one at 14:00 still counts as the latest activity.
  check('open maths: 3 samples, optional and repeat photos counted once, 33 %', same(os[0], { text: '3 of 9 needed shots done, 6 missing. 1 defect photo.', pct: 33, when: 'At sample 2 of 3, stage PRE, shot 2 of 3. Last photo 2026-12-12 14:00.' }), JSON.stringify(os[0]));
  // S-2: old guide, 2 of 3 = 66.7 % -> 67. Latest photo 09:05, not the last in the list.
  check('open maths: v0.2.0 test, 2 of 3 rounds to 67 %, latest photo time', same(os[1], { text: '2 of 3 needed shots done, 1 missing.', pct: 67, when: 'At shot 3 of 3. Last photo 2026-12-12 09:05.' }), JSON.stringify(os[1]));
  check('open maths: no-guide test with no photos shows when it started', same(os[2], { text: 'No photos yet.', pct: null, when: 'Started 2026-12-10 08:00.' }), JSON.stringify(os[2]));
  check('open maths: no-guide test counts named photos', same(os[3], { text: '1 named photo so far.', pct: null, when: 'Last photo 2026-12-12 16:45.' }), JSON.stringify(os[3]));
  await ctx4.close();

  // 31. stored data: a v0.5.0 phone has only pg.session.v1 (covered by 18 and 24). A damaged pg.open.v1 keeps what is valid.
  const ctx5 = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, permissions: ['camera'] });
  const p5 = await ctx5.newPage();
  p5.on('pageerror', e => problems.push('pageerror (5): ' + e.message));
  p5.on('console', m => { if (m.type() === 'error') problems.push('console (5): ' + m.text()); });
  const t5 = sel => p5.locator(sel).innerText();
  await p5.goto(BASE); await p5.waitForSelector('#v-home:not([hidden])');
  await p5.evaluate(() => {
    const guide = { id: 'g-o', name: 'Open demo', steps: ['# PRE Before', 'Front', 'Back'], format: 2 };
    localStorage.setItem('pg.guides.v1', JSON.stringify([guide]));
    localStorage.setItem('pg.mode.v1', JSON.stringify('app'));
    localStorage.setItem('pg.session.v1', JSON.stringify({ testId: 'TEST-A', guide, samples: 1, stepIndex: 1, startedAt: 1765500000000 }));
    localStorage.setItem('pg.open.v1', JSON.stringify([
      { testId: 'TEST-B', free: true, guide: { id: 'free', name: 'Named photos (no guide)', steps: [] }, stepIndex: 0, startedAt: 1765600000000 },
      'junk',
      { testId: 'TEST-A', guide, samples: 1, stepIndex: 0, startedAt: 1 },           // same ID as the test on screen: left out
      { testId: 'TEST-C', guide: { id: 'g-c', name: 'C', steps: ['A'] }, stepIndex: 9 } // shot 10 of a 1-shot guide: left out
    ]));
  });
  await p5.reload(); await p5.waitForSelector('#v-home:not([hidden])');
  // startedAt 1765600000000 (TEST-B) is later than 1765500000000 (TEST-A), and neither has photos, so B is first.
  check('stored data: valid open tests listed, damaged and repeated ones left out', same(await p5.locator('#openList .tid').allInnerTexts(), ['TEST-B', 'TEST-A']) &&
    same(await p5.locator('#openList .oline').allInnerTexts(), ['No photos yet.', '0 of 2 needed shots done, 2 missing.']) && (await p5.locator('#openList .obar').count()) === 1,
    JSON.stringify(await p5.locator('#openList .tid').allInnerTexts()));
  // Start TEST-A again with the same guide and 1 sample: it carries on at shot 2, not shot 1.
  await openNew(p5); await p5.fill('#testId', 'TEST-A'); await p5.click('#startBtn');
  await p5.waitForFunction(() => document.getElementById('fileName').textContent === 'TEST-A_PRE_02_Back.jpg');
  check('stored data: starting an open test again with the same guide carries on where it was', (await t5('#stepCount')) === 'Shot 2 of 2');
  await p5.evaluate(() => { location.hash = ''; }); await p5.waitForSelector('#v-home:not([hidden])');
  await p5.locator('#openList li', { hasText: 'TEST-B' }).locator('.keep').click(); await p5.waitForSelector('#v-shoot:not([hidden])');
  check('stored data: switching saves only valid entries, nothing else changed', (await p5.evaluate(() => JSON.parse(localStorage.getItem('pg.session.v1')).testId)) === 'TEST-B' &&
    same(await p5.evaluate(() => JSON.parse(localStorage.getItem('pg.open.v1')).map(x => [x.testId, x.stepIndex, x.startedAt])), [['TEST-A', 1, 1765500000000]]));
  await ctx5.close();

  // ======== v0.10.0: share guides as a file (item 6, D35). Fresh browser storage, clock fixed at 12 Dec 2026 09:30.
  const ctx6 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['camera'] });
  const p6 = await ctx6.newPage();
  p6.on('pageerror', e => problems.push('pageerror (6): ' + e.message));
  p6.on('console', m => { if (m.type() === 'error') problems.push('console (6): ' + m.text()); });
  const t6 = sel => p6.locator(sel).innerText();
  await p6.clock.setFixedTime(new Date(2026, 11, 12, 9, 30, 0));
  await p6.goto(BASE); await p6.waitForSelector('#v-home:not([hidden])');
  const seeded = [
    { id: 'g-drop', name: 'Drop test', steps: ['# PRE Before', 'Front', '* Top', '# DRP After drops', 'Front'], format: 2 },
    { id: 'g-old', name: 'Old guide', steps: ['# Label', 'Front', '* Top'] }
  ];
  await p6.evaluate(g => localStorage.setItem('pg.guides.v1', JSON.stringify(g)), seeded);
  await p6.reload(); await p6.waitForSelector('#v-home:not([hidden])');
  await p6.click('#setupBtn'); await p6.waitForSelector('#v-setup:not([hidden])');
  const fileOf = async (pg, click) => { const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click(click)]); const f = path.join(OUT, dl.suggestedFilename()); await dl.saveAs(f); return { name: dl.suggestedFilename(), text: fs.readFileSync(f, 'utf8') }; };
  const all = await fileOf(p6, '#gShareAll');
  // Written by hand: heading, then each guide's marker and its lines; the old guide (no format) is marked OLD.
  const allText = 'Photo Guide guides file. Made with Photo Guide v0.18.0 on 2026-12-12 09:30. Created by Brent.\r\n' +
    'To use it: open Photo Guide, tap Setup, then Add guides from a file.\r\n\r\n' +
    '=== GUIDE: Drop test\r\n# PRE Before\r\nFront\r\n* Top\r\n# DRP After drops\r\nFront\r\n\r\n' +
    '=== GUIDE, OLD: Old guide\r\n# Label\r\nFront\r\n* Top\r\n';
  check('share: all guides go in one dated text file', all.name === 'guides_2026-12-12.txt' && all.text === allText, all.name + ' ' + JSON.stringify(all.text));
  check('share: says where the file went (no share sheet on this test browser)', (await t6('#gsStatus')) === 'Saved guides_2026-12-12.txt to Downloads. Send it from there.', await t6('#gsStatus'));
  await p6.screenshot({ path: path.join(OUT, '30-setup-share-guides.png'), fullPage: true });
  await p6.locator('#guideList .gitem', { hasText: 'Drop test' }).click(); await p6.waitForSelector('#v-guides:not([hidden])');
  const one = await fileOf(p6, '#gShare');
  check('share: one guide from the editor, named after the guide', one.name === 'guide_Drop-test.txt' &&
    one.text === 'Photo Guide guides file. Made with Photo Guide v0.18.0 on 2026-12-12 09:30. Created by Brent.\r\nTo use it: open Photo Guide, tap Setup, then Add guides from a file.\r\n\r\n=== GUIDE: Drop test\r\n# PRE Before\r\nFront\r\n* Top\r\n# DRP After drops\r\nFront\r\n', JSON.stringify(one));
  await p6.fill('#gSteps', '# PRE Before\nFront');
  let dlNow = false; p6.once('download', () => { dlNow = true; });
  await p6.click('#gShare'); await p6.waitForTimeout(300);
  check('share: unsaved changes are not shared, it asks to save first', !dlNow && (await t6('#gStatus')) === 'Save your changes first, then share. Sharing sends the saved guide.');
    await p6.fill('#gSteps', '# PRE Before\nFront\n* Top\n# DRP After drops\nFront');
  await p6.click('#gBack'); await p6.waitForSelector('#v-setup:not([hidden])');
  await p6.click('#gNew'); await p6.waitForSelector('#v-guides:not([hidden])');
  check('share: a new, unsaved guide has no Share button', await p6.locator('#gShare').isHidden());
  await p6.click('#gBack'); await p6.waitForSelector('#v-setup:not([hidden])');
  check('share: sharing changes nothing stored', (await p6.evaluate(() => localStorage.getItem('pg.guides.v1'))) === JSON.stringify(seeded));
  await ctx6.close();

  // Another phone: starts with only the starter guide and adds the shared file.
  const ctx7 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['camera'] });
  const p7 = await ctx7.newPage();
  p7.on('pageerror', e => problems.push('pageerror (7): ' + e.message));
  p7.on('console', m => { if (m.type() === 'error') problems.push('console (7): ' + m.text()); });
  const t7 = sel => p7.locator(sel).innerText();
  const stored7 = () => p7.evaluate(() => localStorage.getItem('pg.guides.v1'));
  await p7.goto(BASE); await p7.waitForSelector('#v-home:not([hidden])');
  await p7.click('#setupBtn'); await p7.waitForSelector('#v-setup:not([hidden])');
  const addFile = async (name, text) => { await p7.setInputFiles('#gFile', { name, mimeType: 'text/plain', buffer: Buffer.from(text, 'utf8') }); };
  await addFile('guides_2026-12-12.txt', allText); await p7.waitForSelector('#v-import:not([hidden])');
  // Drop test: 2 stages, shots Front, Top (optional), Front = 3 shots, 1 optional. Old guide: every line a shot = 3 shots.
  check('add: every guide in the file is shown before anything is added', same(await p7.locator('#iList h2').allInnerTexts(), ['Drop test', 'Old guide']) &&
    same(await p7.locator('#iList .imeta').allInnerTexts(), ['2 stages, 3 shots (1 optional). Will be added.', '3 shots. Will be added.']) &&
    (await t7('#iAdd')) === 'Add 2 guides' && (await t7('#iFrom')) === 'From guides_2026-12-12.txt: 2 guides. Check them below. Nothing is added until you tap the button at the bottom.',
    JSON.stringify(await p7.locator('#iList .imeta').allInnerTexts()));
  check('add: the preview shows stage codes and numbered shots', same(await p7.locator('#iList .icard').nth(0).locator('.pcode').allInnerTexts(), ['PRE', 'DRP']) &&
    same(await p7.locator('#iList .icard').nth(1).locator('.pshots li').allInnerTexts(), ['01\n# Label', '02\nFront', '03\n* Top']));
  check('add: an old guide keeps reading every line as a shot, and says so', (await p7.locator('#iList .icard').nth(1).locator('.inote').innerText()).startsWith('Saved before stages existed'));
  check('add: nothing is stored while the file is shown', (await stored7()) === null);
  await p7.screenshot({ path: path.join(OUT, '31-add-guides-from-file.png'), fullPage: true });
  await p7.click('#iAdd'); await p7.waitForSelector('#v-setup:not([hidden])');
  check('add: says what was added', (await t7('#gsStatus')) === 'Added 2 guides: Drop test, Old guide.', await t7('#gsStatus'));
  const after7 = JSON.parse(await stored7());
  check('add: guides arrive exactly as shared; the old one keeps its old reading (no format)', after7.length === 3 && after7[0].id === 'starter-pallet' &&
    same(after7.slice(1).map(g => [g.name, g.steps, 'format' in g ? g.format : 'none']), [['Drop test', seeded[0].steps, 2], ['Old guide', seeded[1].steps, 'none']]) &&
    new Set(after7.map(g => g.id)).size === 3, JSON.stringify(after7));
  check('add: the new guides are listed in Setup and on New test', same(await p7.locator('#guideList .gmeta').allInnerTexts(), ['13 shots', '2 stages, 3 shots: PRE, DRP', '3 shots']), JSON.stringify(await p7.locator('#guideList .gmeta').allInnerTexts()));
  // The same file again: both already there with the same shots.
  await addFile('guides_2026-12-12.txt', allText); await p7.waitForSelector('#v-import:not([hidden])');
  check('add: the same guides twice are not added again', same(await p7.locator('#iList .inote').allInnerTexts(), ['Not added: you already have this guide, with the same shots.', 'Not added: you already have this guide, with the same shots.']) &&
    (await t7('#iAdd')) === 'Nothing to add' && await p7.locator('#iAdd').isDisabled(), JSON.stringify(await p7.locator('#iList .inote').allInnerTexts()));
  await p7.click('#iBack'); await p7.waitForSelector('#v-setup:not([hidden])');
  check('add: Back adds nothing and says so', (await t7('#gsStatus')) === 'Nothing was added.' && (await stored7()) === JSON.stringify(after7));
  // A hand-made file: a name clash, a name with HTML, a stage with no shots, and a guide with no name.
  await addFile('mixed.txt', 'notes at the top are ignored\n=== GUIDE: Drop test\nFront\nBack\n=== guide: <img src=x onerror="window.__xss2=1">\nShot A\n=== GUIDE: Broken\n# PRE Before\n=== GUIDE:\nFront\n');
  await p7.waitForSelector('#v-import:not([hidden])');
  check('add: a clash keeps yours and adds theirs as "(2)"; broken ones are not added', same(await p7.locator('#iList h2').allInnerTexts(), ['Drop test (2)', '<img src=x onerror="window.__xss2=1">', 'Broken', '(no name)']) &&
    same(await p7.locator('#iList .inote').allInnerTexts(), [
      'You already have a guide called "Drop test" with different shots. Yours is not changed; this one is added as "Drop test (2)".',
      // Broken has a stage with no shots and no shots at all: the editor gives both messages for the same lines.
      'Not added: Stage PRE Before has no shots. Add at least one under it. Add at least one shot.',
      'Not added: this guide has no name after "=== GUIDE:".']) && (await t7('#iAdd')) === 'Add 2 guides',
    JSON.stringify(await p7.locator('#iList .inote').allInnerTexts()));
  check('add: file text is shown as text, never run as HTML', (await p7.locator('#iList img').count()) === 0 && (await p7.evaluate(() => window.__xss2)) === undefined);
  await p7.click('#iAdd'); await p7.waitForSelector('#v-setup:not([hidden])');
  const after7b = JSON.parse(await stored7());
  check('add: your own guide is unchanged after a clash', same(after7b.slice(0, 3), after7) && same(after7b.slice(3).map(g => [g.name, g.steps, g.format]), [['Drop test (2)', ['Front', 'Back'], 2], ['<img src=x onerror="window.__xss2=1">', ['Shot A'], 2]]), JSON.stringify(after7b.slice(3)));
  // A text file typed in Notepad, with no marker: one guide named after the file. Back adds nothing.
  await addFile('Box check.txt', '﻿Front\r\n\r\n* Back\r\n'); await p7.waitForSelector('#v-import:not([hidden])');
  check('add: a plain list of shots is one guide named after the file, and says so', same(await p7.locator('#iList h2').allInnerTexts(), ['Box check']) &&
    (await t7('#iList .imeta')) === '2 shots (1 optional). Will be added.' && (await t7('#iList .inote')).startsWith('The file has no guide name in it'));
  await p7.click('#iBack'); await p7.waitForSelector('#v-setup:not([hidden])');
  check('add: nothing stored after Back', (await stored7()) === JSON.stringify(after7b));
  await addFile('photo.txt', 'abc\u0000def'); await p7.waitForFunction(() => document.getElementById('gsStatus').textContent.startsWith('Not read'));
  check('add: a file that is not text is refused with a reason', (await t7('#gsStatus')) === 'Not read: photo.txt is not a text file.' && await p7.locator('#v-setup').isVisible());
  await addFile('empty.txt', '\n  \n'); await p7.waitForFunction(() => document.getElementById('gsStatus').textContent.includes('empty.txt'));
  check('add: an empty file is refused with a reason', (await t7('#gsStatus')) === 'Not read: empty.txt has no guides or shots in it.');
  await p7.setInputFiles('#gFile', { name: 'big.txt', mimeType: 'text/plain', buffer: Buffer.alloc(256 * 1024 + 1, 65) });
  await p7.waitForFunction(() => document.getElementById('gsStatus').textContent.includes('big.txt'));
  check('add: a file over 256 KB is refused', (await t7('#gsStatus')) === 'Not read: big.txt is larger than a guides file can be (256 KB).' && (await stored7()) === JSON.stringify(after7b));
  await ctx7.close();

  // ======== v0.11.0: safety fixes from the 12 Dec audit (F2). Fresh browser storage. Expected values written by hand.
  const ctx8 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['camera'] });
  const p8 = await ctx8.newPage();
  p8.on('pageerror', e => problems.push('pageerror (8): ' + e.message));
  p8.on('console', m => { if (m.type() === 'error') problems.push('console (8): ' + m.text()); });
  const t8 = sel => p8.locator(sel).innerText();
  const ls8 = k => p8.evaluate(key => localStorage.getItem(key), k);
  const home8 = async () => { await p8.evaluate(() => { location.hash = ''; }); await p8.waitForSelector('#v-home:not([hidden])'); };
  const file8 = name => p8.waitForFunction(n => document.getElementById('fileName').textContent === n, name);
  await p8.goto(BASE); await p8.waitForSelector('#v-home:not([hidden])');

  // A1. one damaged saved guide no longer hides the others; damaged ones are set aside, never deleted
  const gA = { id: 'gA', name: 'Guide A', steps: ['Front', 'Back', 'Top'] };                        // saved before v0.3.0 (no format): still valid
  const gB = { id: 'gB', name: 'Guide B', steps: ['# PRE Before', 'Front', 'Back'], format: 2 };
  const bad1 = { id: 'gX', name: 5, steps: 'Front' };
  await p8.evaluate(l => { localStorage.setItem('pg.guides.v1', JSON.stringify(l)); localStorage.setItem('pg.mode.v1', JSON.stringify('app')); }, [gA, bad1, gB, null]);
  await p8.reload(); await p8.waitForSelector('#v-home:not([hidden])');
  const aside2 = '2 saved guides could not be read, so they were set aside on this phone (not deleted). The other guides are all here.';
  check('damaged guide: home says how many were set aside', (await t8('#homeStatus')) === aside2, await t8('#homeStatus'));
  await p8.click('#setupBtn'); await p8.waitForSelector('#v-setup:not([hidden])');
  check('damaged guide: the valid guides are all listed, in their order', same(await p8.locator('#guideList .gname').allInnerTexts(), ['Guide A', 'Guide B']) && (await t8('#gsStatus')) === aside2,
    JSON.stringify(await p8.locator('#guideList .gname').allInnerTexts()));
  check('damaged guide: the saved list now holds only the valid guides, unchanged', (await ls8('pg.guides.v1')) === JSON.stringify([gA, gB]));
  const aside8 = async () => JSON.parse(await ls8('pg.guides.aside.v1'));
  let as8 = await aside8();
  check('damaged guide: both damaged entries are kept as they were, set aside', same(as8.map(x => x.item), [bad1, null]) && as8.every(x => typeof x.setAsideAt === 'number'), JSON.stringify(as8));
  await p8.evaluate(() => { history.replaceState(null, '', location.pathname); }); await p8.reload(); await p8.waitForSelector('#v-home:not([hidden])');
  check('damaged guide: opening again sets nothing aside twice and says nothing', (await aside8()).length === 2 && (await t8('#homeStatus')) === '');
  await p8.evaluate(() => localStorage.setItem('pg.guides.v1', '[{"id":'));   // a list that cannot be read at all
  await p8.reload(); await p8.waitForSelector('#v-home:not([hidden])');
  as8 = await aside8();
  check('damaged guide: an unreadable list is kept whole as text, and the starter guide is offered',
    as8.length === 3 && as8[2].item === '[{"id":' && (await ls8('pg.guides.v1')) === '[]' &&
    (await t8('#homeStatus')) === '1 saved guide could not be read, so it was set aside on this phone (not deleted). The other guides are all here.', JSON.stringify(as8[2]));
  await p8.evaluate(l => localStorage.setItem('pg.guides.v1', JSON.stringify(l)), [gA, gB]);
  await p8.reload(); await p8.waitForSelector('#v-home:not([hidden])');

  // A2. starting an open test with another guide asks first (Brent's "Proceed" on the audit recommendation)
  await openNew(p8); await p8.fill('#testId', 'R-1'); await p8.selectOption('#guideSel', 'gA'); await p8.click('#startBtn'); await file8('R-1_01_Front.jpg');
  await p8.setInputFiles('#fileCam', samplePath); await file8('R-1_02_Back.jpg');
  await home8(); await openNew(p8); await p8.fill('#testId', 'R-1'); await p8.selectOption('#guideSel', 'gB'); await p8.click('#startBtn');
  await p8.waitForSelector('#dlg:not([hidden])');
  check('restart: asks before starting an open test again with another guide',
    (await t8('#dlgMsg')) === 'Test R-1 is already open with the guide "Guide A", at shot 2 of 3. Start it again at the first shot with the guide "Guide B"? Its photos stay saved.' &&
    (await t8('#dlgOk')) === 'Start again', await t8('#dlgMsg'));
  await p8.screenshot({ path: path.join(OUT, '32-restart-question.png') });
  await p8.click('#dlgCancel');
  check('restart: Cancel changes nothing and says so', await p8.locator('#v-new').isVisible() && (await t8('#idNote')) === 'Nothing changed. Test R-1 is still open where it was.' &&
    same(await p8.evaluate(() => { const s = JSON.parse(localStorage.getItem('pg.session.v1')); return [s.testId, s.guide.id, s.stepIndex]; }), ['R-1', 'gA', 1]));
  await p8.fill('#samples', '2'); await p8.selectOption('#guideSel', 'gA'); await p8.click('#startBtn'); await p8.waitForSelector('#dlg:not([hidden])');
  check('restart: a different sample count asks too', (await t8('#dlgMsg')) === 'Test R-1 is already open with the guide "Guide A", at shot 2 of 3. Start it again at the first shot with the guide "Guide A" and 2 samples? Its photos stay saved.', await t8('#dlgMsg'));
  await p8.click('#dlgCancel'); await p8.fill('#samples', '1'); await p8.selectOption('#guideSel', 'gB'); await p8.click('#startBtn');
  await p8.waitForSelector('#dlg:not([hidden])'); await p8.click('#dlgOk'); await file8('R-1_PRE_01_Front.jpg');
  check('restart: OK starts again at the first shot with the new guide; the photo stays',
    same(await p8.evaluate(() => { const s = JSON.parse(localStorage.getItem('pg.session.v1')); return [s.guide.id, s.stepIndex]; }), ['gB', 0]) &&
    (await p8.evaluate(() => window.photoGuide && 1)) === 1);

  // v0.18.0. Copy a test's setup: the New test screen offers earlier tests; picking one fills the guide and samples.
  await home8(); await openNew(p8);
  check('copy setup: the New test screen lists the open test with its guide', same(await p8.locator('#copySel option').allInnerTexts(), ['None, set it up by hand', 'R-1: Guide B']) && await p8.locator('#copyBox').isVisible(),
    JSON.stringify(await p8.locator('#copySel option').allInnerTexts()));
  await p8.selectOption('#guideSel', 'gA'); await p8.selectOption('#copySel', 'R-1');
  check('copy setup: picking it sets the guide and samples and says what to do next, with the test ID still empty',
    (await p8.inputValue('#guideSel')) === 'gB' && (await p8.inputValue('#samples')) === '1' && (await p8.inputValue('#testId')) === '' &&
    (await t8('#copyNote')) === 'Copied from R-1. Type the new test ID.', await t8('#copyNote'));
  // Two samples: a made-up open test, put in the saved list and loaded again
  await p8.evaluate(g => localStorage.setItem('pg.open.v1', JSON.stringify([{ testId: 'Z-9', guide: g, samples: 2, stepIndex: 0, startedAt: 1790000000000 }])), gA);
  await p8.evaluate(() => { history.replaceState(null, '', location.pathname); }); await p8.reload(); await p8.waitForSelector('#v-home:not([hidden])'); await openNew(p8);
  check('copy setup: an open test with 2 samples is listed with them', same(await p8.locator('#copySel option').allInnerTexts(), ['None, set it up by hand', 'R-1: Guide B', 'Z-9: Guide A, 2 samples']), JSON.stringify(await p8.locator('#copySel option').allInnerTexts()));
  await p8.selectOption('#copySel', 'Z-9');
  check('copy setup: it copies Guide A and 2 samples', (await p8.inputValue('#guideSel')) === 'gA' && (await p8.inputValue('#samples')) === '2');
  await p8.fill('#testId', 'Z-10');
  check('copy setup: the note shows the new test ID with the copied guide', (await t8('#idNote')).startsWith('Files are named Z-10-001_01_Front.jpg and grouped under Z-10, with a folder for each sample (Z-10-001 to Z-10-002).'), await t8('#idNote'));
  await p8.screenshot({ path: path.join(OUT, '33-copy-setup.png') });
  await p8.evaluate(() => { localStorage.removeItem('pg.open.v1'); history.replaceState(null, '', location.pathname); });
  await p8.reload(); await p8.waitForSelector('#v-home:not([hidden])');
  // From the review screen: More, Copy this setup
  await p8.locator('#openList li[data-test="R-1"] button.rev').click(); await p8.waitForSelector('#v-review:not([hidden])');
  await revMore(p8); await p8.click('#copySetup'); await p8.waitForSelector('#v-new:not([hidden])');
  check('copy setup: from Review it opens New test with the setup already copied', (await p8.inputValue('#copySel')) === 'R-1' && (await p8.inputValue('#guideSel')) === 'gB' &&
    (await t8('#copyNote')) === 'Copied from R-1. Type the new test ID.');
  await home8();

  // A4. leaving the camera while a photo is being stored: kept under its test, no error, the guide moves on
  await p8.evaluate(() => { const o = window.createImageBitmap; window.createImageBitmap = (...a) => new Promise(r => setTimeout(r, 800)).then(() => o(...a)); });
  await p8.setInputFiles('#fileCam', samplePath);
  await p8.evaluate(() => { location.hash = ''; });
  await p8.waitForFunction(() => document.getElementById('homeStatus').textContent.startsWith('Saved '));
  check('leaving while saving: the photo is stored and home says where', (await t8('#homeStatus')) === 'Saved R-1_PRE_01_Front.jpg to test R-1 while leaving the camera.', await t8('#homeStatus'));
  check('leaving while saving: the guide moved on to shot 2, as on the camera screen', (await p8.evaluate(() => JSON.parse(localStorage.getItem('pg.session.v1')).stepIndex)) === 1);
  await p8.reload(); await p8.waitForSelector('#v-home:not([hidden])');

  // A6. deleting a whole test takes its named defects off the "most used" counts. Before: Crush used 3 times, Tear once.
  await p8.evaluate(() => localStorage.setItem('pg.defects.v1', JSON.stringify({ names: ['Crush', 'Deformation', 'Puncture', 'Tear', 'Scuff', 'Opening', 'Shift', 'Product damage'], uses: { crush: 3, tear: 1 } })));
  await p8.reload(); await p8.waitForSelector('#v-home:not([hidden])');
  await openNew(p8); await p8.fill('#testId', 'DEL-1'); await p8.selectOption('#guideSel', 'gB'); await p8.click('#startBtn'); await file8('DEL-1_PRE_01_Front.jpg');
  const pick8 = async name => { await p8.waitForSelector('#namer:not([hidden])'); await p8.locator('#namerPicks .pick', { hasText: name }).click(); await p8.waitForSelector('#namer', { state: 'hidden' }); };
  await p8.setInputFiles('#fileDefect', samplePath); await pick8('Crush');
  await p8.click('#lastMore'); await p8.setInputFiles('#fileCam', samplePath);
  await p8.waitForFunction(() => document.getElementById('lastFile').textContent === 'DEL-1_PRE_D01_Crush_2.jpg');
  await p8.setInputFiles('#fileDefect', samplePath); await pick8('Crush');
  const uses8 = () => p8.evaluate(() => JSON.parse(localStorage.getItem('pg.defects.v1')).uses);
  check('defect counts: two named Crush defects count twice (photo 2 of one does not)', same(await uses8(), { crush: 5, tear: 1 }), JSON.stringify(await uses8()));
  await p8.click('#reviewBtn'); await p8.waitForSelector('#v-review:not([hidden])');
  await revMore(p8); await p8.click('#deleteTest'); await p8.waitForSelector('#dlg:not([hidden])'); await p8.click('#dlgOk'); await p8.waitForSelector('#v-home:not([hidden])');
  check('defect counts: deleting the test puts them back to 3 and 1', same(await uses8(), { crush: 3, tear: 1 }), JSON.stringify(await uses8()));

  // A5. text that a spreadsheet would read as a formula gets an apostrophe in the photo log; the file name is unchanged
  const gF = { id: 'gF', name: '+Guide F', steps: ['=SUM(A1)'], format: 2 };
  await p8.evaluate(l => localStorage.setItem('pg.guides.v1', JSON.stringify(l)), [gA, gB, gF]);
  await p8.reload(); await p8.waitForSelector('#v-home:not([hidden])');
  await openNew(p8); await p8.fill('#testId', 'F-1'); await p8.selectOption('#guideSel', 'gF'); await p8.click('#startBtn'); await file8('F-1_01_SUMA1.jpg');
  await p8.setInputFiles('#fileCam', samplePath); await p8.waitForSelector('#v-review:not([hidden])');
  const [dl8] = await Promise.all([p8.waitForEvent('download'), p8.click('#saveZip')]);
  const zip8 = path.join(OUT, 'formula-' + dl8.suggestedFilename()); await dl8.saveAs(zip8);
  const z8 = JSON.parse(execFileSync('python3', ['-I', path.join(ROOT, 'tests', 'verify_zip.py'), zip8], { encoding: 'utf8' }));
  const csv8 = z8.csv.replace(/^﻿/, '').trim().split('\r\n');
  check('photo log: =SUM(A1) and +Guide F get an apostrophe; test ID, numbers and file name unchanged',
    z8.bad === null && same(z8.names, ['F-1/F-1_01_SUMA1.jpg', 'F-1/F-1_photo-log.csv']) &&
    csv8[1].startsWith('"F-1","","\'+Guide F","","","1","\'=SUM(A1)","1","F-1_01_SUMA1.jpg",') &&
    csv8[1].includes('"phone camera","1600","1200","' + fs.statSync(samplePath).size + '","","Photo Guide v0.18.0, created by Brent"'), csv8[1]);

  // A10. a photo renamed after a folder save: saving again says the old file was left in the folder
  await p8.evaluate(() => { window.showDirectoryPicker = async () => navigator.storage.getDirectory(); });
  await home8(); await openNew(p8); await p8.fill('#testId', 'RN-1'); await p8.selectOption('#guideSel', 'gB'); await p8.click('#startBtn'); await file8('RN-1_PRE_01_Front.jpg');
  await p8.setInputFiles('#fileDefect', samplePath); await pick8('Tear');
  await p8.click('#reviewBtn'); await p8.waitForSelector('#v-review:not([hidden])');
  await p8.click('#saveFolder'); await p8.waitForFunction(() => document.getElementById('revStatus').textContent.startsWith('Saved 1 photo'));
  check('folder: first save has no note about older files', (await t8('#revStatus')) === 'Saved 1 photo and a photo log to ' + (await p8.evaluate(async () => (await navigator.storage.getDirectory()).name)) + '/RN-1.', await t8('#revStatus'));
  await openPhoto(p8, 0); await p8.click('#psName'); await p8.waitForSelector('#namer:not([hidden])');
  await p8.fill('#namerName', 'Crush'); await p8.click('#namerSave'); await p8.waitForSelector('#namer', { state: 'hidden' });
  await p8.click('#saveFolder'); await p8.waitForSelector('#dlg:not([hidden])'); await p8.click('#dlgOk');
  await p8.waitForFunction(() => document.getElementById('revStatus').textContent.includes('older photo file'));
  check('folder: saving again after a rename says the old file was left as it is', (await t8('#revStatus')).endsWith('/RN-1. 1 older photo file in that folder is not in this save, for example a photo saved before it was renamed. It was left as it is.'), await t8('#revStatus'));
  const rn8 = await p8.evaluate(async () => { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('RN-1'); const out = []; for await (const n of d.keys()) out.push(n); return out.sort(); });
  check('folder: both files are there; nothing was renamed or deleted', same(rn8, ['RN-1_PRE_D01_Crush.jpg', 'RN-1_PRE_D01_Tear.jpg', 'RN-1_photo-log.csv']), JSON.stringify(rn8));

  // A9. single previews are released when replaced: after 6 photos the camera-app thumbnail holds one preview, not 6
  await home8(); await openNew(p8); await p8.fill('#testId', 'TH-1'); await p8.selectOption('#guideSel', 'gA'); await p8.click('#startBtn'); await file8('TH-1_01_Front.jpg');
  await p8.evaluate(() => {
    window.__live = new Set();
    const c = URL.createObjectURL.bind(URL), r = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = b => { const u = c(b); window.__live.add(u); return u; };
    URL.revokeObjectURL = u => { window.__live.delete(u); r(u); };
  });
  // Each photo moves the guide on to Back, so Back a shot returns to Front: Front, Front_2 ... Front_6.
  for (let i = 1; i <= 6; i++) {
    await p8.setInputFiles('#fileCam', samplePath); await file8('TH-1_02_Back.jpg');
    await p8.click('#prevBtn'); await file8('TH-1_01_Front_' + (i + 1) + '.jpg');
  }
  const live8 = await p8.evaluate(() => window.__live.size);
  check('previews: 6 photos on the shooting screen leave at most 2 previews in memory (camera-app thumbnail, saved bar)', live8 <= 2, 'live previews ' + live8);
  await home8();
  await ctx8.close();

  // A11. 2,000 synthetic photos (20 tests of 100): the home screen still opens quickly. Limit set by Claude: 5 seconds.
  const ctx9 = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, permissions: ['camera'] });
  const p9 = await ctx9.newPage();
  p9.on('pageerror', e => problems.push('pageerror (9): ' + e.message));
  p9.on('console', m => { if (m.type() === 'error') problems.push('console (9): ' + m.text()); });
  await p9.goto(BASE); await p9.waitForSelector('#v-home:not([hidden])');
  await p9.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const bytes = new Uint8Array(20000);   // 20 KB stand-in per photo; not a real photo
    await new Promise((res, rej) => {
      const t = db.transaction('photos', 'readwrite'), s = t.objectStore('photos');
      for (let i = 0; i < 2000; i++) {
        const test = 'BIG-' + String(Math.floor(i / 100) + 1).padStart(2, '0'), no = (i % 100) + 1;
        const blob = new Blob([bytes], { type: 'image/jpeg' });
        s.add({ testId: test, guideName: 'Synthetic', stepNo: no, stepName: 'Shot ' + no, shot: 1, fileName: test + '_' + String(no).padStart(2, '0') + '_Shot-' + no + '.jpg',
          blob, thumb: blob, takenAt: 1765500000000 + i * 1000, mode: 'camera-app', width: 1600, height: 1200, bytes: blob.size });
      }
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
    db.close();
  });
  const t0 = Date.now();
  await p9.reload(); await p9.waitForFunction(() => document.querySelectorAll('#testList li').length === 20, null, { timeout: 30000 });
  const homeMs = Date.now() - t0;
  console.log('INFO  home screen with 2,000 photos opened in ' + homeMs + ' ms');
  check('2,000 photos: home lists all 20 tests in under 5 seconds', homeMs < 5000, homeMs + ' ms');
  const t1 = Date.now();
  await p9.locator('#testList li').first().locator('button').first().click(); await p9.waitForFunction(() => document.querySelectorAll('#photoList li').length === 100, null, { timeout: 30000 });
  const revMs = Date.now() - t1;
  console.log('INFO  review of a 100-photo test opened in ' + revMs + ' ms');
  check('2,000 photos: a 100-photo test opens in review in under 5 seconds', revMs < 5000, revMs + ' ms');
  await ctx9.close();

  // ======== v0.12.0: backup folder (D39) and Send to Drive (D40). Fresh browser storage. Expected values written by hand.
  // The "picked folder" is a browser-private folder named PG-Backup; the share menu is a stand-in that records what it gets.
  const ctx10 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['camera'] });
  await ctx10.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('PG-Backup', { create: true });
    window.__shared = []; window.__abortNext = false;
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: d => !!(d && d.files && d.files.length) });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async d => {
      if (window.__abortNext) { window.__abortNext = false; throw new DOMException('closed', 'AbortError'); }
      window.__shared.push(d.files.map(f => f.name + ' ' + f.type));
    } });
    // Stand-in for the phone dropping the folder permission: set localStorage pg-test-perm to 'prompt'.
    const q = FileSystemHandle.prototype.queryPermission;
    FileSystemHandle.prototype.queryPermission = function (o) { return localStorage.getItem('pg-test-perm') || (q ? q.call(this, o) : 'granted'); };
    FileSystemHandle.prototype.requestPermission = async function () { localStorage.removeItem('pg-test-perm'); return 'granted'; };
  });
  const p10 = await ctx10.newPage();
  p10.on('pageerror', e => problems.push('pageerror (10): ' + e.message));
  p10.on('console', m => { if (m.type() === 'error') problems.push('console (10): ' + m.text()); });
  const t10 = sel => p10.locator(sel).innerText();
  const home10 = async () => { await p10.evaluate(() => { location.hash = ''; }); await p10.waitForSelector('#v-home:not([hidden])'); };
  const file10 = name => p10.waitForFunction(n => document.getElementById('fileName').textContent === n, name);
  const pick10 = async name => { await p10.waitForSelector('#namer:not([hidden])'); await p10.locator('#namerPicks .pick', { hasText: name }).click(); await p10.waitForSelector('#namer', { state: 'hidden' }); };
  // Every file in PG-Backup as "path size", sorted.
  const folder10 = () => p10.evaluate(async () => {
    const out = [];
    async function walk(d, pre) { for await (const [n, h] of d.entries()) { if (h.kind === 'directory') await walk(h, pre + n + '/'); else out.push(pre + n + ' ' + (await h.getFile()).size); } }
    try { await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('PG-Backup'), ''); } catch (e) { return null; }
    return out.sort();
  });
  const readBk = pathStr => p10.evaluate(async ps => {
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('PG-Backup'); const parts = ps.split('/');
    for (const n of parts.slice(0, -1)) d = await d.getDirectoryHandle(n);
    const f = await (await d.getFileHandle(parts[parts.length - 1])).getFile();
    return { text: await f.text(), bytes: Array.from(new Uint8Array(await f.arrayBuffer())) };
  }, pathStr);
  const idle10 = () => p10.evaluate(async () => { await new Promise(r => setTimeout(r, 50)); });
  const waitFolder = async (pred, label) => { for (let i = 0; i < 100; i++) { const f = await folder10(); if (f && pred(f)) return f; await p10.waitForTimeout(100); } check('backup: waited for ' + label, false, JSON.stringify(await folder10())); return await folder10(); };
  const reload10 = async () => { await p10.evaluate(() => { location.hash = ''; }); await p10.reload(); await p10.waitForSelector('#v-home:not([hidden])'); };
  const SZ = fs.statSync(samplePath).size;
  const gB10 = { id: 'gB', name: 'Guide B', steps: ['# PRE Before', 'Front', 'Back'], format: 2 };
  const gA10 = { id: 'gA', name: 'Guide A', steps: ['Front', 'Back', 'Top'] };
  await p10.goto(BASE); await p10.waitForSelector('#v-home:not([hidden])');
  await p10.evaluate(l => { localStorage.setItem('pg.guides.v1', JSON.stringify(l)); localStorage.setItem('pg.mode.v1', JSON.stringify('app')); }, [gA10, gB10]);
  await reload10();
  check('backup: home shows a one-line tip while there is no backup folder', (await t10('#bkHint')) === 'Tip: pick a backup folder in Setup, and every photo is also copied to the phone as you take it.' && await p10.locator('#bkNotice').isHidden());

  // A photo taken before any folder is picked: stored in the app only.
  await openNew(p10); await p10.fill('#testId', 'BK-1'); await p10.selectOption('#guideSel', 'gB'); await p10.click('#startBtn'); await file10('BK-1_PRE_01_Front.jpg');
  await p10.setInputFiles('#fileCam', samplePath); await file10('BK-1_PRE_02_Back.jpg');
  check('backup: with no folder the saved bar says nothing about backup', (await p10.locator('#lastBk').textContent()) === '');
  await home10(); await p10.click('#setupBtn'); await p10.waitForSelector('#v-setup:not([hidden])');
  check('backup: Setup says Off before a folder is picked', (await t10('#bkState')) === 'Off. Photos are kept in this app only until you save them.' && (await t10('#bkPick')) === 'Pick a backup folder' && await p10.locator('#bkStop').isHidden());
  await p10.click('#bkPick'); await p10.waitForFunction(() => document.getElementById('bkStatus').textContent.startsWith('Backup folder set'));
  check('backup: picking a folder says so and copies the photo already in the app', (await t10('#bkStatus')) === 'Backup folder set: PG-Backup. Photos already in this app were copied there too.' && (await t10('#bkState')) === 'On: every photo is copied to PG-Backup.');
  let f10 = await waitFolder(f => f.length === 2, 'first copy');
  check('backup: the folder has the test folder with the photo and the photo log', f10[0] === 'BK-1/BK-1_PRE_01_Front.jpg ' + SZ && f10[1].startsWith('BK-1/BK-1_photo-log.csv '), JSON.stringify(f10));
  check('backup: the copy is byte for byte the photo taken', sha(Buffer.from((await readBk('BK-1/BK-1_PRE_01_Front.jpg')).bytes)) === sampleHash);

  // Photos taken with the folder on are copied as they are stored.
  await home10(); await p10.locator('#openList .keep').first().click(); await file10('BK-1_PRE_02_Back.jpg');
  await p10.setInputFiles('#fileCam', samplePath); await p10.waitForSelector('#v-review:not([hidden])');
  await p10.click('#revBack'); await p10.waitForSelector('#v-shoot:not([hidden])');
  await p10.setInputFiles('#fileDefect', samplePath); await p10.waitForSelector('#namer:not([hidden])');
  f10 = await waitFolder(f => f.includes('BK-1/BK-1_PRE_D01_Defect.jpg ' + SZ), 'defect copy before naming');
  check('backup: a defect is copied at once, before it has a name', f10.includes('BK-1/BK-1_PRE_D01_Defect.jpg ' + SZ) && f10.includes('BK-1/BK-1_PRE_02_Back.jpg ' + SZ), JSON.stringify(f10));
  await pick10('Tear');
  f10 = await waitFolder(f => f.includes('BK-1/BK-1_PRE_D01_Tear.jpg ' + SZ), 'renamed defect copy');
  check('backup: naming the defect leaves one copy, under the new name', same(f10.filter(x => x.includes('.jpg')), ['BK-1/BK-1_PRE_01_Front.jpg ' + SZ, 'BK-1/BK-1_PRE_02_Back.jpg ' + SZ, 'BK-1/BK-1_PRE_D01_Tear.jpg ' + SZ]), JSON.stringify(f10));
  await p10.waitForFunction(() => document.getElementById('lastBk').textContent === 'Copied to PG-Backup');
  check('backup: the saved bar says the photo was copied', (await p10.locator('#lastBk').textContent()) === 'Copied to PG-Backup');
  const log10 = (await readBk('BK-1/BK-1_photo-log.csv')).text.replace(/^﻿/, '').trim().split('\r\n');
  check('backup: the photo log in the folder lists the 3 photos as they are named now', log10.length === 4 && log10[3].includes('"BK-1_PRE_D01_Tear.jpg"') && log10[3].startsWith('"BK-1","","Guide B","PRE","Before","D01","Tear","1",'), JSON.stringify(log10));

  // Deleting one photo asks first and says its copy goes too.
  await p10.click('#reviewBtn'); await p10.waitForSelector('#v-review:not([hidden])');
  await p10.waitForFunction(() => document.getElementById('revBk').textContent.startsWith('Backup folder: 3 of'));
  check('backup: review says how many photos are copied', (await t10('#revBk')) === 'Backup folder: 3 of 3 photos copied to PG-Backup/BK-1.');
  await openPhoto(p10, 2); await p10.click('#psDelete'); await p10.waitForSelector('#dlg:not([hidden])');
  check('backup: deleting a photo says its copy goes too', (await t10('#dlgMsg')) === 'Delete BK-1_PRE_D01_Tear.jpg from this app? Its copy in the backup folder goes too.', await t10('#dlgMsg'));
  await p10.click('#dlgOk');
  f10 = await waitFolder(f => !f.some(x => x.includes('D01')), 'deleted copy');
  check('backup: the deleted photo\'s copy is gone, the others stay', same(f10.filter(x => x.includes('.jpg')), ['BK-1/BK-1_PRE_01_Front.jpg ' + SZ, 'BK-1/BK-1_PRE_02_Back.jpg ' + SZ]), JSON.stringify(f10));

  // A different file with the same name is never overwritten.
  await p10.evaluate(async () => {
    const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('PG-Backup')).getDirectoryHandle('BK-2', { create: true });
    const w = await (await d.getFileHandle('BK-2_01_Front.jpg', { create: true })).createWritable(); await w.write('hand-made file'); await w.close();
  });
  await home10(); await openNew(p10); await p10.fill('#testId', 'BK-2'); await p10.selectOption('#guideSel', 'gA'); await p10.click('#startBtn'); await file10('BK-2_01_Front.jpg');
  await p10.setInputFiles('#fileCam', samplePath); await file10('BK-2_02_Back.jpg');
  await p10.waitForFunction(() => document.getElementById('lastBk').textContent.startsWith('Not copied'));
  check('backup: a name clash is not overwritten and the saved bar says so', (await p10.locator('#lastBk').textContent()) === 'Not copied: a different file has this name in PG-Backup' && (await readBk('BK-2/BK-2_01_Front.jpg')).text === 'hand-made file');
  await p10.click('#reviewBtn'); await p10.waitForSelector('#v-review:not([hidden])');
  check('backup: review explains the clash', (await t10('#revBk')) === 'Backup folder: 0 of 1 photo copied to PG-Backup/BK-2. 1 photo was not copied, because a different file with the same name is already there. Save to a folder asks before replacing it.', await t10('#revBk'));

  // After a reload the folder is remembered; the photo database is the same as before (rule 12).
  await reload10();
  const dbs10 = await p10.evaluate(async () => (await indexedDB.databases()).map(d => d.name + ' v' + d.version).sort());
  check('backup: photo database unchanged (photo-guide v1); the folder lives in its own small database', same(dbs10, ['photo-guide v1', 'photo-guide-backup v1']), JSON.stringify(dbs10));
  const keys10 = await p10.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('pg.')).sort());
  const knownKeys = ['pg.guides.v1', 'pg.session.v1', 'pg.open.v1', 'pg.mode.v1', 'pg.lastGuide.v1', 'pg.defects.v1', 'pg.guides.aside.v1'];   // the keys of v0.11.0
  check('backup: no new settings keys (only the ones v0.11.0 already had)', keys10.length > 0 && keys10.every(k => knownKeys.includes(k)), JSON.stringify(keys10));
  await p10.click('#setupBtn'); await p10.waitForSelector('#v-setup:not([hidden])');
  await p10.waitForFunction(() => document.getElementById('bkState').textContent.startsWith('On'));
  check('backup: after a reload Setup still says On', (await t10('#bkState')) === 'On: every photo is copied to PG-Backup.');

  // The phone drops the folder permission: photos are still stored, home says paused, one tap turns it back on.
  await p10.evaluate(() => localStorage.setItem('pg-test-perm', 'prompt'));
  await reload10();
  await p10.waitForSelector('#bkNotice:not([hidden])');
  check('backup: paused notice on home', (await t10('#bkNoticeText')) === 'Backup to PG-Backup is paused: the phone needs your OK again. New photos are still stored in this app.');
  await p10.locator('#openList .keep').first().click(); await file10('BK-2_02_Back.jpg');
  await p10.setInputFiles('#fileCam', samplePath); await file10('BK-2_03_Top.jpg');
  check('backup: while paused the photo is stored and the bar says not copied yet', (await p10.locator('#lastBk').textContent()) === 'Backup paused: not copied yet');
  await home10(); await p10.click('#bkResume');
  f10 = await waitFolder(f => f.includes('BK-2/BK-2_02_Back.jpg ' + SZ), 'copy after turning back on');
  check('backup: Turn back on copies what was missed', f10.includes('BK-2/BK-2_02_Back.jpg ' + SZ) && await p10.locator('#bkNotice').isHidden(), JSON.stringify(f10));

  // Deleting a whole test from the app leaves its copies in the folder.
  await p10.locator('#openList .keep').first().click(); await p10.waitForSelector('#v-shoot:not([hidden])');
  await p10.click('#reviewBtn'); await p10.waitForSelector('#v-review:not([hidden])');
  await revMore(p10); await p10.click('#deleteTest'); await p10.waitForSelector('#dlg:not([hidden])'); await p10.click('#dlgOk'); await p10.waitForSelector('#v-home:not([hidden])');
  await idle10(); f10 = await folder10();
  check('backup: deleting the whole test from the app leaves its copies', f10.includes('BK-2/BK-2_02_Back.jpg ' + SZ) && f10.includes('BK-2/BK-2_01_Front.jpg 14'), JSON.stringify(f10));

  // Stop asks first and leaves the copies.
  await p10.click('#setupBtn'); await p10.waitForSelector('#v-setup:not([hidden])');
  await p10.click('#bkStop'); await p10.waitForSelector('#dlg:not([hidden])');
  check('backup: Stop asks first', (await t10('#dlgMsg')) === 'Stop copying photos to PG-Backup? The copies already there stay.');
  await p10.click('#dlgOk'); await p10.waitForFunction(() => document.getElementById('bkState').textContent.startsWith('Off'));
  check('backup: after Stop the copies are still there', same(await folder10(), f10));

  // Send to Drive: 14 synthetic photos + the photo log = 15 files = 2 parts (10, then 5). Log first.
  await p10.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => {
      const t = db.transaction('photos', 'readwrite'), s = t.objectStore('photos');
      for (let i = 1; i <= 14; i++) {
        const blob = new Blob([new Uint8Array(1000 + i)], { type: 'image/jpeg' });   // stand-in bytes, not a real photo
        s.add({ testId: 'DR-1', guideName: 'Synthetic', stepNo: i, stepName: 'Shot ' + i, shot: 1, fileName: 'DR-1_' + String(i).padStart(2, '0') + '_Shot-' + i + '.jpg',
          blob, thumb: blob, takenAt: 1765500000000 + i * 1000, mode: 'camera-app', width: 1600, height: 1200, bytes: blob.size });
      }
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
    db.close();
  });
  await reload10();
  await p10.locator('#testList li button', { hasText: 'DR-1' }).click(); await p10.waitForSelector('#v-review:not([hidden])');
  check('drive: button and note say 2 parts', (await t10('#sendDrive')) === 'Send to Drive' && (await t10('#driveNote')) === 'Send to Drive opens the share menu: pick Drive, then a folder named DR-1. The phone sends up to 10 files at a time, so this test goes in 2 parts, one tap each; pick the same folder each time. File names already carry the test ID and sample, so one Drive folder keeps them in order.', await t10('#driveNote'));
  await p10.evaluate(() => { window.__abortNext = true; });
  await p10.click('#sendDrive');
  check('drive: closing the share menu sends nothing and says so', (await t10('#revStatus')) === 'Part 1 was not sent. Tap to try it again.' && (await p10.evaluate(() => window.__shared.length)) === 0);
  await p10.click('#sendDrive'); await p10.waitForFunction(() => window.__shared.length === 1);
  const sh1 = await p10.evaluate(() => window.__shared[0]);
  const want1 = ['DR-1_photo-log.csv text/csv'].concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => 'DR-1_0' + i + '_Shot-' + i + '.jpg image/jpeg'));
  check('drive: part 1 is the photo log then photos 1 to 9', same(sh1, want1), JSON.stringify(sh1));
  check('drive: after part 1 the button says Send part 2 of 2', (await t10('#sendDrive')) === 'Send part 2 of 2' && (await t10('#revStatus')) === 'Part 1 of 2 handed to the share menu. Tap Send part 2 of 2 for the rest.', await t10('#revStatus'));
  await p10.click('#sendDrive'); await p10.waitForFunction(() => window.__shared.length === 2);
  const sh2 = await p10.evaluate(() => window.__shared[1]);
  check('drive: part 2 is photos 10 to 14', same(sh2, [10, 11, 12, 13, 14].map(i => 'DR-1_' + i + '_Shot-' + i + '.jpg image/jpeg')), JSON.stringify(sh2));
  check('drive: done message and the button starts over', (await t10('#revStatus')) === 'All 2 parts handed to the share menu: 14 photos and the photo log.' && (await t10('#sendDrive')) === 'Send to Drive', await t10('#revStatus'));
  await shot('40-review-send-to-drive');
  await p10.click('#setupBtn').catch(() => {});
  await ctx10.close();

  // 32. ghost overlay (W2): on an "after" shot the matching "before" photo shows faintly over the live view.
  // Guide: PRE Front, Back; DRP Front, * Top, back (small b on purpose); 2 samples. Shots in order (D23):
  // 0 PRE-1 Front, 1 PRE-1 Back, 2 PRE-2 Front, 3 PRE-2 Back, 4 DRP-1 Front, 5 DRP-1 Top, 6 DRP-1 back, 7 DRP-2 Front, 8 DRP-2 Top, 9 DRP-2 back.
  // The before photos are stored exactly as v0.12.0 stored them (rule 12), each a plain colour so it can be told apart:
  // PRE-1 Front magenta (and an extra, _2, blue), PRE-1 Back cyan, PRE-2 Back yellow, plus a PRE-1 defect named Front (never a ghost).
  // Sample 2 has no PRE Front. The synthetic camera picture is green with almost no red or blue (measured: means R 2.6, G 126, B 0).
  const solid = async (r, g, b) => (await sharp({ create: { width: 640, height: 480, channels: 3, background: { r, g, b } } }).jpeg({ quality: 90 }).toBuffer());
  const colours = { magenta: await solid(255, 0, 255), blue: await solid(0, 0, 255), cyan: await solid(0, 255, 255), yellow: await solid(255, 255, 0), red: await solid(255, 0, 0) };
  const ctx11 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, permissions: ['camera'] });
  const p11 = await ctx11.newPage();
  p11.on('pageerror', e => problems.push('pageerror (11): ' + e.message));
  p11.on('console', m => { if (m.type() === 'error') problems.push('console (11): ' + m.text()); });
  const t11 = sel => p11.locator(sel).innerText();
  await p11.goto(BASE); await p11.waitForSelector('#v-home:not([hidden])');
  const gSteps = ['# PRE Before', 'Front', 'Back', '# DRP After drops', 'Front', '* Top', 'back'];
  const seed11 = [
    ['magenta', 1, 1, 'Front', 1, 0, 'GH-1-001_PRE_01_Front.jpg'], ['blue', 1, 1, 'Front', 2, 0, 'GH-1-001_PRE_01_Front_2.jpg'],
    ['cyan', 1, 2, 'Back', 1, 0, 'GH-1-001_PRE_02_Back.jpg'], ['red', 1, 501, 'Front', 1, 1, 'GH-1-001_PRE_D01_Front.jpg'],
    ['yellow', 2, 2, 'Back', 1, 0, 'GH-1-002_PRE_02_Back.jpg']
  ].map(([c, sample, stepNo, stepName, shot, defectNo, fileName]) => ({ b64: colours[c].toString('base64'), sample, stepNo, stepName, shot, defectNo, fileName }));
  await p11.evaluate(async ({ steps, seed }) => {
    const guide = { id: 'g-ghost', name: 'Ghost demo', steps, format: 2 };
    localStorage.setItem('pg.guides.v1', JSON.stringify([guide]));
    localStorage.setItem('pg.session.v1', JSON.stringify({ testId: 'GH-1', guide, samples: 2, stepIndex: 0, startedAt: 1765500000000 }));
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => {
      const t = db.transaction('photos', 'readwrite'), s = t.objectStore('photos');
      seed.forEach((x, i) => {
        const blob = new Blob([Uint8Array.from(atob(x.b64), c => c.charCodeAt(0))], { type: 'image/jpeg' });
        const rec = { testId: 'GH-1', guideName: 'Ghost demo', stepNo: x.stepNo, stepName: x.stepName, shot: x.shot, fileName: x.fileName, blob, thumb: blob, takenAt: 1765500000000 + i * 1000,
          mode: 'camera-app', width: 640, height: 480, bytes: blob.size, note: '', sampleNo: x.sample, sampleId: 'GH-1-00' + x.sample, stageNo: 1, stageCode: 'PRE', stageName: 'Before' };
        if (x.defectNo) rec.defectNo = x.defectNo;
        s.add(rec);
      });
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
    db.close();
  }, { steps: gSteps, seed: seed11 });
  await p11.reload(); await p11.waitForSelector('#v-home:not([hidden])');
  const file11 = async n => { await p11.waitForFunction(t => document.getElementById('fileName').textContent === t, n); };
  // What the ghost shows: the stored photo it names (by its record), and the colour of its middle as drawn on a canvas.
  // (The page's own safety rules block fetch() of picture addresses, so the picture is read back by drawing it.)
  const picOf = (id) => p11.evaluate(async id => {
    const i = document.getElementById(id);
    if (!i.getAttribute('src')) return null;
    if (!i.complete || !i.naturalWidth) await new Promise(r => { i.onload = r; i.onerror = r; });
    const c = document.createElement('canvas'); c.width = 8; c.height = 8;
    const x = c.getContext('2d'); x.drawImage(i, 0, 0, 8, 8);
    const d = x.getImageData(4, 4, 1, 1).data; return [d[0], d[1], d[2]];
  }, id);
  const ghost11 = async () => {
    const g = await p11.evaluate(async () => {
      const g = document.getElementById('ghost'), b = document.getElementById('ghostBtn');
      let file = null;
      if (g.dataset.id) {
        const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
        const rec = await new Promise((res, rej) => { const q = db.transaction('photos').objectStore('photos').get(Number(g.dataset.id)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
        db.close(); file = rec ? rec.fileName : null;
      }
      return { shown: !g.hidden && getComputedStyle(g).display !== 'none', btn: b.hidden ? null : b.textContent, pressed: b.getAttribute('aria-pressed'), file };
    });
    g.rgb = await picOf('ghost');
    return g;
  };
  // Plain colours, JPEG-rounded: each channel within 40 of the colour drawn.
  const RGB = { magenta: [255, 0, 255], cyan: [0, 255, 255], yellow: [255, 255, 0] };
  const isColour = (rgb, c) => !!rgb && rgb.every((v, i) => Math.abs(v - RGB[c][i]) <= 40);
  const shows = (g, c, file) => g.shown && g.file === file && isColour(g.rgb, c);
  const skip11 = async (n, name) => { for (let i = 0; i < n; i++) await p11.click('#skipBtn'); await file11(name); };

  await p11.click('#openList .keep'); await file11('GH-1-001_PRE_01_Front_3.jpg');
  await p11.waitForFunction(() => { const v = document.getElementById('video'); return v.videoWidth > 0 && !document.getElementById('shutter').disabled; });
  let g11 = await ghost11();
  check('ghost: none on a first-stage shot', !g11.shown && g11.btn === null, JSON.stringify([g11.shown, g11.btn]));
  await skip11(4, 'GH-1-001_DRP_01_Front.jpg');
  g11 = await ghost11();
  check('ghost: DRP Front of sample 1 shows its PRE Front photo (the first one, not the extra _2, not the defect named Front)', shows(g11, 'magenta', 'GH-1-001_PRE_01_Front.jpg') && g11.btn === 'Before (PRE): shown' && g11.pressed === 'true', JSON.stringify(g11));
  const look11 = await p11.evaluate(() => { const g = document.getElementById('ghost'), v = document.getElementById('video'), cs = getComputedStyle(g);
    const gr = g.getBoundingClientRect(), vr = v.getBoundingClientRect(); return { op: cs.opacity, fit: cs.objectFit, pe: cs.pointerEvents, g: [gr.left, gr.top, gr.width, gr.height], v: [vr.left, vr.top, vr.width, vr.height], vw: v.videoWidth, vh: v.videoHeight }; });
  // Where the camera picture sits on screen, worked out here: the video box scaled to fit (contain), centred.
  const k11 = Math.min(look11.v[2] / look11.vw, look11.v[3] / look11.vh), w11 = look11.vw * k11, h11 = look11.vh * k11;
  const want11 = [look11.v[0] + (look11.v[2] - w11) / 2, look11.v[1] + (look11.v[3] - h11) / 2, w11, h11];
  check('ghost: faint (40%), cropped to fill, taps go through to the camera', look11.op === '0.4' && look11.fit === 'cover' && look11.pe === 'none', JSON.stringify(look11));
  check('ghost: covers exactly the camera picture on screen', look11.g.every((x, i) => Math.abs(x - want11[i]) < 1), JSON.stringify([look11.g, want11]));
  // On screen the ghost tints the green camera picture: the middle of the camera area has clearly more red than the camera gives.
  await p11.waitForFunction(() => { const g = document.getElementById('ghost'); return g.complete && g.naturalWidth > 0; });
  const box11 = await p11.locator('#ghost').boundingBox();
  const scr11 = await p11.screenshot({ clip: { x: box11.x + box11.width * 0.4, y: box11.y + box11.height * 0.4, width: box11.width * 0.2, height: box11.height * 0.2 } });
  const sst11 = (await sharp(scr11).stats()).channels.map(c => c.mean);
  check('ghost: visible on screen (red mean over 60 where the camera gives about 3)', sst11[0] > 60 && sst11[2] > 60, JSON.stringify(sst11.map(x => x.toFixed(1))));
  await p11.screenshot({ path: path.join(OUT, '41-ghost-overlay.png') });
  await p11.click('#shutter'); await file11('GH-1-001_DRP_02_Top.jpg');
  const saved11 = await p11.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const q = db.transaction('photos').objectStore('photos').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    db.close();
    const p = all.find(x => x.stageCode === 'DRP');
    return { names: all.filter(x => x.testId === 'GH-1').map(x => x.fileName), type: p ? p.blob.type : null, bytes: p ? Array.from(new Uint8Array(await p.blob.arrayBuffer())) : null };
  });
  const pst11 = saved11.bytes ? (await sharp(Buffer.from(saved11.bytes)).stats()).channels.map(c => c.mean) : [999, 999, 999];
  check('ghost: the saved photo is the camera picture only (red and blue means under 20, as the camera gives)', pst11[0] < 20 && pst11[2] < 20 && pst11[1] > 60, JSON.stringify(pst11.map(x => x.toFixed(1))) + ' ' + JSON.stringify(saved11.names));
  g11 = await ghost11();
  check('ghost: none for DRP Top (no PRE Top photo)', !g11.shown && g11.btn === null);
  await skip11(1, 'GH-1-001_DRP_03_back.jpg');
  g11 = await ghost11();
  check('ghost: DRP back matches PRE Back (capitals ignored)', shows(g11, 'cyan', 'GH-1-001_PRE_02_Back.jpg'), JSON.stringify(g11));

  // Hide it: one tap, remembered after a reload; tap again to show. Only the new pg.ghost.v1 key is written.
  await p11.click('#ghostBtn');
  g11 = await ghost11();
  check('ghost: tap hides it and the button says so', !g11.shown && g11.btn === 'Before (PRE): hidden' && g11.pressed === 'false' && (await p11.evaluate(() => localStorage.getItem('pg.ghost.v1'))) === '"off"', JSON.stringify(g11.btn));
  await p11.click('#moreBtn'); await p11.click('#moreHome'); await p11.waitForSelector('#v-home:not([hidden])');
  await p11.reload(); await p11.waitForSelector('#v-home:not([hidden])');
  await p11.click('#openList .keep'); await file11('GH-1-001_DRP_03_back.jpg');
  g11 = await ghost11();
  check('ghost: still hidden after a reload', !g11.shown && g11.btn === 'Before (PRE): hidden');
  await p11.click('#ghostBtn');
  g11 = await ghost11();
  check('ghost: tap again shows it and clears the setting', shows(g11, 'cyan', 'GH-1-001_PRE_02_Back.jpg') && (await p11.evaluate(() => localStorage.getItem('pg.ghost.v1'))) === null);

  await skip11(1, 'GH-1-002_DRP_01_Front.jpg');
  g11 = await ghost11();
  check('ghost: sample 2 never borrows sample 1\'s photo (no PRE Front for sample 2, so none)', !g11.shown && g11.btn === null);
  await skip11(2, 'GH-1-002_DRP_03_back.jpg');
  g11 = await ghost11();
  check('ghost: sample 2 DRP back shows sample 2\'s own PRE Back', shows(g11, 'yellow', 'GH-1-002_PRE_02_Back.jpg'), JSON.stringify(g11));

  // Phone camera: no live view, so the before photo is shown in the panel instead, with a line saying so.
  await setMode(p11, 'app');
  const app11 = await p11.evaluate(async () => { const i = document.getElementById('appThumb'); return { shown: !i.hidden, text: document.getElementById('appText').textContent, btn: document.getElementById('ghostBtn').hidden, ghost: document.getElementById('ghost').hidden }; });
  check('ghost: phone camera shows the before photo in the panel, no overlay', app11.shown && isColour(await picOf('appThumb'), 'yellow') && app11.btn && app11.ghost &&
    app11.text === 'Tap the round button. Your camera app opens, and the photo comes back here already named. Above: the PRE photo of this shot, to match its angle.', app11.text);
  await setMode(p11, 'live');

  // Nothing stored changed: the five old photos keep their names, the one new photo is named as before (D19, D20); same database.
  // The new photo's ending follows the picture the camera gave, as since v0.2.0 (the test browser's camera gives PNG stills).
  const ext11 = { 'image/png': 'png', 'image/jpeg': 'jpg' }[saved11.type];
  check('ghost: photo names unchanged, the new photo named as always', same(saved11.names, ['GH-1-001_PRE_01_Front.jpg', 'GH-1-001_PRE_01_Front_2.jpg', 'GH-1-001_PRE_02_Back.jpg', 'GH-1-001_PRE_D01_Front.jpg', 'GH-1-002_PRE_02_Back.jpg', 'GH-1-001_DRP_01_Front.' + ext11]), JSON.stringify(saved11.names));
  const dbs11 = await p11.evaluate(async () => (await indexedDB.databases()).map(d => d.name + ' v' + d.version).sort());
  check('ghost: same databases as v0.12.0 (photo-guide v1, backup folder v1)', same(dbs11, ['photo-guide v1', 'photo-guide-backup v1']), JSON.stringify(dbs11));
  const keys11 = await p11.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('pg.')).sort());
  check('ghost: no settings key added while it is shown (pg.ghost.v1 only exists while hidden)', !keys11.includes('pg.ghost.v1') && keys11.every(k => knownKeys.includes(k)), JSON.stringify(keys11));

  // 33. before/after image (W3): on the review screen, an "after" photo's sheet offers one picture with the before
  // photo on the left and the after photo on the right, each with a caption strip. Same before photo as the ghost (D41).
  // Expected sizes worked by hand from the rule in D42: both photos scaled to the smaller height H (at most 2000 px),
  // margins and gap = round(2% of H), caption strip = round(8% of H). The before photo is 640 x 480 (made above);
  // the after photo's size is read from its own bytes by sharp, not from the app.
  const dbCount11 = () => p11.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const q = db.transaction('photos').objectStore('photos').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    db.close(); return all.map(x => x.fileName + ' ' + x.bytes).sort();
  });
  const before12 = await dbCount11();
  const lsBefore12 = await p11.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
  await p11.click('#reviewBtn'); await p11.waitForSelector('#v-review:not([hidden])');
  const sheetFor = async file => { await p11.locator('#photoList li[data-file="' + file + '"] button.thumb').click(); await p11.waitForSelector('#photoSheet:not([hidden])'); return !(await p11.locator('#psPair').isHidden()); };
  const closePs = async () => { await p11.click('#psClose'); await p11.waitForSelector('#photoSheet', { state: 'hidden' }); };
  const pairOn = {};
  for (const f of ['GH-1-001_PRE_01_Front.jpg', 'GH-1-001_PRE_D01_Front.jpg', 'GH-1-002_PRE_02_Back.jpg']) { pairOn[f] = await sheetFor(f); await closePs(); }
  check('pair: no Before and after button on a first-stage photo or a defect', Object.values(pairOn).every(v => v === false), JSON.stringify(pairOn));
  const after12 = 'GH-1-001_DRP_01_Front.' + ext11;
  check('pair: the DRP Front photo offers Before and after image', await sheetFor(after12));
  await p11.click('#psPair'); await p11.waitForSelector('#pairSheet:not([hidden])');
  await p11.waitForFunction(() => !document.getElementById('pairSave').disabled || /could not/.test(document.getElementById('pairStatus').textContent));
  const ui12 = await p11.evaluate(() => ({ file: document.getElementById('pairFile').textContent, what: document.getElementById('pairWhat').textContent, st: document.getElementById('pairStatus').textContent, ps: document.getElementById('photoSheet').hidden }));
  check('pair: new image named after the after photo plus _vs_PRE, a JPEG', ui12.file === 'GH-1-001_DRP_01_Front_vs_PRE.jpg', ui12.file);
  check('pair: says which photo is left and right (the first PRE Front, not the extra or the defect)', ui12.what === 'Left: GH-1-001_PRE_01_Front.jpg. Right: ' + after12 + '. A new picture made from the two; they are not changed.', ui12.what);
  await p11.screenshot({ path: path.join(OUT, '42-before-after-image.png') });
  const [d12] = await Promise.all([p11.waitForEvent('download'), p11.click('#pairSave')]);
  const pairPath = path.join(OUT, d12.suggestedFilename());
  await d12.saveAs(pairPath);
  check('pair: Save to Downloads gives GH-1-001_DRP_01_Front_vs_PRE.jpg', d12.suggestedFilename() === 'GH-1-001_DRP_01_Front_vs_PRE.jpg', d12.suggestedFilename());
  const am = await sharp(Buffer.from(saved11.bytes)).metadata(), pm = await sharp(pairPath).metadata();
  const H12 = Math.min(480, am.height, 2000), wa12 = Math.round(640 * H12 / 480), wb12 = Math.round(am.width * H12 / am.height);
  const pad12 = Math.round(H12 * 0.02), cap12 = Math.round(H12 * 0.08);
  const W12 = pad12 * 3 + wa12 + wb12, Ht12 = pad12 * 2 + H12 + cap12;
  console.log('INFO  pair: after photo ' + am.width + ' x ' + am.height + ', image ' + pm.width + ' x ' + pm.height + ' ' + pm.format);
  check('pair: JPEG of the hand-worked size (' + W12 + ' x ' + Ht12 + ')', pm.format === 'jpeg' && pm.width === W12 && pm.height === Ht12, pm.format + ' ' + pm.width + ' x ' + pm.height);
  const raw12 = await sharp(pairPath).removeAlpha().raw().toBuffer();
  const px12 = (x, y) => { const i = (Math.round(y) * pm.width + Math.round(x)) * 3; return [raw12[i], raw12[i + 1], raw12[i + 2]]; };
  const near12 = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 40);
  const midY12 = pad12 + H12 / 2;
  check('pair: before photo (magenta) on the left', near12(px12(pad12 + wa12 / 2, midY12), [255, 0, 255]), JSON.stringify(px12(pad12 + wa12 / 2, midY12)));
  const right12 = px12(pad12 * 2 + wa12 + wb12 / 2, midY12);
  check('pair: after photo (the green camera picture) on the right', right12[1] > 60 && right12[0] < 40 && right12[2] < 40, JSON.stringify(right12));
  check('pair: white margin and gap', near12(px12(pad12 / 2, midY12), [255, 255, 255]) && near12(px12(pad12 * 1.5 + wa12, midY12), [255, 255, 255]));
  // Caption strip: white, with dark caption text in it under each photo.
  const dark12 = (x0, x1) => { let n = 0; for (let y = pad12 + H12 + 1; y < pad12 + H12 + cap12; y++) for (let x = x0; x < x1; x++) { const p = px12(x, y); if (p[0] < 100 && p[1] < 100 && p[2] < 100) n++; } return n; };
  check('pair: a caption under each photo', dark12(pad12, pad12 + wa12) > 20 && dark12(pad12 * 2 + wa12, pad12 * 2 + wa12 + wb12) > 20, dark12(pad12, pad12 + wa12) + ' ' + dark12(pad12 * 2 + wa12, pad12 * 2 + wa12 + wb12));
  const pairAlt = await p11.getAttribute('#pairImg', 'alt');
  check('pair: captions read stage and shot name', pairAlt === 'Before and after: PRE Before: Front, then DRP After drops: Front', pairAlt);
  await p11.click('#pairClose'); await p11.waitForSelector('#photoSheet:not([hidden])');
  check('pair: Close goes back to the after photo', (await t11('#psFile')) === after12);
  await closePs();
  // Nothing stored changed: same photos with the same names and sizes, same settings.
  check('pair: no photo added, renamed or changed in the app', same(await dbCount11(), before12), JSON.stringify(await dbCount11()));
  check('pair: no setting written', (await p11.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])))) === lsBefore12);
  await ctx11.close();

  // 34. ghost and before/after image with no guide (W4, D43). Photos here have no stage or shot name to match, so the
  // ghost is one of this test's named photos: the last one, or one picked from a strip (the pick lasts one photo).
  // The new photo keeps which photo it was lined up with (pairWith, one optional field). The pair image is named
  // <after name>_vs_<before X number>.jpg. Seed: test NG-1 open with no guide, three named photos stored exactly as
  // v0.14.1 stored them (no pairWith; rule 12): X01 magenta "Corner", X02 cyan "Side", X03 yellow "Top"; plus test NG-2
  // (not open) with X01 red "Other", which must never be offered for NG-1.
  const ctx13 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['camera'] });
  const p13 = await ctx13.newPage();
  p13.on('pageerror', e => problems.push('pageerror (13): ' + e.message));
  p13.on('console', m => { if (m.type() === 'error') problems.push('console (13): ' + m.text()); });
  const t13 = sel => p13.locator(sel).innerText();
  await p13.goto(BASE); await p13.waitForSelector('#v-home:not([hidden])');
  const seed13 = [['NG-1', 1, 'Corner', 'magenta'], ['NG-1', 2, 'Side', 'cyan'], ['NG-1', 3, 'Top', 'yellow'], ['NG-2', 1, 'Other', 'red']]
    .map(([testId, no, name, c]) => ({ testId, no, name, b64: colours[c].toString('base64') }));
  await p13.evaluate(async seed => {
    localStorage.setItem('pg.session.v1', JSON.stringify({ testId: 'NG-1', free: true, guide: { id: 'free', name: 'Named photos (no guide)', steps: [] }, stepIndex: 0, startedAt: 1765500000000 }));
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => {
      const t = db.transaction('photos', 'readwrite'), s = t.objectStore('photos');
      seed.forEach((x, i) => {
        const blob = new Blob([Uint8Array.from(atob(x.b64), c => c.charCodeAt(0))], { type: 'image/jpeg' });
        s.add({ testId: x.testId, guideName: 'Named photos (no guide)', stepNo: 1000 + x.no, stepName: x.name, shot: 1, freeNo: x.no, note: '', fileName: x.testId + '_X0' + x.no + '_' + x.name + '.jpg',
          blob, thumb: blob, takenAt: 1765500000000 + i * 1000, mode: 'camera-app', width: 640, height: 480, bytes: blob.size });
      });
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
    db.close();
  }, seed13);
  await p13.reload(); await p13.waitForSelector('#v-home:not([hidden])');
  const all13 = () => p13.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const q = db.transaction('photos').objectStore('photos').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    db.close(); return all.map(x => ({ id: x.id, file: x.fileName, x: x.freeNo, pairWith: x.pairWith, hasPair: 'pairWith' in x, type: x.blob && x.blob.type }));
  });
  const idOf13 = async file => (await all13()).find(r => r.file === file).id;
  const fileOfId13 = async id => { const r = (await all13()).find(r => r.id === id); return r ? r.file : null; };
  const pic13 = id => p13.evaluate(async id => {
    const i = document.getElementById(id);
    if (!i.getAttribute('src')) return null;
    if (!i.complete || !i.naturalWidth) await new Promise(r => { i.onload = r; i.onerror = r; });
    const c = document.createElement('canvas'); c.width = 8; c.height = 8;
    const x = c.getContext('2d'); x.drawImage(i, 0, 0, 8, 8);
    const d = x.getImageData(4, 4, 1, 1).data; return [d[0], d[1], d[2]];
  }, id);
  const ghost13 = async () => {
    const g = await p13.evaluate(() => { const g = document.getElementById('ghost'), b = document.getElementById('ghostBtn');
      return { shown: !g.hidden, btn: b.hidden ? null : b.textContent, id: g.dataset.id ? Number(g.dataset.id) : null }; });
    g.file = g.id == null ? null : await fileOfId13(g.id);
    g.rgb = g.shown ? await pic13('ghost') : null;
    return g;
  };
  const strip13 = () => p13.evaluate(() => Array.from(document.querySelectorAll('#pickList .gtile')).map(b => b.querySelector('.cno').textContent + ' ' + b.querySelector('.cap').textContent + (b.getAttribute('aria-pressed') === 'true' ? ' *' : '')));
  const tile13 = async x => { await p13.locator('#pickList .gtile', { has: p13.locator('.cno', { hasText: x }) }).click(); await p13.waitForSelector('#pickSheet', { state: 'hidden' }); };
  const pickNow13 = () => p13.evaluate(() => (JSON.parse(localStorage.getItem('pg.session.v1')) || {}).ghostPick);
  const namerDone13 = async name => {
    await p13.waitForSelector('#namer:not([hidden])');
    await p13.fill('#namerName', name); await p13.click('#namerSave');
    await p13.waitForSelector('#namer', { state: 'hidden' });
  };

  await p13.click('#openList .keep'); await p13.waitForSelector('#v-shoot:not([hidden])');
  await p13.waitForFunction(() => { const v = document.getElementById('video'); return v.videoWidth > 0 && !document.getElementById('shutter').disabled; });
  let g13 = await ghost13();
  check('no guide ghost: shows the last photo (X03 Top, yellow) by default', g13.shown && g13.file === 'NG-1_X03_Top.jpg' && isColour(g13.rgb, 'yellow') && g13.btn === 'Before (X03): shown ▾', JSON.stringify(g13));
  await p13.click('#ghostBtn'); await p13.waitForSelector('#pickSheet:not([hidden])');
  const s13 = await strip13();
  check('no guide ghost: the button opens a strip of this test\'s photos only, newest first, the ghost marked', same(s13, ['X03 Top *', 'X02 Side', 'X01 Corner']), JSON.stringify(s13));
  check('no guide ghost: the strip says a pick lasts one photo, and offers Hide', (await t13('#pickTitle')) === 'Line up with which photo?' &&
    (await t13('#pickHint')) === 'It shows faintly over the camera for your next photo, then it goes back to the last photo.' && (await t13('#pickHide')) === 'Hide the ghost', await t13('#pickHint'));
  await p13.screenshot({ path: path.join(OUT, '43-no-guide-ghost-strip.png') });
  await tile13('X01');
  g13 = await ghost13();
  const x01 = await idOf13('NG-1_X01_Corner.jpg');
  check('no guide ghost: tap X01 and the ghost shows X01 Corner (magenta)', g13.shown && g13.file === 'NG-1_X01_Corner.jpg' && isColour(g13.rgb, 'magenta') && g13.btn === 'Before (X01): shown ▾' && (await pickNow13()) === x01, JSON.stringify(g13));
  await p13.screenshot({ path: path.join(OUT, '44-no-guide-ghost-picked.png') });
  await p13.click('#shutter'); await namerDone13('Corner');
  let r13 = await all13();
  const ext13 = { 'image/png': 'png', 'image/jpeg': 'jpg' }[r13[r13.length - 1].type];
  const x04f = 'NG-1_X04_Corner.' + ext13;
  const x04 = r13.find(r => r.file === x04f);
  check('no guide ghost: the new photo X04 is named as always and keeps X01 as its partner', !!x04 && x04.pairWith === x01, JSON.stringify(r13.slice(-1)));
  g13 = await ghost13();
  check('no guide ghost: the pick lasted one photo; the ghost is back to the last photo (X04)', g13.shown && g13.file === x04f && g13.btn === 'Before (X04): shown ▾' && (await pickNow13()) === undefined, JSON.stringify(g13));
  const px13 = await p13.evaluate(async id => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const rec = await new Promise((res, rej) => { const q = db.transaction('photos').objectStore('photos').get(id); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    db.close(); return Array.from(new Uint8Array(await rec.blob.arrayBuffer()));
  }, x04.id);
  const st13 = (await sharp(Buffer.from(px13)).stats()).channels.map(c => c.mean);
  check('no guide ghost: the saved photo is the camera picture only, no magenta ghost (red and blue under 20)', st13[0] < 20 && st13[2] < 20 && st13[1] > 60, JSON.stringify(st13.map(x => x.toFixed(1))));
  // Hidden ghost: the next photo has no partner. Hide and Show are in the strip.
  await p13.click('#ghostBtn'); await p13.waitForSelector('#pickSheet:not([hidden])'); await p13.click('#pickHide'); await p13.waitForSelector('#pickSheet', { state: 'hidden' });
  g13 = await ghost13();
  check('no guide ghost: Hide in the strip hides it (same setting as with a guide)', !g13.shown && g13.btn === 'Before (X04): hidden ▾' && (await p13.evaluate(() => localStorage.getItem('pg.ghost.v1'))) === '"off"', JSON.stringify(g13));
  await p13.click('#shutter'); await namerDone13('');
  r13 = await all13();
  const x05f = 'NG-1_X05_Photo.' + ext13;
  check('no guide ghost: a photo taken with the ghost hidden has no partner', r13.some(r => r.file === x05f && !r.hasPair), JSON.stringify(r13.slice(-1)));
  await p13.click('#ghostBtn'); await p13.waitForSelector('#pickSheet:not([hidden])');
  check('no guide ghost: the strip then offers Show', (await t13('#pickHide')) === 'Show the ghost');
  await p13.click('#pickHide'); await p13.waitForSelector('#pickSheet', { state: 'hidden' });
  check('no guide ghost: Show clears the setting', (await p13.evaluate(() => localStorage.getItem('pg.ghost.v1'))) === null && (await ghost13()).shown);
  // Phone camera: the picked photo shows above the round button; the same button picks it.
  await setMode(p13, 'app');
  await p13.click('#ghostBtn'); await p13.waitForSelector('#pickSheet:not([hidden])');
  check('no guide ghost: phone camera strip has no Hide, says where it shows', await p13.locator('#pickHide').isHidden() && (await t13('#pickHint')) === 'It shows above the round button for your next photo, then it goes back to the last photo.');
  await tile13('X02');
  const app13 = await p13.evaluate(() => ({ text: document.getElementById('appText').textContent, btn: document.getElementById('ghostBtn').textContent, ghost: document.getElementById('ghost').hidden }));
  check('no guide ghost: phone camera shows X02 Side (cyan) above the button, no overlay', isColour(await pic13('appThumb'), 'cyan') && app13.ghost && app13.btn === 'Before (X02) ▾' &&
    app13.text === 'Tap the round button. Your camera app opens, then you name the photo here. Above: X02 Side, to match its angle.', JSON.stringify(app13));
  await p13.screenshot({ path: path.join(OUT, '45-no-guide-phone-camera.png') });
  await p13.setInputFiles('#fileCam', samplePath); await namerDone13('');
  r13 = await all13();
  const x02 = await idOf13('NG-1_X02_Side.jpg');
  check('no guide ghost: the phone camera photo X06 keeps X02 as its partner, and the pick is used up', r13.some(r => r.file === 'NG-1_X06_Photo.jpg' && r.pairWith === x02) && (await pickNow13()) === undefined, JSON.stringify(r13.slice(-1)));
  await setMode(p13, 'live');

  // Review: the before and after image uses the recorded partner; with none, the strip asks first.
  await p13.click('#reviewBtn'); await p13.waitForSelector('#v-review:not([hidden])');
  const sheet13 = async file => { await p13.locator('#photoList li[data-file="' + file + '"] button.thumb').click(); await p13.waitForSelector('#photoSheet:not([hidden])'); return !(await p13.locator('#psPair').isHidden()); };
  const closePs13 = async () => { await p13.click('#psClose'); await p13.waitForSelector('#photoSheet', { state: 'hidden' }); };
  const pairReady13 = async () => { await p13.waitForSelector('#pairSheet:not([hidden])'); await p13.waitForFunction(() => !document.getElementById('pairSave').disabled || /could not/.test(document.getElementById('pairStatus').textContent)); };
  check('no guide pair: an old photo (no partner field) still opens and offers the image', await sheet13('NG-1_X01_Corner.jpg') && (await t13('#psFile')) === 'NG-1_X01_Corner.jpg');
  await closePs13();
  await sheet13(x04f); await p13.click('#psPair'); await pairReady13();
  check('no guide pair: X04 goes straight to the image with its partner X01, named _vs_X01', (await t13('#pairFile')) === 'NG-1_X04_Corner_vs_X01.jpg' &&
    (await t13('#pairWhat')) === 'Left: NG-1_X01_Corner.jpg. Right: ' + x04f + '. A new picture made from the two; they are not changed.' && await p13.locator('#pairChange').isVisible(), await t13('#pairFile'));
  check('no guide pair: captions are X number and name', (await p13.getAttribute('#pairImg', 'alt')) === 'Before and after: X01: Corner, then X04: Corner', await p13.getAttribute('#pairImg', 'alt'));
  await p13.screenshot({ path: path.join(OUT, '46-no-guide-before-after.png') });
  const [d13] = await Promise.all([p13.waitForEvent('download'), p13.click('#pairSave')]);
  const pair13 = path.join(OUT, d13.suggestedFilename()); await d13.saveAs(pair13);
  const pm13 = await sharp(pair13).metadata(), am13 = await sharp(Buffer.from(px13)).metadata();
  const H13 = Math.min(480, am13.height, 2000), wa13 = Math.round(640 * H13 / 480), wb13 = Math.round(am13.width * H13 / am13.height), pad13 = Math.round(H13 * 0.02);
  const raw13 = await sharp(pair13).removeAlpha().raw().toBuffer();
  const at13 = (x, y) => { const i = (Math.round(y) * pm13.width + Math.round(x)) * 3; return [raw13[i], raw13[i + 1], raw13[i + 2]]; };
  const L13 = at13(pad13 + wa13 / 2, pad13 + H13 / 2), R13 = at13(pad13 * 2 + wa13 + wb13 / 2, pad13 + H13 / 2);
  check('no guide pair: Save gives NG-1_X04_Corner_vs_X01.jpg, X01 (magenta) left, X04 (green camera) right, hand-worked width',
    d13.suggestedFilename() === 'NG-1_X04_Corner_vs_X01.jpg' && pm13.format === 'jpeg' && pm13.width === pad13 * 3 + wa13 + wb13 &&
    L13[0] > 215 && L13[1] < 40 && L13[2] > 215 && R13[1] > 60 && R13[0] < 40 && R13[2] < 40, JSON.stringify([d13.suggestedFilename(), pm13.width, L13, R13]));
  await p13.click('#pairClose'); await p13.waitForSelector('#photoSheet:not([hidden])'); await closePs13();
  // X05 has no partner: the strip asks, marking the photo just before it (X04); X05 itself is not offered.
  await sheet13(x05f); await p13.click('#psPair'); await p13.waitForSelector('#pickSheet:not([hidden])');
  const s13b = await strip13();
  check('no guide pair: no partner, so the strip asks first; X04 (just before) marked, X05 itself left out', same(s13b, ['X06 Photo', 'X04 Corner *', 'X03 Top', 'X02 Side', 'X01 Corner']) && (await t13('#pickTitle')) === 'Which is the before photo?', JSON.stringify(s13b));
  await tile13('X03'); await pairReady13();
  const x03 = await idOf13('NG-1_X03_Top.jpg');
  check('no guide pair: picking X03 makes NG-1_X05_Photo_vs_X03.jpg and keeps X03 on X05 for next time',
    (await t13('#pairFile')) === 'NG-1_X05_Photo_vs_X03.jpg' && (await all13()).some(r => r.file === x05f && r.pairWith === x03), await t13('#pairFile'));
  await p13.click('#pairChange'); await p13.waitForSelector('#pickSheet:not([hidden])');
  check('no guide pair: Other before photo opens the strip with X03 marked', same(await strip13(), ['X06 Photo', 'X04 Corner', 'X03 Top *', 'X02 Side', 'X01 Corner']));
  await tile13('X01'); await pairReady13();
  check('no guide pair: changed to X01', (await t13('#pairFile')) === 'NG-1_X05_Photo_vs_X01.jpg');
  await p13.click('#pairClose'); await p13.waitForSelector('#photoSheet:not([hidden])'); await closePs13();
  // Renaming the before photo never changes the pair name (it uses the X number).
  await sheet13('NG-1_X01_Corner.jpg'); await p13.click('#psName'); await namerDone13('Corner before');
  await sheet13(x04f); await p13.click('#psPair'); await pairReady13();
  check('no guide pair: after renaming X01 to "Corner before" the name is still NG-1_X04_Corner_vs_X01.jpg', (await t13('#pairFile')) === 'NG-1_X04_Corner_vs_X01.jpg' &&
    (await p13.getAttribute('#pairImg', 'alt')) === 'Before and after: X01: Corner before, then X04: Corner', await p13.getAttribute('#pairImg', 'alt'));
  await p13.click('#pairClose'); await p13.waitForSelector('#photoSheet:not([hidden])'); await closePs13();
  // Partner deleted: X06's partner X02 goes, so X06 asks again.
  await sheet13('NG-1_X02_Side.jpg'); await p13.click('#psDelete'); await p13.waitForSelector('#dlg:not([hidden])'); await p13.click('#dlgOk'); await p13.waitForSelector('#photoSheet', { state: 'hidden' });
  await p13.waitForFunction(() => !document.querySelector('#photoList li[data-file="NG-1_X02_Side.jpg"]'));
  await sheet13('NG-1_X06_Photo.jpg'); await p13.click('#psPair'); await p13.waitForSelector('#pickSheet:not([hidden])');
  check('no guide pair: partner deleted, so the strip asks (X05 marked)', same(await strip13(), ['X05 Photo *', 'X04 Corner', 'X03 Top', 'X01 Corner-before'].map(s => s.replace('Corner-before', 'Corner before'))), JSON.stringify(await strip13()));
  await p13.click('#pickClose'); await p13.waitForSelector('#photoSheet:not([hidden])');
  check('no guide pair: Close in the strip goes back to the photo', (await t13('#psFile')) === 'NG-1_X06_Photo.jpg');
  check('no guide: a named photo offers Mark up too (v0.16.1)', (await t13('#psMark')) === 'Mark up' && await p13.locator('#psMark').isVisible());
  await p13.click('#psMark'); await p13.waitForSelector('#markSheet:not([hidden])');
  check('no guide: its marked copy is named <photo>_marked.jpg', (await t13('#markFile')) === 'Marked copy: NG-1_X06_Photo_marked.jpg', await t13('#markFile'));
  await p13.click('#markCancel'); await p13.waitForSelector('#photoSheet:not([hidden])');
  await closePs13();
  // Nothing else changed: names numbered as always, the other test untouched, same databases, no new settings key.
  r13 = await all13();
  check('no guide: photo names and X numbers as always; NG-2 untouched', same(r13.map(r => r.file), ['NG-1_X01_Corner-before.jpg', 'NG-1_X03_Top.jpg', 'NG-2_X01_Other.jpg', x04f, x05f, 'NG-1_X06_Photo.jpg']) &&
    !r13.find(r => r.file === 'NG-2_X01_Other.jpg').hasPair && !r13.find(r => r.file === 'NG-1_X03_Top.jpg').hasPair, JSON.stringify(r13.map(r => r.file)));
  const dbs13 = await p13.evaluate(async () => (await indexedDB.databases()).map(d => d.name + ' v' + d.version).sort());
  const keys13 = await p13.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('pg.')).sort());
  check('no guide: same databases (photo-guide v1, backup v1) and no new settings key', same(dbs13, ['photo-guide v1', 'photo-guide-backup v1']) && keys13.every(k => knownKeys.includes(k)), JSON.stringify([dbs13, keys13]));
  await ctx13.close();

  // 35. defect photo markup (v0.16.1, D45): an arrow, a circle or a freehand line drawn on a defect photo is saved as
  // a new copy named <photo>_marked.jpg; the photo itself never changes. The copy goes with the photo into Zip, the
  // backup folder and Send to Drive, and the photo log gives it its own row under the photo. Seed: test MK-1 stored
  // exactly as v0.15.0 stores it (no marked field, rule 12): PRE Front (not a defect, so no markup), defect D01 Crush
  // and its second photo D01 Crush_2, each a plain 1600 x 1200 cardboard-brown picture (R 176, G 140, B 96).
  // Hand-worked line width (D45): round(0.8% of 1600) = round(12.8) = 13 px; white edge round(0.4 x 13) = 5 px a side.
  const ctx14 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['camera'] });
  await ctx14.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('PG-Backup', { create: true });
    window.__shared = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: d => !!(d && d.files && d.files.length) });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { window.__shared.push(d.files.map(f => f.name + ' ' + f.type)); } });
  });
  const p14 = await ctx14.newPage();
  p14.on('pageerror', e => problems.push('pageerror (14): ' + e.message));
  p14.on('console', m => { if (m.type() === 'error') problems.push('console (14): ' + m.text()); });
  const t14 = sel => p14.locator(sel).innerText();
  const card = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: { r: 176, g: 140, b: 96 } } }).jpeg({ quality: 90 }).toBuffer();
  const cardHash = sha(card);
  await p14.goto(BASE); await p14.waitForSelector('#v-home:not([hidden])');
  await p14.evaluate(async b64 => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => {
      const t = db.transaction('photos', 'readwrite'), s = t.objectStore('photos');
      const blob = () => new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/jpeg' });
      const common = { testId: 'MK-1', guideName: 'Synthetic', stageNo: 1, stageCode: 'PRE', stageName: 'Before', mode: 'camera-app', width: 1600, height: 1200, note: '' };
      const add = (o, i) => { const b = blob(); s.add(Object.assign({ blob: b, thumb: b, bytes: b.size, takenAt: 1765500000000 + i * 1000 }, common, o)); };
      add({ stepNo: 1, stepName: 'Front', shot: 1, fileName: 'MK-1_PRE_01_Front.jpg' }, 0);
      add({ stepNo: 501, stepName: 'Crush', shot: 1, defectNo: 1, fileName: 'MK-1_PRE_D01_Crush.jpg' }, 1);
      add({ stepNo: 501, stepName: 'Crush', shot: 2, defectNo: 1, fileName: 'MK-1_PRE_D01_Crush_2.jpg' }, 2);
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
    db.close();
  }, card.toString('base64'));
  await p14.reload(); await p14.waitForSelector('#v-home:not([hidden])');
  const all14 = () => p14.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const q = db.transaction('photos').objectStore('photos').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    db.close();
    const hex = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))).map(x => x.toString(16).padStart(2, '0')).join('');
    return Promise.all(all.map(async x => ({ file: x.fileName, hash: await hex(x.blob), bytes: x.bytes, marked: x.marked ? { bytes: x.marked.bytes, size: x.marked.blob.size, type: x.marked.blob.type, shapes: x.marked.shapes.length, data: Array.from(new Uint8Array(await x.marked.blob.arrayBuffer())) } : null })));
  });
  const sheet14 = async file => { await p14.locator('#photoList li[data-file="' + file + '"] button.thumb').click(); await p14.waitForSelector('#photoSheet:not([hidden])'); };
  const closePs14 = async () => { await p14.click('#psClose'); await p14.waitForSelector('#photoSheet', { state: 'hidden' }); };
  await p14.locator('#testList li button', { hasText: 'MK-1' }).click(); await p14.waitForSelector('#v-review:not([hidden])');
  // From v0.16.1 every photo can be marked up (Brent, 13 Dec), not only defects. A guided shot's copy is named the same way.
  await sheet14('MK-1_PRE_01_Front.jpg');
  check('markup: a guided shot (not a defect) offers Mark up too', (await t14('#psMark')) === 'Mark up');
  await p14.click('#psMark'); await p14.waitForSelector('#markSheet:not([hidden])');
  check('markup: a guided shot\'s copy is named <photo>_marked.jpg', (await t14('#markFile')) === 'Marked copy: MK-1_PRE_01_Front_marked.jpg', await t14('#markFile'));
  await p14.click('#markCancel'); await p14.waitForSelector('#photoSheet:not([hidden])');
  await closePs14();
  await sheet14('MK-1_PRE_D01_Crush.jpg');
  check('markup: a defect photo offers Mark up, and has no marked copy yet', (await t14('#psMark')) === 'Mark up' && await p14.locator('#psMarked').isHidden());
  await p14.click('#psMark'); await p14.waitForSelector('#markSheet:not([hidden])');
  await p14.waitForFunction(() => document.getElementById('markStatus').textContent === 'Drag from where the arrow starts to the defect.');
  check('markup: screen names the copy it will make; Arrow picked, Undo and Save off', (await t14('#markFile')) === 'Marked copy: MK-1_PRE_D01_Crush_marked.jpg' &&
    (await p14.getAttribute('#markSheet [data-tool="arrow"]', 'aria-pressed')) === 'true' && await p14.locator('#markUndo').isDisabled() && await p14.locator('#markSave').isDisabled() && await p14.locator('#markRemove').isHidden(), await t14('#markFile'));
  // Photo pixels to screen points, worked out here from the canvas box: the photo is fitted whole and centred.
  const box14 = await p14.locator('#markCanvas').boundingBox();
  const s14 = Math.min(box14.width / 1600, box14.height / 1200), ox14 = box14.x + (box14.width - 1600 * s14) / 2, oy14 = box14.y + (box14.height - 1200 * s14) / 2;
  const at14 = (x, y) => [ox14 + x * s14, oy14 + y * s14];
  const drag14 = async (pts) => {
    await p14.mouse.move(...at14(...pts[0])); await p14.mouse.down();
    for (const q of pts.slice(1)) await p14.mouse.move(...at14(...q), { steps: 6 });
    await p14.mouse.up();
  };
  await drag14([[700, 700], [705, 702]]);   // a tap-sized drag: not a mark
  check('markup: a tap is not a mark', await p14.locator('#markUndo').isDisabled());
  await drag14([[200, 900], [800, 600]]);   // arrow, head at (800, 600)
  check('markup: an arrow turns on Undo and Save', !(await p14.locator('#markUndo').isDisabled()) && !(await p14.locator('#markSave').isDisabled()));
  await p14.click('#markSheet [data-tool="pen"]');
  await drag14([[300, 200], [400, 260], [500, 200]]);
  await p14.click('#markUndo');
  await p14.click('#markSheet [data-tool="circle"]');
  check('markup: tool hint follows the tool', (await t14('#markStatus')) === 'Drag across the defect to put an oval round it.');
  await drag14([[1000, 200], [1400, 500]]);   // oval in that box: centre (1200, 350), half-widths 200 and 150
  await p14.screenshot({ path: path.join(OUT, '44-markup-screen.png') });
  // Cancel with marks not saved asks first; Cancel in the question stays.
  await p14.click('#markCancel'); await p14.waitForSelector('#dlg:not([hidden])');
  check('markup: leaving with unsaved marks asks first', (await t14('#dlgMsg')) === 'Leave without saving these marks? The photo is not changed either way.');
  await p14.click('#dlgCancel');
  await p14.click('#markSave'); await p14.waitForSelector('#photoSheet:not([hidden])');
  check('markup: back on the photo with the copy named, button now Edit markup', (await t14('#psMarked')) === 'Marked copy: MK-1_PRE_D01_Crush_marked.jpg' && (await t14('#psMark')) === 'Edit markup' &&
    (await t14('#revStatus')) === 'MK-1_PRE_D01_Crush_marked.jpg saved. The photo itself is not changed.', await t14('#revStatus'));
  await closePs14();
  check('markup: the thumbnail carries a Marked tag', (await p14.locator('#photoList li[data-file="MK-1_PRE_D01_Crush.jpg"] .mtag').innerText()) === 'Marked' &&
    (await p14.locator('#photoList li[data-file="MK-1_PRE_01_Front.jpg"] .mtag').count()) === 0);
  let r14 = await all14();
  const d14 = r14.find(r => r.file === 'MK-1_PRE_D01_Crush.jpg');
  check('markup: every photo itself is byte-for-byte unchanged', r14.every(r => r.hash === cardHash), JSON.stringify(r14.map(r => r.hash.slice(0, 8))));
  check('markup: the copy is kept with the defect photo only, with its two marks', d14.marked && d14.marked.shapes === 2 && d14.marked.type === 'image/jpeg' && d14.marked.bytes === d14.marked.size &&
    r14.filter(r => r.marked).length === 1, JSON.stringify(d14.marked && { s: d14.marked.shapes, t: d14.marked.type }));
  const mBuf = Buffer.from(d14.marked.data), mm = await sharp(mBuf).metadata();
  check('markup: the copy is a JPEG at the photo\'s full size (1600 x 1200)', mm.format === 'jpeg' && mm.width === 1600 && mm.height === 1200, mm.format + ' ' + mm.width + ' x ' + mm.height);
  const raw14 = await sharp(mBuf).removeAlpha().raw().toBuffer();
  const px14 = (x, y) => { const i = (Math.round(y) * 1600 + Math.round(x)) * 3; return [raw14[i], raw14[i + 1], raw14[i + 2]]; };
  const near14 = (a, b, tol = 45) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
  const RED = [255, 31, 31], CARD = [176, 140, 96], WHITE = [255, 255, 255];
  // Arrow from (200, 900) to (800, 600): its middle (500, 750) is red. Its sides lie 9 px either way along the unit normal
  // (0.447, 0.894): half the line (6.5 px) plus half the white edge (2.5 px), so (504, 758) is white.
  check('markup: the arrow is red along its line', near14(px14(500, 750), RED), JSON.stringify(px14(500, 750)));
  check('markup: the arrow has a white edge', near14(px14(504, 758), WHITE, 60), JSON.stringify(px14(504, 758)));
  check('markup: the arrow head is filled at the tip end', near14(px14(790, 610), RED), JSON.stringify(px14(790, 610)));
  check('markup: the oval is red at its right and top (1400, 350) and (1200, 200)', near14(px14(1400, 350), RED) && near14(px14(1200, 200), RED), JSON.stringify([px14(1400, 350), px14(1200, 200)]));
  check('markup: inside the oval and away from the marks the photo shows as it was', near14(px14(1200, 350), CARD, 12) && near14(px14(100, 100), CARD, 12) && near14(px14(400, 250), CARD, 12),
    JSON.stringify([px14(1200, 350), px14(100, 100), px14(400, 250)]));

  // Zip: the copy goes right after its photo, and the photo log gives it its own row under the photo.
  const [zd14] = await Promise.all([p14.waitForEvent('download'), p14.click('#saveZip')]);
  const zp14 = path.join(OUT, 'MK-1.zip'); await zd14.saveAs(zp14);
  const z14 = JSON.parse(execFileSync('python3', ['-I', path.join(ROOT, 'tests', 'verify_zip.py'), zp14], { encoding: 'utf8' }));
  check('markup zip: photo, then its marked copy, then the next photo and the log', z14.bad === null && same(z14.names, ['MK-1/MK-1_PRE_01_Front.jpg', 'MK-1/MK-1_PRE_D01_Crush.jpg', 'MK-1/MK-1_PRE_D01_Crush_marked.jpg', 'MK-1/MK-1_PRE_D01_Crush_2.jpg', 'MK-1/MK-1_photo-log.csv']), JSON.stringify(z14.names));
  check('markup zip: the photo is the original, the copy is the stored copy', z14.hashes['MK-1/MK-1_PRE_D01_Crush.jpg'] === cardHash && z14.hashes['MK-1/MK-1_PRE_D01_Crush_marked.jpg'] === sha(mBuf));
  check('markup zip: the message counts the marked copy', (await t14('#revStatus')).startsWith('MK-1.zip is on its way to your Downloads: 3 photos, 1 marked copy and a photo log, '), await t14('#revStatus'));
  const csv14 = z14.csv.replace(/^﻿/, '').trim().split('\r\n');
  check('markup log: same header as before (no column added)', csv14[0] === '"test_id","sample_id","guide","stage_code","stage_name","shot_no","shot_name","extra_no","file_name","taken_local_time","camera","width_px","height_px","bytes","note","tool"');
  check('markup log: 5 lines, the copy\'s row right under its photo', csv14.length === 5 && csv14[2].includes('"MK-1_PRE_D01_Crush.jpg"') && csv14[3].includes('"MK-1_PRE_D01_Crush_marked.jpg"') && csv14[4].includes('"MK-1_PRE_D01_Crush_2.jpg"'), JSON.stringify(csv14));
  check('markup log: the copy\'s row says what it is a copy of, with its own size', csv14[3].startsWith('"MK-1","","Synthetic","PRE","Before","D01","Crush","1","MK-1_PRE_D01_Crush_marked.jpg",') &&
    csv14[3].endsWith('"marked copy of MK-1_PRE_D01_Crush.jpg","1600","1200","' + mBuf.length + '","","Photo Guide v0.18.0, created by Brent"'), csv14[3]);
  check('markup log: the photo\'s own row unchanged', csv14[2].includes('"phone camera","1600","1200","' + card.length + '","","Photo Guide v0.18.0, created by Brent"'), csv14[2]);

  // Backup folder: the copy is copied too.
  const folder14 = () => p14.evaluate(async () => {
    const out = [];
    async function walk(d, pre) { for await (const [n, h] of d.entries()) { if (h.kind === 'directory') await walk(h, pre + n + '/'); else out.push(pre + n + ' ' + (await h.getFile()).size); } }
    try { await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('PG-Backup'), ''); } catch (e) { return null; }
    return out.sort();
  });
  const wait14 = async (pred, label) => { for (let i = 0; i < 100; i++) { const f = await folder14(); if (f && pred(f)) return f; await p14.waitForTimeout(100); } check('markup backup: waited for ' + label, false, JSON.stringify(await folder14())); return await folder14(); };
  const jpgs = f => f.filter(x => x.includes('.jpg'));
  await p14.click('#revBack'); await p14.waitForSelector('#v-home:not([hidden])');
  await p14.click('#setupBtn'); await p14.waitForSelector('#v-setup:not([hidden])');
  await p14.click('#bkPick'); await p14.waitForFunction(() => document.getElementById('bkStatus').textContent.startsWith('Backup folder set'));
  let f14 = await wait14(f => f.length === 5, 'four files and the log');
  check('markup backup: the photos, the marked copy and the log are in the folder', same(jpgs(f14), ['MK-1/MK-1_PRE_01_Front.jpg ' + card.length, 'MK-1/MK-1_PRE_D01_Crush.jpg ' + card.length, 'MK-1/MK-1_PRE_D01_Crush_2.jpg ' + card.length, 'MK-1/MK-1_PRE_D01_Crush_marked.jpg ' + mBuf.length]), JSON.stringify(f14));
  await p14.click('#setupClose'); await p14.waitForSelector('#v-home:not([hidden])');
  await p14.locator('#testList li button', { hasText: 'MK-1' }).click(); await p14.waitForSelector('#v-review:not([hidden])');

  // Edit markup: the marks come back and can be undone; saving replaces the copy (in the app and in the folder).
  await sheet14('MK-1_PRE_D01_Crush.jpg'); await p14.click('#psMark'); await p14.waitForSelector('#markSheet:not([hidden])');
  await p14.waitForFunction(() => /arrow/.test(document.getElementById('markStatus').textContent));
  check('markup edit: the marks are back, Undo on, Save off until something changes, Remove offered', !(await p14.locator('#markUndo').isDisabled()) && await p14.locator('#markSave').isDisabled() && await p14.locator('#markRemove').isVisible());
  await p14.click('#markUndo');   // takes off the oval
  await p14.click('#markSave'); await p14.waitForSelector('#photoSheet:not([hidden])'); await closePs14();
  r14 = await all14();
  const e14 = r14.find(r => r.file === 'MK-1_PRE_D01_Crush.jpg');
  const raw14b = await sharp(Buffer.from(e14.marked.data)).removeAlpha().raw().toBuffer();
  const px14b = (x, y) => { const i = (y * 1600 + x) * 3; return [raw14b[i], raw14b[i + 1], raw14b[i + 2]]; };
  check('markup edit: the new copy has the arrow and no oval', e14.marked.shapes === 1 && near14(px14b(500, 750), RED) && near14(px14b(1400, 350), CARD, 12), JSON.stringify([px14b(500, 750), px14b(1400, 350)]));
  f14 = await wait14(f => f.some(x => x === 'MK-1/MK-1_PRE_D01_Crush_marked.jpg ' + e14.marked.bytes), 'new marked copy');
  check('markup edit: one marked copy in the folder, the new one', jpgs(f14).filter(x => x.includes('_marked')).length === 1, JSON.stringify(f14));

  // Renaming the defect: the copy takes the new name (it is named after the photo), in the folder too.
  await sheet14('MK-1_PRE_D01_Crush.jpg'); await p14.click('#psName');
  await p14.waitForSelector('#namer:not([hidden])'); await p14.fill('#namerName', 'Tear'); await p14.click('#namerSave'); await p14.waitForSelector('#namer', { state: 'hidden' });
  await sheet14('MK-1_PRE_D01_Tear.jpg');
  check('markup rename: the copy is now MK-1_PRE_D01_Tear_marked.jpg', (await t14('#psMarked')) === 'Marked copy: MK-1_PRE_D01_Tear_marked.jpg', await t14('#psMarked'));
  await closePs14();
  f14 = await wait14(f => f.some(x => x.startsWith('MK-1/MK-1_PRE_D01_Tear_marked.jpg ')) && !f.some(x => x.includes('Crush')), 'renamed copies');
  check('markup rename: the folder has the Tear copy, and no Crush files left', same(jpgs(f14), ['MK-1/MK-1_PRE_01_Front.jpg ' + card.length, 'MK-1/MK-1_PRE_D01_Tear.jpg ' + card.length, 'MK-1/MK-1_PRE_D01_Tear_2.jpg ' + card.length, 'MK-1/MK-1_PRE_D01_Tear_marked.jpg ' + e14.marked.bytes]), JSON.stringify(f14));

  // Send to Drive: the copy goes after its photo; the note counts 5 files (log, 3 photos, 1 copy) in one part.
  await p14.click('#sendDrive'); await p14.waitForFunction(() => window.__shared.length === 1);
  check('markup drive: log, photos and the copy after its photo', same(await p14.evaluate(() => window.__shared[0]), ['MK-1_photo-log.csv text/csv', 'MK-1_PRE_01_Front.jpg image/jpeg', 'MK-1_PRE_D01_Tear.jpg image/jpeg', 'MK-1_PRE_D01_Tear_marked.jpg image/jpeg', 'MK-1_PRE_D01_Tear_2.jpg image/jpeg']), JSON.stringify(await p14.evaluate(() => window.__shared[0])));
  check('markup drive: the message counts the copy', (await t14('#revStatus')) === 'MK-1 handed to the share menu: 3 photos, 1 marked copy and the photo log.', await t14('#revStatus'));

  // Deleting the photo says the copy goes too (answered No here).
  await sheet14('MK-1_PRE_D01_Tear.jpg'); await p14.click('#psDelete'); await p14.waitForSelector('#dlg:not([hidden])');
  check('markup: deleting the photo says its marked copy and both backup copies go too', (await t14('#dlgMsg')) === 'Delete MK-1_PRE_D01_Tear.jpg from this app? Its marked copy goes too. Both copies in the backup folder go too.', await t14('#dlgMsg'));
  await p14.click('#dlgCancel'); await p14.waitForSelector('#dlg', { state: 'hidden' }); await closePs14();

  // Remove marked copy: asks, then the copy goes from the app and the folder; the photo stays.
  await sheet14('MK-1_PRE_D01_Tear.jpg'); await p14.click('#psMark'); await p14.waitForSelector('#markSheet:not([hidden])');
  await p14.click('#markRemove'); await p14.waitForSelector('#dlg:not([hidden])');
  check('markup remove: asks first', (await t14('#dlgMsg')) === 'Remove the marked copy MK-1_PRE_D01_Tear_marked.jpg? The photo itself stays as it is. Its copy in the backup folder goes too.', await t14('#dlgMsg'));
  await p14.click('#dlgOk'); await p14.waitForSelector('#photoSheet:not([hidden])');
  check('markup remove: back on the photo, no copy, button says Mark up again', await p14.locator('#psMarked').isHidden() && (await t14('#psMark')) === 'Mark up');
  await closePs14();
  r14 = await all14();
  check('markup remove: no copy kept; photos unchanged', r14.every(r => !r.marked && r.hash === cardHash));
  f14 = await wait14(f => !f.some(x => x.includes('_marked')), 'copy removed');
  check('markup remove: the copy is gone from the folder, the photos stay', same(jpgs(f14), ['MK-1/MK-1_PRE_01_Front.jpg ' + card.length, 'MK-1/MK-1_PRE_D01_Tear.jpg ' + card.length, 'MK-1/MK-1_PRE_D01_Tear_2.jpg ' + card.length]), JSON.stringify(f14));
  const dbs14 = await p14.evaluate(async () => (await indexedDB.databases()).map(d => d.name + ' v' + d.version).sort());
  const keys14 = await p14.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('pg.')).sort());
  check('markup: same databases (photo-guide v1, backup v1) and no new settings key', same(dbs14, ['photo-guide v1', 'photo-guide-backup v1']) && keys14.every(k => knownKeys.includes(k)), JSON.stringify([dbs14, keys14]));
  await ctx14.close();

  // 36. photo stamp (v0.18.0, D46): text drawn on a copy named <photo>_stamped.jpg; the photo itself never changes.
  // Seed: test ST-1 stored exactly as v0.16.1 stores it (no stamp field, rule 12): PRE Front and defect D01 Crush with
  // a note, each the plain 1600 x 1200 cardboard picture (R 176, G 140, B 96) from 35. Clock zone UTC, so the time
  // 1765500000000 ms reads 2025-12-12 00:40 (1765500000 s = 20434 days x 86400 s + 2400 s).
  // Hand-worked box for the starter look (size 3%, background 60% black, bottom left, white text), 3 lines:
  //   text fs = round(3% x 1200) = 36 px; pad = round(0.5 x 36) = 18; line = round(1.3 x 36) = round(46.8) = 47;
  //   gap = round(2% x 1200) = 24; box height = 3 x 47 + 2 x 18 = 177; top = 1200 - 24 - 177 = 999; left = 24.
  //   Box colour over the card: 40% of the card = (70.4, 56, 38.4).
  const ctx15 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: ['camera'], timezoneId: 'UTC' });
  await ctx15.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('PG-Backup', { create: true });
    window.__shared = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: d => !!(d && d.files && d.files.length) });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { window.__shared.push(d.files.map(f => f.name + ' ' + f.type)); } });
  });
  const p15 = await ctx15.newPage();
  p15.on('pageerror', e => problems.push('pageerror (15): ' + e.message));
  p15.on('console', m => { if (m.type() === 'error') problems.push('console (15): ' + m.text()); });
  const t15 = sel => p15.locator(sel).innerText();
  await p15.goto(BASE); await p15.waitForSelector('#v-home:not([hidden])');
  await p15.evaluate(async b64 => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => {
      const t = db.transaction('photos', 'readwrite'), s = t.objectStore('photos');
      const blob = () => new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/jpeg' });
      const common = { testId: 'ST-1', guideName: 'Synthetic', stageNo: 1, stageCode: 'PRE', stageName: 'Before', mode: 'camera-app', width: 1600, height: 1200 };
      const add = (o, i) => { const b = blob(); s.add(Object.assign({ blob: b, thumb: b, bytes: b.size, takenAt: 1765500000000 + i * 60000 }, common, o)); };
      add({ stepNo: 1, stepName: 'Front', shot: 1, note: '', fileName: 'ST-1_PRE_01_Front.jpg' }, 0);
      add({ stepNo: 501, stepName: 'Crush', shot: 1, defectNo: 1, note: 'Corner crushed', fileName: 'ST-1_PRE_D01_Crush.jpg' }, 1);
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
    db.close();
  }, card.toString('base64'));
  await p15.reload(); await p15.waitForSelector('#v-home:not([hidden])');
  const all15 = () => p15.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('photo-guide'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const q = db.transaction('photos').objectStore('photos').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    db.close();
    const hex = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))).map(x => x.toString(16).padStart(2, '0')).join('');
    const bytes = async b => Array.from(new Uint8Array(await b.arrayBuffer()));
    return Promise.all(all.map(async x => ({ file: x.fileName, hash: await hex(x.blob), stamp: x.stamp, hasStampKey: 'stamp' in x,
      stamped: x.stamped ? { bytes: x.stamped.bytes, size: x.stamped.blob.size, type: x.stamped.blob.type, w: x.stamped.w, h: x.stamped.h, data: await bytes(x.stamped.blob) } : null,
      marked: x.marked ? { at: x.marked.at } : null })));
  });
  const rec15 = async file => (await all15()).find(r => r.file === file);
  const pxOf = async data => { const b = Buffer.from(data); return { raw: await sharp(b).removeAlpha().raw().toBuffer(), meta: await sharp(b).metadata() }; };
  const px15 = (img, x, y) => { const i = (y * 1600 + x) * 3; return [img.raw[i], img.raw[i + 1], img.raw[i + 2]]; };
  const near15 = (a, b, tol = 14) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
  const anyIn = (img, x0, y0, x1, y1, f) => { for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) if (f(px15(img, x, y))) return true; return false; };
  const sheet15 = async file => { await p15.locator('#photoList li[data-file="' + file + '"] button.thumb').click(); await p15.waitForSelector('#photoSheet:not([hidden])'); };
  const closePs15 = async () => { await p15.click('#psClose'); await p15.waitForSelector('#photoSheet', { state: 'hidden' }); };
  const waitRec15 = async (file, pred, label) => { for (let i = 0; i < 100; i++) { const r = await rec15(file); if (r && pred(r)) return r; await p15.waitForTimeout(100); } check('stamp: waited for ' + label, false); return rec15(file); };
  const CARD15 = [176, 140, 96], BOX15 = [70, 56, 38];

  // Setup: the starter look, nothing stored until something is changed.
  await p15.click('#setupBtn'); await p15.waitForSelector('#v-setup:not([hidden])');
  check('stamp setup: starter look (new photos not stamped, 3%, 60%, bottom left, white; ID, shot and time ticked)',
    !(await p15.isChecked('#stAuto')) && (await t15('#stSizeOut')) === '3%' && (await t15('#stBgOut')) === '60%' && (await p15.inputValue('#stPos')) === 'bl' && await p15.isChecked('input[name="stCol"][value="white"]') &&
    same(await p15.evaluate(() => Array.from(document.querySelectorAll('#stampBox [data-show]')).filter(b => b.checked).map(b => b.dataset.show)), ['id', 'shot', 'time']) && await p15.locator('#stOwn').isHidden());
  check('stamp setup: no settings key until something is changed', await p15.evaluate(() => localStorage.getItem('pg.stamp.v1') === null));
  await p15.locator('#stampBox').scrollIntoViewIfNeeded();
  await p15.locator('#stampBox').screenshot({ path: path.join(OUT, '45-stamp-setup.png') });
  await p15.click('#setupClose'); await p15.waitForSelector('#v-home:not([hidden])');

  // An old photo opens with the stamp off; turning it on makes the copy.
  await p15.locator('#testList li button', { hasText: 'ST-1' }).click(); await p15.waitForSelector('#v-review:not([hidden])');
  check('stamp: photos from v0.16.1 open unstamped, with no Stamp tag', (await p15.locator('#photoList .stag').count()) === 0);
  await sheet15('ST-1_PRE_01_Front.jpg');
  check('stamp: the photo sheet offers Stamp this photo, off', await p15.locator('#psStampRow').isVisible() && !(await p15.isChecked('#psStamp')) && await p15.locator('#psStamped').isHidden());
  await p15.click('#psStamp');
  await p15.waitForFunction(() => document.getElementById('revStatus').textContent.includes('made'));
  await p15.waitForSelector('#photoSheet:not([hidden])');
  check('stamp on: the sheet names the copy, the message says the photo is not changed',
    (await t15('#psStamped')) === 'Stamped copy: ST-1_PRE_01_Front_stamped.jpg (shown above).' && (await t15('#revStatus')) === 'ST-1_PRE_01_Front_stamped.jpg made. The photo itself is not changed.', await t15('#psStamped') + ' | ' + await t15('#revStatus'));
  check('stamp on: the picture is the stamped copy; its text is test ID, stage and shot, date and time',
    (await p15.getAttribute('#psImg', 'alt')) === 'Stamped copy. The stamp reads: ST-1 / PRE Before · 01 Front / 2025-12-12 00:40', await p15.getAttribute('#psImg', 'alt'));
  await p15.screenshot({ path: path.join(OUT, '46-stamp-photo-sheet.png') });
  await closePs15();
  check('stamp on: the thumbnail carries a Stamp tag', (await p15.locator('#photoList li[data-file="ST-1_PRE_01_Front.jpg"] .stag').innerText()) === 'Stamp' && (await p15.locator('#photoList .stag').count()) === 1);
  let r15 = await rec15('ST-1_PRE_01_Front.jpg');
  check('stamp on: stored as stamp: true, the photo itself byte-for-byte unchanged', r15.stamp === true && r15.hash === cardHash && (await rec15('ST-1_PRE_D01_Crush.jpg')).hasStampKey === false);
  let img15 = await pxOf(r15.stamped.data);
  check('stamp copy: a JPEG at the photo\'s full size (1600 x 1200)', img15.meta.format === 'jpeg' && img15.meta.width === 1600 && img15.meta.height === 1200 && r15.stamped.bytes === r15.stamped.size, img15.meta.width + ' x ' + img15.meta.height);
  check('stamp copy: box colour (60% black over the card) just inside the box at (30, 1005) and (30, 1170)', near15(px15(img15, 30, 1005), BOX15) && near15(px15(img15, 30, 1170), BOX15), JSON.stringify([px15(img15, 30, 1005), px15(img15, 30, 1170)]));
  check('stamp copy: card colour just outside the box: above it (30, 993), below it (30, 1182), left of it (16, 1100)', near15(px15(img15, 30, 993), CARD15) && near15(px15(img15, 30, 1182), CARD15) && near15(px15(img15, 16, 1100), CARD15),
    JSON.stringify([px15(img15, 30, 993), px15(img15, 30, 1182), px15(img15, 16, 1100)]));
  check('stamp copy: white text inside the box', anyIn(img15, 42, 1017, 600, 1158, c => c.every(v => v > 200)));
  check('stamp copy: the rest of the photo as it was (centre, top right, right of the box at 70% width)', near15(px15(img15, 800, 600), CARD15) && near15(px15(img15, 1590, 10), CARD15) && near15(px15(img15, 1130, 1100), CARD15));

  // Zip and the photo log.
  const [zd15] = await Promise.all([p15.waitForEvent('download'), p15.click('#saveZip')]);
  const zp15 = path.join(OUT, 'ST-1.zip'); await zd15.saveAs(zp15);
  const z15 = JSON.parse(execFileSync('python3', ['-I', path.join(ROOT, 'tests', 'verify_zip.py'), zp15], { encoding: 'utf8' }));
  check('stamp zip: photo, then its stamped copy, then the next photo and the log', z15.bad === null && same(z15.names, ['ST-1/ST-1_PRE_01_Front.jpg', 'ST-1/ST-1_PRE_01_Front_stamped.jpg', 'ST-1/ST-1_PRE_D01_Crush.jpg', 'ST-1/ST-1_photo-log.csv']), JSON.stringify(z15.names));
  check('stamp zip: the photo is the original, the copy is the stored copy', z15.hashes['ST-1/ST-1_PRE_01_Front.jpg'] === cardHash && z15.hashes['ST-1/ST-1_PRE_01_Front_stamped.jpg'] === sha(Buffer.from(r15.stamped.data)));
  check('stamp zip: the message counts the stamped copy', (await t15('#revStatus')).startsWith('ST-1.zip is on its way to your Downloads: 2 photos, 1 stamped copy and a photo log, '), await t15('#revStatus'));
  const csv15 = z15.csv.replace(/^﻿/, '').trim().split('\r\n');
  check('stamp log: 4 lines, the copy\'s row under its photo, saying what it is', csv15.length === 4 && csv15[2].startsWith('"ST-1","","Synthetic","PRE","Before","1","Front","1","ST-1_PRE_01_Front_stamped.jpg",') &&
    csv15[2].endsWith('"stamped copy of ST-1_PRE_01_Front.jpg","1600","1200","' + r15.stamped.bytes + '","","Photo Guide v0.18.0, created by Brent"'), JSON.stringify(csv15));

  // A new look in Setup: bar along the top, solid, yellow, 4%, and the note ticked. Opening Review makes the copies again.
  //   fs = round(4% x 1200) = 48; pad 24; line round(62.4) = 62; no gap; Front has 3 lines: 3 x 62 + 48 = 234 px tall.
  //   Crush (stamped below) has its note too: 4 x 62 + 48 = 296 px tall. Bar is the full 1600 px width.
  const oldAt15 = r15.stamped.bytes;
  await p15.click('#revBack'); await p15.waitForSelector('#v-home:not([hidden])');
  await p15.click('#setupBtn'); await p15.waitForSelector('#v-setup:not([hidden])');
  await p15.selectOption('#stPos', 'tb');
  await p15.locator('#stSize').fill('4'); await p15.locator('#stBg').fill('100');
  await p15.click('#stampBox label:has(input[name="stCol"][value="yellow"])');
  await p15.click('#stampBox label:has([data-show="note"])');
  check('stamp setup: changes are kept and shown', (await t15('#stSizeOut')) === '4%' && (await t15('#stBgOut')) === 'solid' &&
    (await t15('#stStatus')) === 'Saved. Photos already stamped take the new look when their test is next opened in Review or saved.' &&
    same(await p15.evaluate(() => JSON.parse(localStorage.getItem('pg.stamp.v1'))), { auto: false, show: { id: true, sample: false, shot: true, time: true, note: true, own: false }, own: '', size: 4, bg: 100, pos: 'tb', color: 'yellow' }),
    await p15.evaluate(() => localStorage.getItem('pg.stamp.v1')));
  await p15.locator('#stampBox').screenshot({ path: path.join(OUT, '47-stamp-setup-bar.png') });
  await p15.click('#setupClose'); await p15.waitForSelector('#v-home:not([hidden])');
  await p15.locator('#testList li button', { hasText: 'ST-1' }).click(); await p15.waitForSelector('#v-review:not([hidden])');
  r15 = await waitRec15('ST-1_PRE_01_Front.jpg', r => r.stamped && r.stamped.bytes !== oldAt15, 'new look');
  img15 = await pxOf(r15.stamped.data);
  check('stamp new look: solid black bar along the top, full width, 234 px tall', near15(px15(img15, 1590, 4), [0, 0, 0]) && near15(px15(img15, 4, 228), [0, 0, 0]) && near15(px15(img15, 1590, 240), CARD15) && near15(px15(img15, 30, 1005), CARD15),
    JSON.stringify([px15(img15, 1590, 4), px15(img15, 4, 228), px15(img15, 1590, 240), px15(img15, 30, 1005)]));
  check('stamp new look: yellow text in the bar', anyIn(img15, 24, 24, 700, 210, c => c[0] > 200 && c[1] > 170 && c[2] < 90));
  check('stamp new look: the photo itself still unchanged', r15.hash === cardHash);

  // Stamp every photo, from More. The defect's note shows as a 4th line.
  await p15.click('#revMoreBtn'); await p15.waitForSelector('#revMore:not([hidden])');
  await p15.click('#stampAll');
  await p15.waitForFunction(() => document.getElementById('revStatus').textContent.startsWith('Every photo'));
  check('stamp all: message and two Stamp tags', (await t15('#revStatus')) === 'Every photo is stamped (1 photo turned on). The photos themselves are not changed.' && (await p15.locator('#photoList .stag').count()) === 2, await t15('#revStatus'));
  let c15 = await rec15('ST-1_PRE_D01_Crush.jpg'), cimg15 = await pxOf(c15.stamped.data);
  check('stamp all: the defect\'s bar is 296 px tall (4 lines with its note)', near15(px15(cimg15, 1590, 290), [0, 0, 0]) && near15(px15(cimg15, 1590, 302), CARD15), JSON.stringify([px15(cimg15, 1590, 290), px15(cimg15, 1590, 302)]));
  await sheet15('ST-1_PRE_D01_Crush.jpg');
  check('stamp all: the defect\'s stamp reads its note', (await p15.getAttribute('#psImg', 'alt')) === 'Stamped copy. The stamp reads: ST-1 / PRE Before · D01 Crush / 2025-12-12 00:41 / Corner crushed', await p15.getAttribute('#psImg', 'alt'));

  // Mark up a stamped photo: one copy with both, still named _marked; no _stamped file for it.
  await p15.click('#psMark'); await p15.waitForSelector('#markSheet:not([hidden])');
  await p15.waitForFunction(() => document.getElementById('markStatus').textContent.startsWith('Drag from'));   // photo opened
  const box15 = await p15.locator('#markCanvas').boundingBox();
  const s15 = Math.min(box15.width / 1600, box15.height / 1200), ox15 = box15.x + (box15.width - 1600 * s15) / 2, oy15 = box15.y + (box15.height - 1200 * s15) / 2;
  await p15.mouse.move(ox15 + 200 * s15, oy15 + 900 * s15); await p15.mouse.down();
  await p15.mouse.move(ox15 + 800 * s15, oy15 + 600 * s15, { steps: 6 }); await p15.mouse.up();
  await p15.click('#markSave'); await p15.waitForSelector('#photoSheet:not([hidden])');
  await p15.waitForFunction(() => document.getElementById('psStamped').textContent.startsWith('The stamp is on'));
  check('stamp and markup: the sheet says the stamp is on the marked copy', (await t15('#psStamped')) === 'The stamp is on the marked copy, ST-1_PRE_D01_Crush_marked.jpg (shown above).', await t15('#psStamped'));
  await closePs15();
  c15 = await rec15('ST-1_PRE_D01_Crush.jpg'); cimg15 = await pxOf(c15.stamped.data);
  check('stamp and markup: the copy has the bar and the red arrow', near15(px15(cimg15, 1590, 4), [0, 0, 0]) && near15(px15(cimg15, 500, 750), [255, 31, 31], 40), JSON.stringify([px15(cimg15, 1590, 4), px15(cimg15, 500, 750)]));
  const [zd15b] = await Promise.all([p15.waitForEvent('download'), p15.click('#saveZip')]);
  const zp15b = path.join(OUT, 'ST-1b.zip'); await zd15b.saveAs(zp15b);
  const z15b = JSON.parse(execFileSync('python3', ['-I', path.join(ROOT, 'tests', 'verify_zip.py'), zp15b], { encoding: 'utf8' }));
  check('stamp and markup zip: Front_stamped, Crush_marked (with the stamp), no Crush_stamped', z15b.bad === null && same(z15b.names, ['ST-1/ST-1_PRE_01_Front.jpg', 'ST-1/ST-1_PRE_01_Front_stamped.jpg', 'ST-1/ST-1_PRE_D01_Crush.jpg', 'ST-1/ST-1_PRE_D01_Crush_marked.jpg', 'ST-1/ST-1_photo-log.csv']) &&
    z15b.hashes['ST-1/ST-1_PRE_D01_Crush_marked.jpg'] === sha(Buffer.from(c15.stamped.data)), JSON.stringify(z15b.names));
  const csv15b = z15b.csv.replace(/^﻿/, '').trim().split('\r\n');
  check('stamp and markup log: the copy\'s row says marked and stamped', csv15b.length === 5 && csv15b[4].includes('"marked and stamped copy of ST-1_PRE_D01_Crush.jpg","1600","1200","' + c15.stamped.bytes + '"'), JSON.stringify(csv15b));
  check('stamp and markup zip: the message counts each kind once', (await t15('#revStatus')).startsWith('ST-1.zip is on its way to your Downloads: 2 photos, 1 marked copy, 1 stamped copy and a photo log, '), await t15('#revStatus'));

  // Send to Drive: the copies go after their photos.
  await p15.click('#sendDrive'); await p15.waitForFunction(() => window.__shared.length === 1);
  check('stamp drive: log, then each photo and its copy', same(await p15.evaluate(() => window.__shared[0]), ['ST-1_photo-log.csv text/csv', 'ST-1_PRE_01_Front.jpg image/jpeg', 'ST-1_PRE_01_Front_stamped.jpg image/jpeg', 'ST-1_PRE_D01_Crush.jpg image/jpeg', 'ST-1_PRE_D01_Crush_marked.jpg image/jpeg']), JSON.stringify(await p15.evaluate(() => window.__shared[0])));

  // Backup folder: the stamped copy is copied too; taking the stamp off removes it there.
  const folder15 = () => p15.evaluate(async () => {
    const out = [];
    async function walk(d, pre) { for await (const [n, h] of d.entries()) { if (h.kind === 'directory') await walk(h, pre + n + '/'); else out.push(pre + n); } }
    try { await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('PG-Backup'), ''); } catch (e) { return null; }
    return out.sort();
  });
  const wait15 = async (pred, label) => { for (let i = 0; i < 100; i++) { const f = await folder15(); if (f && pred(f)) return f; await p15.waitForTimeout(100); } check('stamp backup: waited for ' + label, false, JSON.stringify(await folder15())); return folder15(); };
  await p15.click('#revBack'); await p15.waitForSelector('#v-home:not([hidden])');
  await p15.click('#setupBtn'); await p15.waitForSelector('#v-setup:not([hidden])');
  await p15.click('#bkPick'); await p15.waitForFunction(() => document.getElementById('bkStatus').textContent.startsWith('Backup folder set'));
  let f15 = await wait15(f => f.length === 5, 'four photos and the log');
  check('stamp backup: photos, the stamped copy, the marked copy and the log', same(f15, ['ST-1/ST-1_PRE_01_Front.jpg', 'ST-1/ST-1_PRE_01_Front_stamped.jpg', 'ST-1/ST-1_PRE_D01_Crush.jpg', 'ST-1/ST-1_PRE_D01_Crush_marked.jpg', 'ST-1/ST-1_photo-log.csv']), JSON.stringify(f15));
  await p15.click('#setupClose'); await p15.waitForSelector('#v-home:not([hidden])');
  await p15.locator('#testList li button', { hasText: 'ST-1' }).click(); await p15.waitForSelector('#v-review:not([hidden])');
  await sheet15('ST-1_PRE_01_Front.jpg'); await p15.click('#psStamp');
  await p15.waitForFunction(() => document.getElementById('revStatus').textContent.startsWith('Stamp taken off'));
  check('stamp off: message, sheet unticked, no copy line', (await t15('#revStatus')) === 'Stamp taken off ST-1_PRE_01_Front.jpg. The photo itself is not changed.' && !(await p15.isChecked('#psStamp')) && await p15.locator('#psStamped').isHidden(), await t15('#revStatus'));
  await closePs15();
  r15 = await rec15('ST-1_PRE_01_Front.jpg');
  check('stamp off: no stamp field and no copy kept; photo unchanged', r15.hasStampKey === false && r15.stamped === null && r15.hash === cardHash);
  f15 = await wait15(f => !f.some(x => x.includes('_stamped')), 'stamped copy removed');
  check('stamp off: the stamped copy is gone from the backup folder, the rest stay', same(f15, ['ST-1/ST-1_PRE_01_Front.jpg', 'ST-1/ST-1_PRE_D01_Crush.jpg', 'ST-1/ST-1_PRE_D01_Crush_marked.jpg', 'ST-1/ST-1_photo-log.csv']), JSON.stringify(f15));

  // Take the stamp off every photo: asks first; the marked copy goes back to having no stamp.
  await p15.click('#revMoreBtn'); await p15.waitForSelector('#revMore:not([hidden])');
  await p15.click('#stampNone'); await p15.waitForSelector('#dlg:not([hidden])');
  check('stamp none: asks first', (await t15('#dlgMsg')) === 'Take the stamp off 1 photo? Their stamped copies are removed, in the backup folder too. The photos themselves are not changed.', await t15('#dlgMsg'));
  await p15.click('#dlgOk');
  await p15.waitForFunction(() => document.getElementById('revStatus').textContent === 'Stamp taken off 1 photo. The photos themselves are not changed.');
  c15 = await rec15('ST-1_PRE_D01_Crush.jpg');
  check('stamp none: no stamps left; the marked copy is kept', (await p15.locator('#photoList .stag').count()) === 0 && c15.stamped === null && c15.marked !== null && c15.hash === cardHash, JSON.stringify([await p15.locator('#photoList .stag').count(), !!c15.stamped, c15.marked, c15.stamp]));

  // Stamp new photos: a photo taken with it on is stored with stamp: true and gets its copy.
  await p15.click('#revBack'); await p15.waitForSelector('#v-home:not([hidden])');
  await p15.click('#setupBtn'); await p15.waitForSelector('#v-setup:not([hidden])');
  await p15.click('#stReset');
  check('stamp setup: Starter look clears the stored settings', (await t15('#stStatus')) === 'Back to the starter look. Stamp new photos is off.' && await p15.evaluate(() => localStorage.getItem('pg.stamp.v1') === null) && (await p15.inputValue('#stPos')) === 'bl');
  await p15.click('#stAuto');
  await p15.click('#setupClose'); await p15.waitForSelector('#v-home:not([hidden])');
  await p15.evaluate(() => {
    localStorage.setItem('pg.mode.v1', JSON.stringify('app'));
    localStorage.setItem('pg.session.v1', JSON.stringify({ testId: 'ST-2', free: true, guide: { id: 'free', name: 'Named photos (no guide)', steps: [] }, stepIndex: 0, startedAt: 1765500000000 }));
  });
  await p15.reload(); await p15.waitForSelector('#v-home:not([hidden])');
  await p15.click('#openList .keep'); await p15.waitForSelector('#v-shoot:not([hidden])');
  const cardPath15 = path.join(OUT, 'stamp-card.jpg'); fs.writeFileSync(cardPath15, card);
  await p15.setInputFiles('#fileCam', cardPath15);
  await p15.waitForSelector('#namer:not([hidden])'); await p15.fill('#namerName', 'Side'); await p15.click('#namerSave'); await p15.waitForSelector('#namer', { state: 'hidden' });
  const n15 = await waitRec15('ST-2_X01_Side.jpg', r => r.stamped, 'new photo stamped');
  check('stamp new photos: stored with stamp: true and its copy made', n15.stamp === true && n15.stamped && n15.stamped.w === 1600 && n15.hash === cardHash);
  await p15.click('#reviewBtn'); await p15.waitForSelector('#v-review:not([hidden])');
  await sheet15('ST-2_X01_Side.jpg');
  await p15.waitForFunction(() => document.getElementById('psImg').alt.startsWith('Stamped'));
  check('stamp new photos: a named photo\'s stamp shows its X number and name', (await p15.getAttribute('#psImg', 'alt')).startsWith('Stamped copy. The stamp reads: ST-2 / X01 Side / '), await p15.getAttribute('#psImg', 'alt'));
  await closePs15();
  const dbs15 = await p15.evaluate(async () => (await indexedDB.databases()).map(d => d.name + ' v' + d.version).sort());
  check('stamp: same databases (photo-guide v1, backup v1)', same(dbs15, ['photo-guide v1', 'photo-guide-backup v1']), JSON.stringify(dbs15));
  await ctx15.close();

  // 14. works with no signal after the first visit
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload(); await page.waitForSelector('#v-home:not([hidden])');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  // A3. weak signal: the server answers only after 10 seconds. The page opens from the saved copy after about 3 seconds.
  slowMs = 10000;
  const tSlow = Date.now();
  let slowOk = false;
  try { await page.reload({ waitUntil: 'commit', timeout: 9000 }); await page.waitForSelector('#v-home:not([hidden])', { timeout: 9000 }); slowOk = true; } catch (e) { slowOk = false; }
  const slowTook = Date.now() - tSlow;
  console.log('INFO  weak-signal open took ' + slowTook + ' ms');
  check('weak signal: the app opens from its saved copy after about 3 seconds, not 10', slowOk && slowTook >= 2500 && slowTook < 8000, slowTook + ' ms');
  slowMs = 0;
  server.closeAllConnections(); server.close(); await new Promise(r => setTimeout(r, 200));
  let offlineOk = false;
  try { await page.reload(); await page.waitForSelector('#v-home:not([hidden])', { timeout: 8000 }); offlineOk = (await text('#ver')) === 'Proof v0.18.0' && (await page.locator('#testList li').count()) === 3; } catch (e) { offlineOk = false; }
  check('offline: the app and saved tests open with the web server switched off', offlineOk);

  check('no script errors during the whole run', problems.length === 0, problems.join(' || '));
} catch (err) {
  check('run finished without crashing', false, String(err && err.stack || err).slice(0, 600));
  try { await shot('99-crash'); } catch (e) { /* no screenshot */ }
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter(r => !r.ok);
console.log('\n' + (results.length - failed.length) + ' of ' + results.length + ' checks passed');
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
process.exit(failed.length ? 1 : 0);

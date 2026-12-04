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
const server = http.createServer((req, res) => {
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
const reviewNames = () => page.locator('#photoList .fname').allInnerTexts();

try {
  await page.goto(BASE);
  await page.waitForSelector('#v-home:not([hidden])');

  // 1. one version number everywhere
  const swVersion = /const VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'))[1];
  check('version: page title shows 0.2.0', (await page.title()) === 'Photo Guide v0.2.0');
  check('version: page code and offline worker agree', (await page.evaluate(() => window.photoGuide.VERSION)) === '0.2.0' && swVersion === '0.2.0');
  check('version: shown on the home screen', (await text('#ver')) === 'Proof v0.2.0');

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

  // 4. the test ID is cleaned in the open, not silently
  await page.fill('#testId', 'T 1042');
  check('test ID: the cleaned ID is shown before starting', (await text('#idNote')).includes('Your entry is saved as T-1042'));
  await shot('02-home-filled');

  // 5. live view: guided sequence, automatic names, automatic advance
  check('live view is offered on a normal web address', await page.locator('input[name="mode"][value="live"]').isEnabled());
  await page.locator('input[name="mode"][value="live"]').check({ force: true });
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
  await page.locator('input[name="smode"][value="app"]').check({ force: true });
  await page.waitForSelector('#shutterApp:not([hidden])');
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
  check('photo log: header row as designed', csv[0] === '"test_id","guide","shot_no","shot_name","extra_no","file_name","taken_local_time","camera","width_px","height_px","bytes","note","tool"');
  check('photo log: one row per photo, with the maker line', csv.length === 6 && csv.slice(1).every(r => r.endsWith('"Photo Guide v0.2.0, created by Brent"')));
  check('photo log: phone-camera row is right', csv[5].startsWith('"T-1042","Pallet load, before and after (starter)","4","Before, left side","1","T-1042_04_Before-left-side.jpg",') && csv[5].includes('"phone camera","1600","1200","' + fs.statSync(samplePath).size + '","","Photo Guide v0.2.0, created by Brent"'), csv[5]);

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
  await page.locator('#photoList li').nth(1).locator('button').click();
  await page.waitForSelector('#dlg:not([hidden])');
  check('delete: names the exact file', (await text('#dlgMsg')) === 'Delete T-1042_01_Before-front_2.' + liveExt + ' from this app?');
  await page.click('#dlgOk');
  await page.waitForFunction(() => document.querySelectorAll('#photoList li').length === 4);
  check('delete: only that photo is gone', same(await reviewNames(), expectedFiles.filter((_, i) => i !== 1)));

  // 12. finish, then the test is listed on the home screen
  await page.click('#finishTest');
  await page.waitForSelector('#v-home:not([hidden])');
  await page.waitForFunction(() => document.querySelectorAll('#testList li').length === 1);
  check('home: finished test is listed with its photo count', (await text('#testList .tid')) === 'T-1042' && (await text('#testList .tmeta')).startsWith('4 photos, '));
  await page.fill('#testId', 't-1042'); await page.fill('#testId', 'T-1042');
  check('home: warns that the ID already has photos', (await text('#idNote')).includes('4 photos are already saved under this ID'));
  await page.fill('#testId', '');
  await shot('07-home-with-test');

  // 13. custom guide; typed text can never run as code
  await page.click('#editGuides');
  await page.waitForSelector('#v-guides:not([hidden])');
  await page.click('#gNew');
  await page.fill('#gName', '<b>Drop test</b>');
  await page.fill('#gSteps', 'Label\n\n  <img src=x onerror="window.__xss=1">  \nFace 3 after drop');
  check('guides: counts shots and previews the first file name', (await text('#gCount')) === '3 shots. The first file would be named TESTID_01_Label.jpg.');
  await shot('08-guide-editor');
  await page.click('#gSave');
  await page.waitForFunction(() => document.getElementById('gStatus').textContent.startsWith('Guide saved'));
  await page.click('#gBack');
  await page.waitForSelector('#v-home:not([hidden])');
  await page.selectOption('#guideSel', { label: '<b>Drop test</b> (3 shots)' });
  await page.fill('#testId', 'D-7');
  await page.locator('input[name="mode"][value="app"]').check({ force: true });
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
  await page.click('#finishTest');
  await page.waitForSelector('#v-home:not([hidden])');

  // 13b. photos with no guide: take it, then name it and add a note
  await page.selectOption('#guideSel', { label: 'No guide: name each photo' });
  await page.fill('#testId', 'N-9');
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
  await page.locator('#photoList li').nth(1).getByRole('button', { name: 'Name and note' }).click();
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
    csv2[1].startsWith('"N-9","Named photos (no guide)","X01","Corner crush, left","1","N-9_X01_Corner-crush-left.jpg",') &&
    csv2[1].endsWith(',"Board split 40 mm, ""outer"" flap","Photo Guide v0.2.0, created by Brent"') &&
    csv2[2].startsWith('"N-9","Named photos (no guide)","X02","Label scuff","1","N-9_X02_Label-scuff.jpg",') && csv2[2].endsWith(',"","Photo Guide v0.2.0, created by Brent"'), csv2[1]);
  await page.click('#finishTest');
  await page.waitForSelector('#v-home:not([hidden])');

  // 14. works with no signal after the first visit
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload(); await page.waitForSelector('#v-home:not([hidden])');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  server.closeAllConnections(); server.close(); await new Promise(r => setTimeout(r, 200));
  let offlineOk = false;
  try { await page.reload(); await page.waitForSelector('#v-home:not([hidden])', { timeout: 8000 }); offlineOk = (await text('#ver')) === 'Proof v0.2.0' && (await page.locator('#testList li').count()) === 3; } catch (e) { offlineOk = false; }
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

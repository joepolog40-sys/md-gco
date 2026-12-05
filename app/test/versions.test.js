'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { isNewer, pickAsset, describeRelease, describeLatest } = require('../src/main/versions');

test('comparaison de versions', () => {
  assert.equal(isNewer('1.10.0', '1.9.3'), true);
  assert.equal(isNewer('1.2.1', '1.2.1'), false);
  assert.equal(isNewer('1.2.0', '1.2.1'), false);
  assert.equal(isNewer('v2.0.0', '1.99.99'), true);
});

const release = { name: 'App MD', tag_name: 'app-v20', html_url: 'https://x', assets: [
  { name: 'MD-1.3.0-universal.dmg', browser_download_url: 'u-mac', size: 1 },
  { name: 'MD-1.3.0-win.zip', browser_download_url: 'u-zip', size: 1 },
  { name: 'MD.Setup.1.3.0.exe', browser_download_url: 'u-exe', size: 1 }] };

test('bon installeur selon le système', () => {
  assert.equal(pickAsset(release.assets, 'darwin').browser_download_url, 'u-mac');
  assert.equal(pickAsset(release.assets, 'win32').browser_download_url, 'u-exe');
});

test('lecture de la dernière version publiée', () => {
  const r = describeRelease(release, '1.2.1', 'win32');
  assert.equal(r.latest, '1.3.0'); assert.equal(r.newer, true); assert.equal(r.url, 'u-exe');
  assert.equal(describeRelease(release, '1.3.0', 'darwin').newer, false);
});

test('liste de releases : Mac prend la dernière qui a un .dmg', () => {
  const win = { name: 'App MD', tag_name: 'app-v58', html_url: 'p58', assets: [
    { name: 'MD-1.10.3-win.zip', browser_download_url: 'z', size: 1 }, { name: 'MD.Setup.1.10.3.exe', browser_download_url: 'e3', size: 1 }] };
  const both = { name: 'App MD', tag_name: 'app-v51', html_url: 'p51', assets: [
    { name: 'MD-1.9.10-universal.dmg', browser_download_url: 'd', size: 1 }, { name: 'MD.Setup.1.9.10.exe', browser_download_url: 'e', size: 1 }] };
  assert.equal(describeLatest([win, both], '1.9.0', 'win32').url, 'e3');
  const m = describeLatest([win, both], '1.9.0', 'darwin');
  assert.equal(m.latest, '1.9.10'); assert.equal(m.url, 'd'); assert.equal(m.newer, true);
  assert.equal(describeLatest([win], '1.9.0', 'darwin').newer, false);
  assert.equal(describeLatest(win, '1.10.2', 'win32').newer, true);
});

test('nouveautés : toutes les versions depuis la mienne, la plus récente d\'abord', () => {
  const { notesSince, releaseNotes } = require('../src/main/versions');
  const R = (v, notes) => ({ name: 'App MD', tag_name: 'x', body: notes == null ? 'Installeurs' : `<!-- notes -->\n${notes}\n<!-- /notes -->\nInstalleurs`, assets: [{ name: `MD.Setup.${v}.exe`, browser_download_url: `u${v}` }, { name: `MD-${v}-win.zip` }] });
  const list = [R('1.11.1', '- ✨ b'), R('1.11.0', '- ✨ a'), R('1.10.4'), R('1.10.3', '- 🐞 vieux')];
  assert.equal(releaseNotes('rien'), '');
  assert.deepEqual(notesSince(list, '1.10.4', '1.11.1').map(n => n.version), ['1.11.1', '1.11.0']);
  assert.deepEqual(notesSince(list, '1.11.0', '1.11.1').map(n => n.text), ['- ✨ b']);
  assert.equal(describeLatest(list, '1.10.4', 'win32').notes.length, 2);
});

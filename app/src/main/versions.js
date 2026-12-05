// Comparaison de versions et choix de l'installeur (fonctions pures, testées).
'use strict';

const parts = v => String(v || '').replace(/^[^\d]*/, '').split('.').map(x => parseInt(x, 10) || 0);

/** true si a est plus récent que b (1.10.0 > 1.9.3). */
function isNewer(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return false;
}

/** Installeur adapté au système : .dmg (Mac), .exe (Windows), sinon AppImage/zip. */
function pickAsset(assets, platform) {
  const want = platform === 'darwin' ? /\.dmg$/i : platform === 'win32' ? /\.exe$/i : /\.(AppImage|zip)$/i;
  return (assets || []).find(a => want.test(a.name)) || null;
}

/** Lit une réponse « release » de GitHub. */
function describeRelease(release, current, platform) {
  const a = pickAsset(release.assets, platform);
  const latest = (a && (a.name.match(/(\d+\.\d+\.\d+)/) || [])[1]) || String(release.name || '').replace(/^\D*/, '') || release.tag_name;
  return { current, latest, newer: !!a && isNewer(latest, current), name: a && a.name, url: a && a.browser_download_url, size: a && a.size, page: release.html_url, date: release.published_at };
}

/** Liste de releases (GitHub /releases) : la version la plus récente qui a un installeur pour ce système.
 *  (Mac : les installeurs .dmg ne sont pas dans chaque release.) */
function describeLatest(releases, current, platform) {
  const list = (Array.isArray(releases) ? releases : [releases]).filter(r => r && !r.draft && !r.prerelease);
  let best = null;
  for (const r of list) {
    const d = describeRelease(r, current, platform);
    if (d.url && (!best || isNewer(d.latest, best.latest))) best = d;
  }
  const out = best || { current, latest: current, newer: false, page: list[0] && list[0].html_url };
  out.notes = notesSince(list, current, out.latest);
  return out;
}

/** Texte des nouveautés d'une release (entre <!-- notes --> et <!-- /notes --> dans la description GitHub). */
function releaseNotes(body) {
  const m = String(body || '').match(/<!--\s*notes\s*-->([\s\S]*?)<!--\s*\/notes\s*-->/i);
  return m ? m[1].trim() : '';
}

/** Version d'une release (nom d'un installeur, sinon titre / tag). */
function releaseVersion(r) {
  for (const a of r.assets || []) { const m = a.name.match(/(\d+\.\d+\.\d+)/); if (m) return m[1]; }
  const m = String(r.name || '').match(/(\d+\.\d+\.\d+)/); return m ? m[1] : null;
}

/** Nouveautés de toutes les versions plus récentes que la mienne (jusqu'à latest), la plus récente d'abord. */
function notesSince(releases, current, latest) {
  const seen = new Set(), out = [];
  for (const r of releases || []) {
    const v = releaseVersion(r), text = releaseNotes(r.body);
    if (!v || !text || seen.has(v) || !isNewer(v, current) || isNewer(v, latest)) continue;
    seen.add(v); out.push({ version: v, date: r.published_at || null, text });
  }
  return out.sort((a, b) => (isNewer(a.version, b.version) ? -1 : 1));
}

module.exports = { isNewer, pickAsset, describeRelease, describeLatest, releaseNotes, notesSince };

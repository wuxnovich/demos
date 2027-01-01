// scripts/photos-batch.mjs
// Пакетный сбор фото: запускает fetch-photos.mjs для каждого слага из
// data/slug-map.json, которого ещё нет в data/photos.md.
// Запуск: node scripts/photos-batch.mjs --limit 5

import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

const argv = process.argv.slice(2);
const li = argv.indexOf('--limit');
const LIMIT = li >= 0 ? Number(argv[li + 1]) || 5 : 9999;

function loadSlugMap() {
  if (!fs.existsSync('data/slug-map.json')) return {};
  try { return JSON.parse(fs.readFileSync('data/slug-map.json', 'utf8')); } catch { return {}; }
}
function photosHasSlug(slug) {
  if (!fs.existsSync('data/photos.md')) return false;
  return fs.readFileSync('data/photos.md', 'utf8').includes(`## ${slug}`);
}
function cityForId(id) {
  const lines = fs.readFileSync('local businesses.md', 'utf8').split(/\r?\n/).filter(Boolean);
  const line = lines.find(l => l.includes(`/firm/${id}`));
  const m = line && line.match(/2gis\.ru\/([^/]+)\/firm/);
  return m ? m[1] : 'moscow';
}

const slugMap = loadSlugMap();
const entries = Object.entries(slugMap);
let done = 0;
for (const [id, slug] of entries) {
  if (done >= LIMIT) break;
  if (photosHasSlug(slug)) { console.log('skip (already):', slug); continue; }
  const city = cityForId(id);
  const url = `https://2gis.ru/${city}/firm/${id}`;
  console.log(`\n=== ${slug} (${id}) ===`);
  const r = spawnSync(process.execPath, ['scripts/fetch-photos.mjs', slug, url], {
    stdio: 'inherit',
    cwd: process.cwd()
  });
  if (r.status !== 0) console.log('  fetch-photos exited with code', r.status);
  done++;
}
console.log(`\nГотово. Обработано в этом запуске: ${done}.`);

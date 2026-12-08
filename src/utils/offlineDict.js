/**
 * Офлайн-словарь читалки: словарь пары языков целиком скачивается с сервера
 * (GET /api/reader/offline-dict) и хранится в IndexedDB — перевод слова работает без сети.
 */
import { downloadOfflineDict } from '../api/readerApi.js';

const DB_NAME = 'seashell-offline-dict';
const STORE = 'dicts';

/** key "en-ru" → разобранный словарь */
const loaded = new Map();
/** Пары, для которых на сервере словаря нет (не спрашиваем повторно в этой сессии). */
const missing = new Set();
const pending = new Map();

/** Открывает базу; если хранилища в ней нет (база создана чужим open), поднимает версию и создаёт его. */
function openDb(version) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, version);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
    };
    req.onsuccess = () => {
      const db = req.result;
      if (db.objectStoreNames.contains(STORE)) return resolve(db);
      const next = db.version + 1;
      db.close();
      return resolve(openDb(next));
    };
    req.onerror = () => reject(req.error);
  });
}

function idb(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const out = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(out?.result ?? null);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

const pairKey = (src, dst) => `${src}-${dst}`;

async function loadDict(key) {
  if (loaded.has(key)) return loaded.get(key);
  const row = await idb('readonly', (s) => s.get(key)).catch(() => null);
  if (!row?.json) return null;
  const dict = JSON.parse(row.json);
  loaded.set(key, dict);
  return dict;
}

/** Скачивает словарь пары, если его ещё нет на устройстве. Ошибки не пробрасывает. */
export function ensureOfflineDict(src, dst) {
  if (!src || !dst || src === dst) return Promise.resolve(false);
  const key = pairKey(src, dst);
  if (loaded.has(key)) return Promise.resolve(true);
  if (missing.has(key)) return Promise.resolve(false);
  if (pending.has(key)) return pending.get(key);
  const p = (async () => {
    if (await loadDict(key)) return true;
    const json = await downloadOfflineDict(src, dst);
    if (!json) {
      missing.add(key);
      return false;
    }
    const dict = JSON.parse(json);
    await idb('readwrite', (s) => s.put({ key, json, savedAt: Date.now() }));
    loaded.set(key, dict);
    return true;
  })()
    .catch(() => false)
    .finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

/** Грубые английские основы: books → book, studied → study, running → run. */
function englishStems(w) {
  const out = [];
  const add = (s) => s.length > 1 && !out.includes(s) && out.push(s);
  if (w.endsWith("'s")) add(w.slice(0, -2));
  if (w.endsWith('ies')) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('es')) add(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
  if (w.endsWith('ied')) add(`${w.slice(0, -3)}y`);
  for (const suf of ['ed', 'ing', 'er', 'est', 'ly']) {
    if (!w.endsWith(suf)) continue;
    const base = w.slice(0, -suf.length);
    add(base);
    add(`${base}e`);
    if (/([b-df-hj-np-tv-z])\1$/.test(base)) add(base.slice(0, -1));
  }
  return out;
}

function candidates(word, src) {
  const w = String(word).trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const lower = w.toLowerCase();
  const out = [w, lower, lower.charAt(0).toUpperCase() + lower.slice(1)];
  if (src === 'en') out.push(...englishStems(lower));
  return [...new Set(out)].filter(Boolean);
}

/** Язык слова по алфавиту — для книг, у которых язык не указан. */
export function guessWordLang(word) {
  const w = String(word);
  if (/[\u3040-\u30ff]/.test(w)) return 'ja';
  if (/[\u0400-\u04ff]/.test(w)) return 'ru';
  if (/[\u0600-\u06ff]/.test(w)) return 'ar';
  if (/^[\p{Script=Latin}'’\-\s]+$/u.test(w)) return 'en';
  return null;
}

/** @returns {Promise<{word: string, translations: string[]}|null>} */
export async function lookupOfflineDict(word, { src, dst } = {}) {
  if (!src || !dst) return null;
  const dict = await loadDict(pairKey(src, dst)).catch(() => null);
  if (!dict) return null;
  for (const w of candidates(word, src)) {
    const e = dict[w];
    if (e?.t?.length) return { word: w, translations: e.t };
  }
  return null;
}

/** Фраза без машинного перевода — пословный перевод по словарю: «into → в · obstacle → препятствие». */
export async function glossPhraseOffline(phrase, langs) {
  const words = String(phrase).split(/\s+/).filter(Boolean).slice(0, 8);
  const parts = [];
  for (const word of words) {
    const hit = await lookupOfflineDict(word, langs);
    if (hit) parts.push(`${word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')} → ${hit.translations[0]}`);
  }
  return parts.length ? parts.join(' · ') : null;
}

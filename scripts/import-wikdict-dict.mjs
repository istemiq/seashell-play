#!/usr/bin/env node
/**
 * WikDict SQLite → компактный JSON для /api/reader/define и офлайн-словаря читалки.
 * Использование:
 *   node scripts/import-wikdict-dict.mjs <src>-<dst> <path-to-sqlite3>
 * Пример:
 *   node scripts/import-wikdict-dict.mjs en-es C:/tmp/en-es.sqlite3
 * Результат: server/dictionaries/<src>-<dst>.json = {word: {t: [trans…]}}
 * Дампы: https://download.wikdict.com/dictionaries/sqlite/2/<src>-<dst>.sqlite3
 * Лицензия данных: CC BY-SA (Викисловарь) — атрибуция в попапе слова.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const [pair, dbPath] = process.argv.slice(2);
if (!/^[a-z]{2}-[a-z]{2}$/.test(pair || '') || !dbPath) {
  console.error('usage: import-wikdict-dict.mjs <src>-<dst> <sqlite3-file>');
  process.exit(1);
}

const MAX_TRANSLATIONS = 6;
// Вики-разметка в переводах: «[[d']]acqua» → «d'acqua», «[un] agua» → «agua».
const clean = (s) =>
  String(s)
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const db = new DatabaseSync(dbPath, { readOnly: true });
const rows = db
  .prepare('SELECT written_rep, trans_list FROM simple_translation ORDER BY rel_importance DESC')
  .all();
const out = Object.create(null);
let count = 0;
for (const { written_rep: word, trans_list: list } of rows) {
  if (!word || word.length > 80 || out[word]) continue;
  const tr = [];
  for (const raw of String(list ?? '').split(' | ')) {
    const t = clean(raw);
    if (t && t.length <= 120 && !tr.includes(t)) tr.push(t);
    if (tr.length >= MAX_TRANSLATIONS) break;
  }
  if (!tr.length) continue;
  out[word] = { t: tr };
  count += 1;
}

const dest = path.join('server', 'dictionaries', `${pair}.json`);
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out));
console.log(`${pair}: ${count} entries -> ${dest} (${(fs.statSync(dest).size / 1024 / 1024).toFixed(1)} MB)`);

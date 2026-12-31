#!/usr/bin/env node
/**
 * Оффлайн-проверка логики навигации (без браузера): мокаем window.history
 * и прогоняем appHistoryIndex / preserveRouterHistoryIndex / useNavigateHome.
 * Запуск: node scripts/test-navigation.mjs
 */
let failures = 0;
const ok = (name) => console.log('  ok', name);
const bad = (name, extra = '') => {
  failures += 1;
  console.error('FAIL', name, extra);
};

// --- Мок окружения до импорта модуля ---
const calls = [];
const hist = {
  state: null,
  __stack: [],
  pushState(state, title, url) {
    hist.__stack.push(state);
    hist.state = state;
    calls.push(['pushState', state, url]);
  },
  replaceState(state, title, url) {
    hist.state = state;
    calls.push(['replaceState', state, url]);
  },
};
const listeners = {};
globalThis.window = {
  history: hist,
  location: { hash: '#/' },
  addEventListener: (ev, fn) => {
    (listeners[ev] = listeners[ev] || []).push(fn);
  },
};

const { appHistoryIndex, preserveRouterHistoryIndex } = await import(
  '../src/utils/useNavigateBackOrHome.js'
);

// --- appHistoryIndex ---
hist.state = { idx: 3 };
if (appHistoryIndex() !== 3) bad('idx=3 → 3', `got ${appHistoryIndex()}`); else ok('idx=3 → 3');

hist.state = { idx: 0 };
if (appHistoryIndex() !== 0) bad('idx=0 → 0'); else ok('idx=0 → 0');

hist.state = { usr: { x: 1 } }; // запись словаря без idx
if (appHistoryIndex() !== 0) bad('no-idx → 0'); else ok('no-idx → 0');

hist.state = null;
if (appHistoryIndex() !== 0) bad('null state → 0'); else ok('null state → 0');

// --- preserveRouterHistoryIndex ---
preserveRouterHistoryIndex();

// Ручной pushState из карточки слова: в записи нет idx — должен унаследовать от роутера.
hist.state = { idx: 2, usr: { path: '/dictionary' } };
hist.pushState({ seashellDictWord: 1 }, '', '#/dictionary/word/42');
if (hist.state?.idx !== 2) {
  bad('pushState merged idx', JSON.stringify(hist.state));
} else if (hist.state?.seashellDictWord !== 1) {
  bad('pushState kept custom state', JSON.stringify(hist.state));
} else {
  ok('ручной pushState наследует idx роутера');
}

// Запись роутера (с idx) — не трогаем.
hist.pushState({ idx: 3, usr: { path: '/practice' } }, '', '#/practice');
if (hist.state?.idx !== 3) bad('router record untouched'); else ok('запись роутера не затирается');

// Стейт-примитив (строка) — пропускаем без объединения.
hist.pushState('plain', '', '#/x');
if (hist.state !== 'plain') bad('primitive state passthrough'); else ok('примитивный state проходит как есть');

// Нет текущего idx — ничего не подмешиваем.
hist.state = { seashellDictWord: 1 };
hist.pushState({ another: 2 }, '', '#/y');
if (hist.state?.idx !== undefined || hist.state?.another !== 2) {
  bad('no current idx → no merge');
} else ok('нет idx у роутера — state не меняется');

// Идемпотентность: повторный вызов не наворачивает второй гард.
const before = hist.pushState;
preserveRouterHistoryIndex();
if (hist.pushState !== before) bad('guard idempotent'); else ok('guard идемпотентен');

console.log(`\n${failures ? 'FAILED' : 'OK'} — ${failures} ошибок`);
process.exit(failures ? 1 : 0);

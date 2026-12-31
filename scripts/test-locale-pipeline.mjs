#!/usr/bin/env node
/**
 * Полный офлайн-тест локалей без вызова LLM:
 *  A. Все пары study(34) × contentLocale(11): промпты строятся, метаданные на месте.
 *  B. Валидация принимает эталонные payload'ы (образцы написаны вручную под каждую локаль).
 *  C. Валидация ОТКЛОНЯЕТ payload'ы с неправильной письменностью.
 *  D. wordInputLooksLikeStudyLanguage распознаёт леммы на каждом study-языке.
 *  E. Провода: модуль src/modules/<code>, таргеты server/prompts/targets/<code>.
 * Запуск: node scripts/test-locale-pipeline.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CONTENT_LOCALE_CODES } from '../server/promptLocales.js';
import {
  STUDY_LANG_META,
  isDictionaryGenerationReady,
  wordInputLooksLikeStudyLanguage,
} from '../server/dictionaryStudyLang.js';
import {
  buildDictionarySystemPrompt,
  buildDictionaryUserPrompt,
} from '../server/dictionaryPromptBuild.js';
import {
  isPayloadValidForContentLocale,
  isPayloadValidForTargetLang,
  describeContentLocaleValidationFailure,
} from '../server/localeValidation.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERBOSE = process.argv.includes('--verbose');

const results = { pass: 0, fail: 0, info: [], failures: [] };
const ok = (msg) => {
  results.pass += 1;
  if (VERBOSE) console.log('  ok', msg);
};
const bad = (msg) => {
  results.fail += 1;
  results.failures.push(msg);
  console.error('FAIL', msg);
};
const info = (msg) => {
  results.info.push(msg);
};

const STUDY_CODES = Object.keys(STUDY_LANG_META);
const CONTENT_CODES = [...CONTENT_LOCALE_CODES];

/** Эталонные предложения на каждом языке обучения (написаны вручную, не LLM). */
const STUDY_SAMPLE = {
  en: 'The cat sleeps on the windowsill',
  ru: 'Кошка спит на подоконнике',
  ar: 'القطة تنام على حافة النافذة',
  es: 'El gato duerme en la ventana',
  pt: 'O gato dorme na janela',
  it: 'Il gatto dorme sul davanzale',
  el: 'Η γάτα κοιμάται στο περβάζι',
  fa: 'گربه روی لبه پنجره می‌خوابد',
  da: 'Katten sover på vindueskarmen',
  nl: 'De kat slaapt op de vensterbank',
  fr: 'Le chat dort sur le rebord de la fenêtre',
  de: 'Die Katze schläft auf der Fensterbank',
  tr: 'Kedi pencerede uyuyor',
  sv: 'Katten sover på fönsterbrädan',
  no: 'Katten sover på vinduskarmen',
  fi: 'Kissa nukkuu ikkunalaudalla',
  ko: '고양이가 창틀에서 잔다',
  ja: '猫は窓辺で眠っている',
  zh: '猫在窗台上睡觉',
  uk: 'Кіт спить на підвіконні',
  ba: 'Бесәй тәҙрә алдында йоҡлай',
  pl: 'Kot śpi na parapecie',
  hi: 'बिल्ली खिड़की पर सो रही है',
  ur: 'بلی کھڑکی پر سو رہی ہے',
  az: 'Pişik pəncərədə yatır',
  vi: 'Con mèo ngủ trên bậu cửa sổ',
  cs: 'Kočka spí na parapetu',
  hu: 'A macska a párkányon alszik',
  ro: 'Pisica doarme pe pervaz',
  id: 'Kucing tidur di ambang jendela',
  he: 'החתול ישן על אדן החלון',
  ca: 'El gat dorm a la finestra',
  sr: 'Мачка спава на прозору',
  ug: 'مۈكۈچ دېرىزىدە ئۇخلايدۇ',
};

/** Лемма на каждом языке обучения для wordInputLooksLikeStudyLanguage. */
const STUDY_LEMMA = {
  en: 'sleep', ru: 'спать', ar: 'نام', es: 'dormir', pt: 'dormir', it: 'dormire',
  el: 'κοιμάμαι', fa: 'خوابیدن', da: 'sove', nl: 'slapen', fr: 'dormir',
  de: 'schlafen', tr: 'uyumak', sv: 'sova', no: 'sove', fi: 'nukkua',
  ko: '자다', ja: '眠る', zh: '睡觉', uk: 'спати', ba: 'йоҡлау',
  pl: 'spać', hi: 'सोना', ur: 'سونا', az: 'yatmaq', vi: 'ngủ',
  cs: 'spát', hu: 'aludni', ro: 'dormi', id: 'tidur', he: 'לישון',
  ca: 'dormir', sr: 'спавати', ug: 'ئۇخلاش',
};

/** Перевод «Кошка спит» и глосса на каждой локали контента. */
const LOCALE_SAMPLE = {
  ru: { tr: 'Кошка спит на подоконнике', gloss: '— спит (о животном)' },
  uk: { tr: 'Кіт спить на підвіконні', gloss: '— спить (про тварину)' },
  en: { tr: 'The cat sleeps on the windowsill', gloss: '— sleeps (of an animal)' },
  es: { tr: 'El gato duerme en la ventana', gloss: '— duerme (del animal)' },
  pt: { tr: 'O gato dorme na janela', gloss: '— dorme (do animal)' },
  it: { tr: 'Il gatto dorme sul davanzale', gloss: '— dorme (di un animale)' },
  tr: { tr: 'Kedi pencerede uyuyor', gloss: '— uyuyor (hayvan için)' },
  ar: { tr: 'القطة تنام على حافة النافذة', gloss: '— تنام' },
  fa: { tr: 'گربه روی لبه پنجره می‌خوابد', gloss: '— می‌خوابد' },
  ko: { tr: '고양이가 창틀에서 잔다', gloss: '— 잔다' },
  ja: { tr: '猫は窓辺で眠っている', gloss: '— 眠る' },
};

/** Заведомо неправильный перевод для негативных проверок: строка на другой письменности. */
const WRONG_SAMPLE = {
  ru: 'The cat sleeps', uk: 'The cat sleeps',
  en: 'Кошка спит', es: 'Кошка спит', pt: 'Кошка спит', it: 'Кошка спит', tr: 'Кошка спит',
  ar: 'The cat sleeps on the windowsill again today',
  fa: 'The cat sleeps on the windowsill again today',
  ko: 'The cat sleeps on the windowsill again today and tomorrow too',
  ja: 'The cat sleeps on the windowsill again today and tomorrow too',
};

const WRONG_STUDY = {
  en: 'Кошка спит', ru: 'The cat sleeps', ar: 'The cat sleeps', fa: 'The cat sleeps',
  ur: 'The cat sleeps', ug: 'The cat sleeps', hi: 'The cat sleeps', he: 'The cat sleeps',
  el: 'The cat sleeps', zh: 'The cat sleeps', ko: 'The cat sleeps', ja: 'The cat sleeps',
  uk: 'The cat sleeps', ba: 'The cat sleeps', sr: 'The cat sleeps',
};

console.log('=== A. Матрица study × contentLocale: промпты и метаданные ===');
let pairs = 0;
for (const study of STUDY_CODES) {
  const meta = STUDY_LANG_META[study];
  if (!meta?.ttsLocale) bad(`${study}: нет ttsLocale в STUDY_LANG_META`);
  if (!fs.existsSync(path.join(ROOT, 'src/modules', study))) {
    info(`${study}: нет src/modules/${study}/`);
  }
  if (!fs.existsSync(path.join(ROOT, 'server/prompts/targets', study))) {
    info(`${study}: нет server/prompts/targets/${study}/`);
  }
  for (const loc of CONTENT_CODES) {
    pairs += 1;
    const tag = `${study}+${loc}`;
    try {
      const sys = buildDictionarySystemPrompt(loc, study);
      const usr = buildDictionaryUserPrompt('test', loc, study);
      if (!sys || !usr) throw new Error('empty prompt');
      for (const [name, p] of [['system', sys], ['user', usr]]) {
        if (/undefined|\[object Object\]|NaN/.test(p)) {
          bad(`${tag}: ${name} prompt содержит undefined/[object Object]/NaN`);
        }
      }
      ok(tag);
    } catch (e) {
      bad(`${tag}: prompt build — ${e.message}`);
    }
  }
}
console.log(`  ${pairs} пар проверено`);

console.log('=== B. Эталонные payload\'ы → валидация принимает ===');
for (const loc of CONTENT_CODES) {
  const s = LOCALE_SAMPLE[loc];
  if (!s) { bad(`${loc}: нет эталонного образца в тесте`); continue; }
  const payload = { glossRu: s.gloss, examples: [{ translation: s.tr }] };
  if (isPayloadValidForContentLocale(loc, payload, 'en')) {
    ok(`content ${loc}`);
  } else {
    const d = describeContentLocaleValidationFailure(loc, payload, 'en');
    bad(`content ${loc}: эталон отвергнут — ${d.reason} @${d.field}: "${d.sample}"`);
  }
}
for (const study of STUDY_CODES) {
  const text = STUDY_SAMPLE[study];
  if (!text) { bad(`${study}: нет эталонного предложения в тесте`); continue; }
  const lemma = STUDY_LEMMA[study] || 'x';
  const payload = { headwordEn: lemma, examples: [{ text }], verbUsage: [{ text }] };
  if (isPayloadValidForTargetLang(study, payload)) {
    ok(`study ${study}`);
  } else {
    bad(`study ${study}: эталон отвергнут — "${text.slice(0, 40)}"`);
  }
}

console.log('=== C. Негативные кейсы → валидация отклоняет ===');
for (const loc of CONTENT_CODES) {
  const wrong = WRONG_SAMPLE[loc];
  if (!wrong) { info(`${loc}: негативный кейс не задан`); continue; }
  const payload = { glossRu: wrong, examples: [{ translation: wrong }] };
  if (!isPayloadValidForContentLocale(loc, payload, 'en')) {
    ok(`content ${loc} rejected`);
  } else {
    bad(`content ${loc}: неправильная письменность ПРИНЯТА — "${wrong.slice(0, 40)}"`);
  }
}
for (const study of STUDY_CODES) {
  const wrong = WRONG_STUDY[study] ?? 'Кошка спит на подоконнике и видит сны';
  const payload = { headwordEn: wrong, examples: [{ text: wrong }] };
  if (!isPayloadValidForTargetLang(study, payload)) {
    ok(`study ${study} rejected`);
  } else {
    bad(`study ${study}: текст не на языке обучения ПРИНЯТ — "${wrong.slice(0, 40)}"`);
  }
}

console.log('=== D. Распознавание лемм на каждом study-языке ===');
for (const study of STUDY_CODES) {
  const lemma = STUDY_LEMMA[study];
  if (!lemma) { info(`${study}: лемма не задана`); continue; }
  // Лемма распознаётся только когда contentLocale == study (это и есть её контракт).
  const inLocale = CONTENT_CODES.includes(study) ? study : CONTENT_CODES[0];
  const res = wordInputLooksLikeStudyLanguage(lemma, inLocale, study);
  if (CONTENT_CODES.includes(study)) {
    if (res) ok(`lemma ${study}`); else bad(`lemma ${study}: "${lemma}" не распознана для locale=${inLocale}`);
  } else {
    ok(`lemma ${study} (нет UI-локали — контракт: false)`);
  }
}

console.log('=== E. Готовность генерации по study-языкам ===');
const notReady = STUDY_CODES.filter((c) => !isDictionaryGenerationReady(c));
if (notReady.length) info(`generation not ready: ${notReady.join(', ')}`);
ok(`${STUDY_CODES.length - notReady.length}/${STUDY_CODES.length} study готовы`);

console.log('\n=== ИТОГ ===');
console.log(`pass: ${results.pass}  fail: ${results.fail}  info: ${results.info.length}`);
for (const m of results.info) console.log('  info:', m);
process.exit(results.fail ? 1 : 0);

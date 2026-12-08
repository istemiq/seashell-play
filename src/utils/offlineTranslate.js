/**
 * Офлайн-перевод Google ML Kit (только Android-приложение): модели языков
 * (~30 МБ каждая) качаются по Wi-Fi при открытии книги, перевод идёт на телефоне.
 */
import { isAndroidNative } from '../platform/runtime.js';

const ML_KIT_LANGS = new Set([
  'af', 'ar', 'be', 'bg', 'bn', 'ca', 'cs', 'cy', 'da', 'de', 'el', 'en', 'eo', 'es', 'et', 'fa',
  'fi', 'fr', 'ga', 'gl', 'gu', 'he', 'hi', 'hr', 'ht', 'hu', 'id', 'is', 'it', 'ja', 'ka', 'kn',
  'ko', 'lt', 'lv', 'mk', 'mr', 'ms', 'mt', 'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sq',
  'sv', 'sw', 'ta', 'te', 'th', 'tl', 'tr', 'uk', 'ur', 'vi', 'zh',
]);

let pluginPromise = null;
// Прокси плагина Capacitor отвечает на любое свойство, в том числе `then`:
// если вернуть его из промиса напрямую, await зависает навсегда — заворачиваем в объект.
const plugin = () => {
  pluginPromise ??= import('@capacitor-mlkit/translation').then((m) => ({ T: m.Translation }));
  return pluginPromise;
};

const supported = (src, dst) =>
  isAndroidNative() && src && dst && src !== dst && ML_KIT_LANGS.has(src) && ML_KIT_LANGS.has(dst);

const requested = new Set();

/** Ставит в очередь загрузку моделей пары (ML Kit сам ждёт Wi-Fi). Ошибки не пробрасывает. */
export async function ensureOfflineTranslateModels(src, dst) {
  if (!supported(src, dst)) return;
  try {
    const { T } = await plugin();
    const { languages = [] } = await T.getDownloadedModels();
    for (const language of [src, dst]) {
      if (languages.includes(language) || requested.has(language)) continue;
      requested.add(language);
      T.downloadModel({ language }).catch(() => requested.delete(language));
    }
  } catch {
    /* плагин недоступен */
  }
}

/** @returns {Promise<string|null>} перевод или null, если моделей нет / перевод не удался */
export async function translateOffline(text, { src, dst } = {}) {
  if (!supported(src, dst)) return null;
  try {
    const { T } = await plugin();
    const { languages = [] } = await T.getDownloadedModels();
    if (!languages.includes(src) || !languages.includes(dst)) return null;
    const { text: out } = await T.translate({ text, sourceLanguage: src, targetLanguage: dst });
    const res = String(out ?? '').trim();
    return res && res.toLowerCase() !== String(text).trim().toLowerCase() ? res : null;
  } catch {
    return null;
  }
}

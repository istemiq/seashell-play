import { Capacitor, registerPlugin } from '@capacitor/core';

const VolumePaging = registerPlugin('VolumePaging');

/** Включить/выключить перехват кнопок громкости (только нативный Android). */
export function setVolumePagingEnabled(enabled) {
  if (!Capacitor.isNativePlatform?.()) return;
  VolumePaging.setEnabled?.({ enabled: Boolean(enabled) })?.catch?.(() => {});
}

/** Не давать экрану гаснуть, пока читают книгу (только нативный Android). */
export function setKeepScreenOn(enabled) {
  if (!Capacitor.isNativePlatform?.()) return;
  VolumePaging.setKeepScreenOn?.({ enabled: Boolean(enabled) })?.catch?.(() => {});
}

/** Подписка на событие кнопок; возвращает unsubscribe. dir: 'up' | 'down'. */
export function onVolumePagingKey(handler) {
  // triggerJSEvent из Java кладёт данные прямо в событие (ev.dir), а не в ev.detail.
  const fn = (ev) => handler?.(ev?.dir ?? ev?.detail?.dir);
  window.addEventListener('seashell:volumekey', fn);
  return () => window.removeEventListener('seashell:volumekey', fn);
}

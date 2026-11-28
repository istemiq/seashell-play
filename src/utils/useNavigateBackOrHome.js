import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/** Сколько экранов приложения под текущим (React Router хранит позицию в history.state.idx). */
export function appHistoryIndex() {
  const idx = window.history.state?.idx;
  return Number.isInteger(idx) && idx > 0 ? idx : 0;
}

/**
 * Страницы кладут в историю свои записи (`pushState({ seashellDictWord: 1 })` — открытая карточка слова).
 * Без `idx` React Router теряет счёт экранам (дальше idx = NaN), и «назад» уходит на главную.
 * Поэтому такие записи дополняем текущим состоянием роутера.
 */
export function preserveRouterHistoryIndex() {
  const history = window.history;
  if (history.__seashellIdxGuard) return;
  const push = history.pushState.bind(history);
  history.pushState = (state, title, url) => {
    const cur = history.state;
    const merged =
      state && typeof state === 'object' && !('idx' in state) && cur && Number.isInteger(cur.idx)
        ? { ...cur, ...state }
        : state;
    return push(merged, title, url);
  };
  history.__seashellIdxGuard = true;
}

/** На предыдущий экран; если приложение открыто сразу на этом экране — на fallbackPath. */
export function useNavigateBackOrHome(fallbackPath = '/') {
  const navigate = useNavigate();

  return useCallback(() => {
    if (appHistoryIndex() > 0) {
      navigate(-1);
      return;
    }
    navigate(fallbackPath, { replace: true });
  }, [navigate, fallbackPath]);
}

/**
 * На главную, сворачивая историю, а не добавляя в неё запись.
 * Иначе системный «назад» с главной/хаба возвращает на экран, из которого только что вышли.
 */
export function useNavigateHome(homePath = '/') {
  const navigate = useNavigate();

  return useCallback(() => {
    const idx = appHistoryIndex();
    if (idx > 0) {
      // Ручные pushState (словарь, неправильные глаголы) сбивают idx — после отката проверяем, где оказались.
      window.addEventListener(
        'popstate',
        () => {
          const path = window.location.hash.replace(/^#/, '') || '/';
          if (path !== homePath) navigate(homePath, { replace: true });
        },
        { once: true },
      );
      navigate(-idx);
      return;
    }
    navigate(homePath, { replace: true });
  }, [navigate, homePath]);
}

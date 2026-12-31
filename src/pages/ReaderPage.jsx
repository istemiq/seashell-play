import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ReactReader, ReactReaderStyle } from 'react-reader';

import { PracticeDictionaryAddBar } from '../components/PracticeDictionaryAddBar.jsx';
import { ReaderWordPopup } from '../components/ReaderWordPopup.jsx';
import {
  Box,
  Button,
  Cell,
  Footnote,
  Group,
  Panel,
  PanelHeader,
  PanelHeaderBack,
  Snackbar,
  Spinner,
  Text,
} from '../components/Ui.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import * as dictionaryApi from '../api/dictionaryApi.js';
import { fetchCatalogBook, defineWord, listMyBooks, fetchMyBook, deleteMyBook, translateClientSide } from '../api/readerApi.js';
import { resolveContentLocaleForApi } from '../utils/contentLocale.js';
import { loadSettings, updateSettings } from '../utils/settings.js';
import { UI_LOCALES } from '../i18n/config.js';
import { setCustomBackHandler } from '../utils/backNavigation.js';
import { useNavigateHome } from '../utils/useNavigateBackOrHome.js';
import { listBooks, getBook, saveBook, deleteBook } from '../utils/bookStorage.js';
import { ensureOfflineDict, glossPhraseOffline, guessWordLang, lookupOfflineDict } from '../utils/offlineDict.js';
import { ensureOfflineTranslateModels, translateOffline } from '../utils/offlineTranslate.js';
import { setVolumePagingEnabled, onVolumePagingKey, setKeepScreenOn } from '../utils/volumePaging.js';
import { isAndroidNative } from '../platform/runtime.js';
import { getWebApp } from '../platform/telegramApp.js';
import { READER_CATALOG } from '../data/readerCatalog.js';

/** Сервер принимает word до 200 символов (POST /api/words). */
const MAX_SELECTION_LEN = 200;
/** Больше этого — почти наверняка «сбежавшее» выделение (drag уехал к низу экрана). Гасим сразу. */
const RUNAWAY_SELECTION_LEN = 1000;
/** Сдвиг больше стольких условных страниц не от листания — «скачок», к которому можно вернуться. */
const EPUB_JUMP_PAGES = 3;
/** Листаем свайпом и громкостью: стрелки react-reader и их поля по 50px по бокам убираем. */
const EPUB_READER_STYLES = {
  ...ReactReaderStyle,
  arrow: { ...ReactReaderStyle.arrow, display: 'none' },
  // Встроенная шапка react-reader (≡ оглавление + дубль названия книги) —
  // съедает целый ряд под нашим PanelHeader; оглавление заменяет ползунок страниц.
  titleArea: { ...ReactReaderStyle.titleArea, display: 'none' },
  reader: { ...ReactReaderStyle.reader, top: 0, left: 0, right: 0, bottom: 0 },
};
/** gap — промежуток между колонками epub.js: половина уходит в поле слева и справа (по 16px). */
const EPUB_OPTIONS = { gap: 32 };
/** Как в Литрес: абзацы по ширине с переносами; вертикальные поля body книги обнуляем —
    её margin:5% давал постоянный зазор сверху/снизу каждой страницы. */
const EPUB_THEME = {
  p: { 'text-align': 'justify', '-webkit-hyphens': 'auto', hyphens: 'auto' },
  body: { 'margin-top': '0', 'margin-bottom': '0', 'padding-top': '0', 'padding-bottom': '0' },
};
const JUMP_LOG_KEY = 'reader-jump-log';

const logReaderJump = (entry) => {
  try {
    const log = JSON.parse(localStorage.getItem(JUMP_LOG_KEY) || '[]');
    log.push({ at: new Date().toISOString(), w: window.innerWidth, h: window.innerHeight, ...entry });
    localStorage.setItem(JUMP_LOG_KEY, JSON.stringify(log.slice(-20)));
  } catch {
    /* ignore */
  }
};
/** Маркер «последняя открытая книга» для ярлыка «Читалка» (seashell://reader → ?open=last). */
const LAST_BOOK_KEY = 'reader-last-book';

const saveLastBook = (marker) => {
  try {
    localStorage.setItem(LAST_BOOK_KEY, JSON.stringify(marker));
  } catch {
    /* storage full — ignore */
  }
};
const TEXT_BLOCK_TAGS = new Set([
  'p', 'v', 'title', 'subtitle', 'text-author',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'li', 'blockquote', 'pre', 'td', 'th',
]);

function fileExtension(name) {
  const idx = String(name || '').lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

/** Грубая проверка: NUL-байты или много control-символов → это не текст. */
function looksLikeBinary(text) {
  const sample = text.slice(0, 8192);
  if (!sample.length) return false;
  let bad = 0;
  for (const ch of sample) {
    const c = ch.charCodeAt(0);
    if (c === 0) return true;
    if (c < 9 || (c > 13 && c < 32)) bad += 1;
  }
  return bad / sample.length > 0.02;
}

/** FB2 (FictionBook XML) → текст: параграфы, стихи, заголовки в порядке документа. */
function fb2ToText(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  if (doc.querySelector('parsererror')) return null;
  const body = doc.getElementsByTagName('body')[0];
  if (!body) return null;
  const parts = [];
  const all = body.getElementsByTagName('*');
  for (const el of all) {
    if (!TEXT_BLOCK_TAGS.has(el.localName)) continue;
    const line = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (line) parts.push(line);
  }
  return parts.length ? parts.join('\n\n') : null;
}

/** Слово под точкой касания/клика: Range вокруг границ слова → {word, rect}. */
function wordAtPoint(doc, x, y) {
  let node = null;
  let offset = 0;
  if (doc.caretRangeFromPoint) {
    const r = doc.caretRangeFromPoint(x, y);
    if (!r) return null;
    node = r.startContainer;
    offset = r.startOffset;
  } else if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    if (!p) return null;
    node = p.offsetNode;
    offset = p.offset;
  }
  if (!node || node.nodeType !== 3) return null;
  const text = node.data;
  const isWordChar = (ch) => /[\p{L}\p{N}'’-]/u.test(ch);
  let s = offset;
  let e = offset;
  while (s > 0 && isWordChar(text[s - 1])) s -= 1;
  while (e < text.length && isWordChar(text[e])) e += 1;
  const word = text.slice(s, e).replace(/^['’-]+|['’-]+$/g, '');
  if (!word) return null;
  const range = doc.createRange();
  range.setStart(node, s);
  range.setEnd(node, s + word.length);
  return { word, rect: range.getBoundingClientRect(), context: sentenceContextForRange(range, word) };
}

/** Предложение, в котором стоит Range: текст блока-родителя → границы по пунктуации. */
function sentenceContextForRange(range, selText) {
  try {
    if (!range) return null;
    let el =
      range.startContainer?.nodeType === 1
        ? range.startContainer
        : range.startContainer?.parentElement;
    const startEl = el;
    while (el && !TEXT_BLOCK_TAGS.has(el.localName)) el = el.parentElement;
    // Нет блочного родителя (plain-text книга — весь текст в одном div) —
    // берём прямого родителя: позиция всё равно точная через prefix-range.
    if (!el) el = startEl;
    if (!el) return null;
    const blockText = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!blockText) return null;
    // Точная позиция выделения: длина текста блока до его начала.
    let center = -1;
    try {
      const prefix = range.cloneRange();
      prefix.selectNodeContents(el);
      prefix.setEnd(range.startContainer, range.startOffset);
      center = prefix.toString().replace(/\s+/g, ' ').length;
    } catch {
      /* ignore */
    }
    if (center < 0) center = selText ? blockText.indexOf(selText) : -1;
    if (center < 0) center = 0;
    const before = blockText.slice(0, center);
    const lastEnd = Math.max(
      before.lastIndexOf('. '),
      before.lastIndexOf('! '),
      before.lastIndexOf('? '),
      before.lastIndexOf('… '),
    );
    const s = lastEnd >= 0 ? lastEnd + 2 : 0;
    const tail = blockText.slice(center);
    const endMatch = tail.match(/[.!?…]["'”’»)\]]?/);
    const e = endMatch ? center + endMatch.index + endMatch[0].length : blockText.length;
    let sentence = blockText.slice(s, e).trim();
    if (sentence.length > 420) {
      sentence = blockText
        .slice(Math.max(0, center - 200), Math.min(blockText.length, center + 200))
        .trim();
    }
    return sentence || null;
  } catch {
    return null;
  }
}

/** HTML → текст по блочным элементам; без блоков — весь textContent. */
function htmlToText(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.body;
  if (!root) return null;
  const parts = [];
  for (const el of root.querySelectorAll([...TEXT_BLOCK_TAGS].join(','))) {
    const line = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (line) parts.push(line);
  }
  if (parts.length) return parts.join('\n\n');
  const fallback = (root.textContent || '').trim();
  return fallback || null;
}

/** Собирает book-объект из сырых байт (upload input или серверный файл). */
function buildBookFromRaw(name, arrayBuffer) {
  const ext = fileExtension(name);
  if (ext === 'epub') {
    return { kind: 'epub', data: arrayBuffer, name };
  }
  const raw = new TextDecoder().decode(arrayBuffer);
  if (looksLikeBinary(raw)) return null;
  let text;
  if (ext === 'fb2' || raw.trimStart().startsWith('<?xml')) {
    text = fb2ToText(raw);
  } else if (ext === 'html' || ext === 'htm') {
    text = htmlToText(raw);
  } else {
    text = raw;
  }
  if (!text || !text.trim()) return null;
  return { kind: 'text', text, name };
}

export function ReaderPage() {
  const goHome = useNavigateHome();
  const { t } = useI18n();
  const [location, setLocation] = useState(0);
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(false);
  const [catalogId, setCatalogId] = useState(null);
  const [error, setError] = useState(null);
  const [selectedText, setSelectedText] = useState(null);
  const [selContext, setSelContext] = useState(null);
  const [adding, setAdding] = useState(false);
  const [addedText, setAddedText] = useState(null);
  const [snackbar, setSnackbar] = useState(null);
  const [lookup, setLookup] = useState(null);
  const [lookupAdding, setLookupAdding] = useState(false);
  const [myBooks, setMyBooks] = useState([]);
  const [immersive, setImmersive] = useState(false);
  // Куда вернёт кнопка «назад» по книге: { cfi, page } или null.
  const [navBackTo, setNavBackTo] = useState(null);
  const [gotoOpen, setGotoOpen] = useState(false);
  const [gotoPage, setGotoPage] = useState(1);
  const [translateLang, setTranslateLang] = useState(
    () => loadSettings().readerTranslateLang || '',
  );
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [tocItems, setTocItems] = useState([]);
  const [tocOpen, setTocOpen] = useState(false);
  const [pageInfo, setPageInfo] = useState(null);
  // Сколько экранов осталось до конца главы (точно, в отличие от условных страниц).
  const [chapterLeft, setChapterLeft] = useState(null);
  const [volumePagingOn, setVolumePagingOn] = useState(
    () => loadSettings().readerVolumePaging !== false,
  );
  // В Telegram Desktop (tdesktop/macos) file input в Mini App не открывает пикер —
  // прячем кнопку, загрузка там идёт через отправку файла боту.
  const hideFileInput = ['tdesktop', 'macos'].includes(getWebApp()?.platform ?? '');
  const renditionRef = useRef(null);
  const navHistoryRef = useRef([]);
  // Последняя позиция EPUB { cfi, page } — чтобы замечать скачки и возвращаться к ним.
  const lastPosRef = useRef(null);
  // Следующая смена позиции ожидаема (листание, переход, возврат) — это не скачок.
  const expectJumpRef = useRef(false);
  // До какого момента прокрутку epub, начатую не самой читалкой, откатываем (палец на экране).
  const scrollGuardUntilRef = useRef(0);
  const textAreaRef = useRef(null);
  const contentRef = useRef(null);
  const epubLocationsReady = useRef(false);
  // CFI, который надо показать, когда книга догрузится (восстановление позиции).
  const pendingRestoreCfiRef = useRef(null);

  const resetReaderState = () => {
    setSelectedText(null);
    setSelContext(null);
    setAddedText(null);
    setAdding(false);
    setError(null);
    setSnackbar(null);
    setPageInfo(null);
    setChapterLeft(null);
    setNavBackTo(null);
    setGotoOpen(false);
    setTocItems([]);
    setTocOpen(false);
    navHistoryRef.current = [];
    lastPosRef.current = null;
    epubLocationsReady.current = false;
    renditionRef.current = null;
    pendingRestoreCfiRef.current = null;
  };

  const refreshMyBooks = useCallback(() => {
    const local = listBooks()
      .then((rows) => rows.map((b) => ({ ...b, source: 'local' })))
      .catch(() => []);
    const remote = listMyBooks()
      .then((rows) => rows.map((b) => ({ ...b, source: 'server', kind: fileExtension(b.name) })))
      .catch(() => []);
    Promise.all([local, remote]).then(([l, r]) => setMyBooks([...l, ...r]));
  }, []);

  useEffect(refreshMyBooks, [refreshMyBooks]);

  const persistBook = (b) =>
    saveBook({ name: b.name, kind: b.kind, data: b.data, text: b.text })
      .then((id) => {
        if (id) {
          refreshMyBooks();
          saveLastBook({ source: 'local', id, name: b.name });
        }
        return id;
      })
      .catch(() => null);

  const handleUploadBook = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLoading(true);
    resetReaderState();
    try {
      const b = buildBookFromRaw(file.name, await file.arrayBuffer());
      if (!b) {
        setError(t('reader.fileFormat'));
        return;
      }
      setBook(b);
      persistBook(b);
    } catch {
      setError(t('reader.uploadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenMyBook = async (entry) => {
    if (loading) return;
    setLoading(true);
    resetReaderState();
    try {
      if (entry.source === 'server') {
        const { data } = await fetchMyBook(entry.id);
        const b = buildBookFromRaw(entry.name, data);
        if (!b) {
          setError(t('reader.fileFormat'));
          return;
        }
        setBook(b);
        saveLastBook({ source: 'server', id: entry.id, name: entry.name });
        return;
      }
      const b = await getBook(entry.id);
      if (!b) return;
      setBook({
        kind: b.kind,
        name: b.name,
        src: null,
        ...(b.kind === 'epub' ? { data: b.data } : { text: b.text }),
      });
      saveLastBook({ source: 'local', id: entry.id, name: b.name });
    } catch {
      setError(t('reader.fileFormat'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMyBook = async (e, entry) => {
    e.stopPropagation?.();
    try {
      if (entry.source === 'server') {
        await deleteMyBook(entry.id);
      } else {
        await deleteBook(entry.id);
      }
      refreshMyBooks();
    } catch {
      /* ignore */
    }
  };

  // Ярлык «Читалка» (seashell://reader → /reader?open=last): сразу открываем
  // последнюю книгу — восстановление позиции сработает через pendingRestoreCfiRef.
  const [searchParams] = useSearchParams();
  const autoOpenRef = useRef(false);
  useEffect(() => {
    if (autoOpenRef.current || book || searchParams.get('open') !== 'last') return;
    autoOpenRef.current = true;
    let marker = null;
    try {
      marker = JSON.parse(localStorage.getItem(LAST_BOOK_KEY) || 'null');
    } catch {
      marker = null;
    }
    if (marker?.id && marker.source && marker.name) {
      void handleOpenMyBook({ id: marker.id, source: marker.source, name: marker.name });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, book]);

  const handleOpenCatalogBook = async (entry) => {
    if (loading) return;
    setLoading(true);
    setCatalogId(entry.id);
    resetReaderState();
    try {
      const { data, contentType } = await fetchCatalogBook(entry.id);
      const name = `${entry.title} — ${entry.author}`;
      const b =
        contentType.includes('epub')
          ? { kind: 'epub', data, name, src: entry.lang }
          : (() => {
              const text = new TextDecoder('utf-8').decode(data);
              if (!text.trim() || looksLikeBinary(text)) return null;
              return { kind: 'text', text, name, src: entry.lang };
            })();
      if (!b) {
        setError(t('reader.fileFormat'));
        return;
      }
      setBook(b);
      persistBook(b);
    } catch {
      setError(t('reader.downloadError'));
    } finally {
      setLoading(false);
      setCatalogId(null);
    }
  };

  const notifySelectionTooLong = useCallback(() => {
    setSnackbar(
      <Snackbar onClose={() => setSnackbar(null)} duration={3000}>
        {t('reader.selectionTooLong', { max: MAX_SELECTION_LEN })}
      </Snackbar>,
    );
  }, [t]);

  // Выделение в plain-text режиме (drag-select мышью или пальцем).
  useEffect(() => {
    if (book?.kind !== 'text') return undefined;
    const onSelectionChange = () => {
      const sel = window.getSelection();
      // Коллапс выделения (клик по кнопке «В словарь») не сбрасываем —
      // иначе кнопка исчезнет до onClick. Сброс — по новой выделенной области или крестику.
      if (!sel || sel.isCollapsed) return;
      const node = sel.anchorNode;
      if (!textAreaRef.current || !node || !textAreaRef.current.contains(node)) return;
      const text = sel.toString().replace(/\s+/g, ' ').trim();
      if (text) {
        if (text.length > RUNAWAY_SELECTION_LEN) {
          sel.removeAllRanges();
          notifySelectionTooLong();
          return;
        }
        const ctx = sentenceContextForRange(sel.getRangeAt(0), text);
        setSelectedText(text);
        setSelContext(ctx);
        setAddedText(null);
        // Выделенная фраза (phrasal verb, предложение) → сразу попап с переводом.
        if (/\s/.test(text) && text.length <= MAX_SELECTION_LEN) {
          const r = sel.getRangeAt(0).getBoundingClientRect();
          openLookup({ word: text, rect: r, context: ctx });
        } else {
          setLookup(null);
        }
      }
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [book?.kind, notifySelectionTooLong]);

  // Позиция чтения — per book (имя + размер как ключ)
  const posKey = book
    ? `reader-pos:${book.name}:${book.data?.byteLength ?? book.text?.length ?? 0}`
    : null;

  /** Условная страница EPUB для CFI: { page, total } или null, пока locations не готовы. */
  const epubPageOf = (cfi) => {
    const locs = renditionRef.current?.book?.locations;
    const total = typeof locs?.length === 'function' ? locs.length() : 0;
    if (!total || typeof cfi !== 'string' || !cfi.startsWith('epubcfi(')) return null;
    try {
      return { page: Math.min(total, Math.max(1, locs.locationFromCfi(cfi) + 1)), total };
    } catch {
      return null;
    }
  };

  const pushNavHistory = (pos) => {
    if (!pos?.cfi) return;
    const stack = navHistoryRef.current;
    if (stack[stack.length - 1]?.cfi === pos.cfi) return;
    stack.push(pos);
    setNavBackTo(pos);
  };

  // location-проп ReactReader не обновляем на каждое листание: если два события придут
  // до перерисовки, ReactReader увидит в пропе старый CFI и откроет его — скачок назад.
  const handleEpubLocationChanged = (loc) => {
    // Оглавление присылает href главы, а не CFI: открываем главу, настоящий CFI придёт следом.
    if (typeof loc !== 'string' || !loc.startsWith('epubcfi(')) {
      if (loc) renditionRef.current?.display(String(loc));
      return;
    }
    if (posKey) localStorage.setItem(posKey, loc);
    const info = epubPageOf(loc);
    if (info) setPageInfo({ current: info.page, total: info.total });
    const page = info?.page ?? null;
    const prev = lastPosRef.current;
    // Скачок не от листания (оглавление, сноска, сбой выделения) — запоминаем, откуда прыгнули.
    if (!expectJumpRef.current && prev?.page != null && page != null && Math.abs(page - prev.page) > EPUB_JUMP_PAGES) {
      pushNavHistory(prev);
      logReaderJump({ from: prev.page, to: page });
    }
    expectJumpRef.current = false;
    lastPosRef.current = { cfi: loc, page };
  };

  /** Переход на условную страницу из строки прогресса. */
  const goToPage = (n) => {
    if (book?.kind === 'text') {
      const el = contentRef.current;
      if (!el) return false;
      el.scrollTop = (Math.max(1, n) - 1) * el.clientHeight;
      return true;
    }
    const r = renditionRef.current;
    const locs = r?.book?.locations;
    const total = typeof locs?.length === 'function' ? locs.length() : 0;
    if (!total) return false;
    const cfi = locs.cfiFromLocation(Math.min(total, Math.max(1, n)) - 1);
    if (!cfi) return false;
    pushNavHistory(lastPosRef.current);
    expectJumpRef.current = true;
    r.display(cfi);
    return true;
  };

  /** Условная страница в text-режиме = высота видимой области. */
  const updateTextProgress = useCallback(() => {
    const el = contentRef.current;
    if (!el || book?.kind !== 'text') return;
    const total = Math.max(1, Math.ceil(el.scrollHeight / el.clientHeight));
    const current = Math.min(total, Math.floor(el.scrollTop / el.clientHeight) + 1);
    setPageInfo({ current, total });
  }, [book?.kind]);

  // text-режим: прогресс при открытии книги и при ресайзе вьюпорта.
  useEffect(() => {
    if (book?.kind !== 'text') return undefined;
    const el = contentRef.current;
    if (!el) return undefined;
    updateTextProgress();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(updateTextProgress) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [book?.kind, updateTextProgress]);

  // Восстановить позицию при открытии книги.
  // location-проп ReactReader теряется, если сменился до готовности книги,
  // поэтому CFI дополнительно держим в pendingRestoreCfiRef и вызываем
  // rendition.display() после book.ready (см. getRendition ниже).
  useEffect(() => {
    if (!posKey) return;
    if (book?.kind === 'epub') {
      const saved = localStorage.getItem(posKey);
      pendingRestoreCfiRef.current = saved || null;
      setLocation(saved || 0);
    } else if (book?.kind === 'text' && contentRef.current) {
      const saved = localStorage.getItem(`${posKey}-scroll`);
      if (saved) {
        contentRef.current.scrollTop = parseInt(saved, 10);
        requestAnimationFrame(updateTextProgress);
      }
    }
  }, [posKey, book?.kind, updateTextProgress]);

  const handleEpubTextSelected = (cfiRange, contents) => {
    let text = '';
    let selRange = null;
    try {
      selRange = renditionRef.current?.getRange(cfiRange) || null;
      text = selRange?.toString() || '';
    } catch {
      /* ignore */
    }
    if (!text) {
      text = contents?.window?.getSelection()?.toString() || '';
      try {
        selRange = contents?.window?.getSelection()?.getRangeAt(0) || selRange;
      } catch {
        /* ignore */
      }
    }
    text = text.replace(/\s+/g, ' ').trim();
    if (text) {
      if (text.length > RUNAWAY_SELECTION_LEN) {
        try {
          contents?.window?.getSelection()?.removeAllRanges();
        } catch {
          /* ignore */
        }
        notifySelectionTooLong();
        return;
      }
      const ctx = sentenceContextForRange(selRange, text);
      setSelectedText(text);
      setSelContext(ctx);
      setAddedText(null);
      setLookup(null);
      // Фраза в epub — попап с переводом; rect выделения пересчитываем
      // из iframe-координат в координаты вьюпорта.
      if (/\s/.test(text) && text.length <= MAX_SELECTION_LEN) {
        try {
          const range = renditionRef.current?.getRange(cfiRange);
          const r = range?.getBoundingClientRect?.();
          const frame = contents?.document?.defaultView?.frameElement;
          const fr = frame?.getBoundingClientRect?.();
          const rect =
            r && fr
              ? {
                  left: r.left + fr.left,
                  right: r.right + fr.left,
                  top: r.top + fr.top,
                  bottom: r.bottom + fr.top,
                }
              : null;
          openLookup({ word: text, rect, context: ctx });
          // Нативное выделение больше не нужно — если его оставить, WebView
          // продолжает «дотягивать» его хендлами и оно визуально скачет.
          clearNativeSelection();
        } catch {
          /* ignore */
        }
      }
    }
  };

  const hasEpubSelection = () => {
    try {
      return (renditionRef.current?.getContents?.() || []).some((c) => {
        const sel = c?.window?.getSelection?.();
        return sel && !sel.isCollapsed;
      });
    } catch {
      return false;
    }
  };

  /**
   * epub.js листает, прокручивая контейнер с колонками, и свои прокрутки помечает флагом ignore.
   * Прокрутку без флага делает сам WebView (тянет выделение к краю экрана) — пока палец на экране
   * или есть выделение, откатываем её, иначе читалку уносит на несколько страниц.
   */
  const guardEpubScroll = (r) => {
    Promise.resolve(r.started)
      .then(() => {
        const m = r.manager;
        const scroller = m?.container;
        const orig = m?._onScroll;
        if (!scroller || m.settings?.fullsize || typeof orig !== 'function') return;
        scroller.removeEventListener('scroll', orig);
        m._onScroll = () => {
          const guarded = Date.now() < scrollGuardUntilRef.current || hasEpubSelection();
          if (!m.ignore && m.isPaginated && guarded && m.scrollLeft != null && scroller.scrollLeft !== m.scrollLeft) {
            m.ignore = true;
            scroller.scrollLeft = m.scrollLeft;
            return;
          }
          orig();
        };
        scroller.addEventListener('scroll', m._onScroll);
      })
      .catch(() => {});
  };

  const clearNativeSelection = () => {
    try {
      window.getSelection()?.removeAllRanges();
      renditionRef.current?.getContents?.()?.forEach?.((c) => {
        c?.window?.getSelection()?.removeAllRanges();
      });
    } catch {
      /* ignore */
    }
  };

  /** Листание EPUB: кнопки по краям, свайп внутри iframe и клавиши громкости (APK). */
  const flipEpubPage = (dir) => {
    const r = renditionRef.current;
    if (!r) return;
    expectJumpRef.current = true;
    scrollGuardUntilRef.current = 0;
    if (dir === 'up' || dir === 'prev') r.prev();
    else r.next();
  };

  // Клавиши громкости листают страницы только пока открыт EPUB (и включено в настройках).
  const volumePaging = book?.kind === 'epub' && volumePagingOn;
  useEffect(() => {
    if (!volumePaging) {
      setVolumePagingEnabled(false);
      return undefined;
    }
    setVolumePagingEnabled(true);
    const off = onVolumePagingKey((dir) => flipEpubPage(dir));
    return () => {
      setVolumePagingEnabled(false);
      off();
    };
  }, [volumePaging]);

  // Пока книга открыта — экран не гаснет (читают долго, не касаясь экрана).
  useEffect(() => {
    setKeepScreenOn(Boolean(book));
    return () => setKeepScreenOn(false);
  }, [book]);

  const handleAddToDictionary = async () => {
    const word = selectedText;
    if (!word || adding || word.length > MAX_SELECTION_LEN) return;
    setAdding(true);
    try {
      await dictionaryApi.addWord(word, { context: selContext });
      setAddedText(word);
      setSelectedText(null);
      setSelContext(null);
      clearNativeSelection();
    } catch {
      setSnackbar(
        <Snackbar onClose={() => setSnackbar(null)} duration={3000}>
          {t('errors.dictAddFailed')}
        </Snackbar>,
      );
    } finally {
      setAdding(false);
    }
  };

  const handleCopySelection = async () => {
    const text = selectedText;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // HTTP-контекст или старый WebView: fallback через скрытую textarea.
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      } catch {
        /* ignore */
      }
    }
    setSnackbar(
      <Snackbar onClose={() => setSnackbar(null)} duration={1500}>
        {t('common.copied')}
      </Snackbar>,
    );
  };

  const bookSrcRef = useRef(null);
  bookSrcRef.current = book?.src ?? null;
  // dst — язык перевода: выбранный пользователем или язык словарных карточек.
  // Сохранённый выбор, равный языку книги, игнорируем — иначе после сокрытия
  // его из меню он навсегда застрял бы «переводом в тот же язык».
  const defineDstRef = useRef(resolveContentLocaleForApi());
  defineDstRef.current =
    translateLang && translateLang !== book?.src ? translateLang : resolveContentLocaleForApi();
  const translateDst = defineDstRef.current;

  const openLookup = (hit) => {
    if (!hit?.word) return;
    const w = hit.word;
    const rect = hit.rect || { left: 16, right: 16, top: 80, bottom: 80 };
    setLookup({ word: w, rect, context: hit.context ?? null, loading: true, data: null, error: null, addedWord: null });
    // dst — язык словарных карточек (не UI-локаль): попап и словарь говорят на одном языке
    const langs = { src: bookSrcRef.current, dst: defineDstRef.current };
    let shown = false;
    const show = (data) => {
      shown = true;
      setLookup((cur) =>
        cur?.word === w ? { ...cur, loading: false, data, error: data ? null : true } : cur,
      );
    };
    // Результат цепочки заменяет показанный заранее словарь, но пустой — не затирает его.
    const done = (data) => (data || !shown) && show(data);
    // Цепочка: сервер → Google из браузера → скачанный словарь → ML Kit на телефоне.
    const offline = async () => {
      // У своих книг язык неизвестен — угадываем по алфавиту слова.
      const offLangs = { ...langs, src: langs.src || guessWordLang(w) };
      const hit = /\s/.test(w) ? null : await lookupOfflineDict(w, offLangs);
      if (hit) return { word: hit.word, translations: hit.translations, translationsSource: 'dict' };
      const mt = await translateOffline(w, offLangs);
      if (mt) return { translations: [mt], translationsSource: 'mlkit' };
      const gloss = /\s/.test(w) ? await glossPhraseOffline(w, offLangs) : null;
      return gloss ? { translations: [gloss], translationsSource: 'dict' } : null;
    };
    const offlineResult = () =>
      offline()
        .catch(() => null)
        .then((data) => data && { word: w, entries: [], ...data });
    if (navigator.onLine === false) {
      offlineResult().then(done);
      return;
    }
    // WebView не всегда замечает, что сети нет: если сеть молчит, сразу показываем офлайн-перевод.
    setTimeout(() => {
      if (!shown) offlineResult().then((data) => data && !shown && show(data));
    }, 2500);
    defineWord(w, langs)
      .then(async (data) => {
        // Google банит DC-адреса сервера — пробуем напрямую из браузера:
        // и когда перевода нет совсем, и когда сервер дал шумный MyMemory.
        if (!data?.translations?.length) {
          const tr = await translateClientSide(w, langs);
          if (tr?.length) data = { ...data, translations: tr, translationsSource: 'google' };
        }
        // Толкование из Викисловаря часто английское — перевод из словаря нужен и при нём.
        if (!data?.translations?.length) {
          const off = await offline().catch(() => null);
          if (off) data = { ...data, ...off };
        }
        done(data);
      })
      .catch(async () => {
        const tr = await translateClientSide(w, langs);
        const google = tr?.length && { word: w, entries: [], translations: tr, translationsSource: 'google' };
        done(google || (await offlineResult()));
      });
  };

  const hasBook = Boolean(book);
  useEffect(() => {
    // Свои книги (src неизвестен) почти всегда английские — готовим en→dst.
    const src = book?.src || 'en';
    if (!hasBook || !translateDst || src === translateDst) return;
    ensureOfflineDict(src, translateDst);
    ensureOfflineTranslateModels(src, translateDst);
  }, [hasBook, book?.src, translateDst]);

  /** На таче браузер часто сам выделяет слово по тапу — берём его как слово для попапа. */
  const singleWordSelection = (sel) => {
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const t = sel.toString().trim();
    if (!t || t.length > MAX_SELECTION_LEN || /\s/.test(t)) return null;
    const range = sel.getRangeAt(0);
    return {
      word: t,
      rect: range.getBoundingClientRect(),
      context: sentenceContextForRange(range, t),
    };
  };

  const handleTextTap = (e) => {
    // drag-select фразы идёт в бар «В словарь», одиночный тап — в попап словаря
    const autoSel = singleWordSelection(window.getSelection());
    if (autoSel) {
      openLookup(autoSel);
      return;
    }
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    const hit = wordAtPoint(document, e.clientX, e.clientY);
    if (hit) openLookup(hit);
  };


  const handleEpubIframeClick = (e, doc, frameEl) => {
    const frameRect = frameEl?.getBoundingClientRect?.();
    const toViewport = (r) =>
      frameRect
        ? {
            left: r.left + frameRect.left,
            right: r.right + frameRect.left,
            top: r.top + frameRect.top,
            bottom: r.bottom + frameRect.top,
          }
        : r;
    const autoSel = singleWordSelection(doc.getSelection?.());
    if (autoSel) {
      openLookup({ word: autoSel.word, rect: toViewport(autoSel.rect), context: autoSel.context });
      return;
    }
    const hit = wordAtPoint(doc, e.clientX, e.clientY);
    if (!hit) return;
    openLookup({ word: hit.word, rect: toViewport(hit.rect), context: hit.context });
  };

  const handlePopupAdd = async () => {
    const word = lookup?.data?.word || lookup?.word;
    if (!word || lookupAdding) return;
    setLookupAdding(true);
    try {
      await dictionaryApi.addWord(word, { context: lookup?.context });
      setLookup((cur) => (cur ? { ...cur, addedWord: word } : cur));
    } catch {
      setSnackbar(
        <Snackbar onClose={() => setSnackbar(null)} duration={3000}>
          {t('errors.dictAddFailed')}
        </Snackbar>,
      );
    } finally {
      setLookupAdding(false);
    }
  };

  const exitImmersive = useCallback(() => {
    setImmersive(false);
    try {
      const wa = getWebApp();
      if (typeof wa?.exitFullscreen === 'function' && wa.isFullscreen) wa.exitFullscreen();
      if (document.fullscreenElement) document.exitFullscreen?.();
    } catch {
      /* ignore */
    }
  }, []);

  const toggleImmersive = useCallback(() => {
    if (immersive) {
      exitImmersive();
      return;
    }
    setImmersive(true);
    try {
      const wa = getWebApp();
      // Telegram Bot API 8.0+: нативный фулскрин прячет шапку клиента (мобильные).
      if (typeof wa?.requestFullscreen === 'function') {
        wa.requestFullscreen();
      } else if (document.fullscreenEnabled) {
        document.documentElement.requestFullscreen?.();
      } else {
        wa?.expand?.();
      }
    } catch {
      /* ignore */
    }
  }, [immersive, exitImmersive]);

  // Если пользователь вышел из нативного фулскрина системно — сбросить состояние.
  useEffect(() => {
    const wa = getWebApp();
    const off = () => {
      if (!document.fullscreenElement && !wa?.isFullscreen) setImmersive(false);
    };
    document.addEventListener('fullscreenchange', off);
    try {
      wa?.onEvent?.('fullscreen_changed', off);
      wa?.onEvent?.('fullscreen_failed', off);
    } catch {
      /* ignore */
    }
    return () => {
      document.removeEventListener('fullscreenchange', off);
      try {
        wa?.offEvent?.('fullscreen_changed', off);
        wa?.offEvent?.('fullscreen_failed', off);
      } catch {
        /* ignore */
      }
    };
  }, []);

  // Возврат со сноски/внутренней ссылки на место чтения
  const handleNavBack = useCallback(() => {
    const stack = navHistoryRef.current;
    const pos = stack.pop();
    if (!pos) return;
    setNavBackTo(stack[stack.length - 1] ?? null);
    setLookup(null);
    expectJumpRef.current = true;
    if (posKey) localStorage.setItem(posKey, pos.cfi);
    // display() напрямую: location-проп мог уже совпадать с этим CFI, и смена не сработала бы.
    renditionRef.current?.display(pos.cfi);
  }, [posKey]);

  const handleBack = useCallback(() => {
    if (lookup) {
      setLookup(null);
    } else if (selectedText || adding || addedText) {
      setSelectedText(null);
      setSelContext(null);
      setAddedText(null);
      clearNativeSelection();
    } else if (immersive) {
      exitImmersive();
    } else if (navHistoryRef.current.length) {
      handleNavBack();
    } else if (book) {
      setBook(null);
      setLocation(0);
      resetReaderState();
    } else {
      goHome();
    }
  }, [lookup, selectedText, adding, addedText, immersive, book, goHome, exitImmersive, handleNavBack]);

  // Системный «назад»: закрыть открытую книгу → каталог; иначе → главная.
  useEffect(() => {
    setCustomBackHandler(handleBack);
    return () => setCustomBackHandler(null);
  }, [handleBack]);

  const handleScroll = () => {
    setLookup(null);
    if (contentRef.current && posKey) {
      localStorage.setItem(`${posKey}-scroll`, String(contentRef.current.scrollTop));
    }
    updateTextProgress();
  };

  // Меню языка перевода закрывается по тапу вне его
  useEffect(() => {
    if (!langMenuOpen && !tocOpen) return undefined;
    const onDown = (e) => {
      if (!e.target.closest?.('.ss-reader__lang-menu, .ss-reader__lang-btn')) {
        setLangMenuOpen(false);
        setTocOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [langMenuOpen, tocOpen]);

  const tooLong = (selectedText?.length ?? 0) > MAX_SELECTION_LEN;
  const barActive = Boolean(selectedText || adding || addedText);

  return (
    <Panel className={book ? 'ss-panel--reading' : ''}>
      {!immersive && (
        <PanelHeader
          before={<PanelHeaderBack onClick={handleBack} />}
          after={
            book ? (
              <div className="ss-reader__tools">
                {book.kind === 'epub' && tocItems.length ? (
                  <button
                    type="button"
                    className="ss-reader__lang-btn"
                    onClick={() => {
                      setTocOpen((v) => !v);
                      setLangMenuOpen(false);
                    }}
                    aria-label={t('reader.toc')}
                    title={t('reader.toc')}
                  >
                    ≡
                  </button>
                ) : null}
                {pageInfo ? (
                  <button
                    type="button"
                    className="ss-reader__lang-btn ss-reader-progress__label"
                    onClick={() => {
                      setGotoPage(pageInfo.current);
                      setGotoOpen((v) => !v);
                      setTocOpen(false);
                      setLangMenuOpen(false);
                    }}
                    title={t('reader.goto')}
                  >
                    {Math.round((pageInfo.current / pageInfo.total) * 100)}%
                    {chapterLeft ? ` · ${t('reader.chapterLeft', { count: chapterLeft })}` : ''}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="ss-reader__lang-btn"
                  onClick={() => {
                    setLangMenuOpen((v) => !v);
                    setTocOpen(false);
                  }}
                  aria-label={t('reader.translateTo')}
                  title={t('reader.translateTo')}
                >
                  {translateDst.toUpperCase()}
                </button>
                <button
                  type="button"
                  className="ss-reader__fs"
                  onClick={toggleImmersive}
                  aria-label={t('reader.fullscreen')}
                  title={t('reader.fullscreen')}
                >
                  ⤢
                </button>
              </div>
            ) : null
          }
        >
          {book ? book.name : t('reader.title')}
        </PanelHeader>
      )}

      {book ? (
        <>
          <div className={`ss-reader${immersive ? ' ss-reader--immersive' : ''}`}>
            {navBackTo ? (
              <button
                type="button"
                className="ss-reader__navback"
                onClick={handleNavBack}
                aria-label={t('reader.navBack')}
                title={t('reader.navBack')}
              >
                ‹ {navBackTo.page ? t('reader.navBackTo', { page: navBackTo.page }) : t('reader.navBack')}
              </button>
            ) : null}
            {tocOpen && !immersive ? (
              <div className="ss-reader__lang-menu ss-reader__toc-menu" role="menu">
                {tocItems.map((it, i) => (
                  <button
                    key={`${it.href}-${i}`}
                    type="button"
                    role="menuitem"
                    className="ss-reader__lang-item"
                    style={it.depth ? { paddingLeft: 12 + it.depth * 14 } : undefined}
                    onClick={() => {
                      setTocOpen(false);
                      const r = renditionRef.current;
                      if (!r) return;
                      const cfi = r.currentLocation?.()?.start?.cfi;
                      if (cfi) pushNavHistory({ cfi, page: epubPageOf(cfi)?.page ?? null });
                      expectJumpRef.current = true;
                      r.display(it.href);
                    }}
                  >
                    {it.label || it.href}
                  </button>
                ))}
              </div>
            ) : null}
            {langMenuOpen && !immersive ? (
              <div className="ss-reader__lang-menu" role="menu">
                {UI_LOCALES.filter((l) => l.code !== book.src).map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    role="menuitem"
                    className={`ss-reader__lang-item${translateDst === l.code ? ' is-active' : ''}`}
                    onClick={() => {
                      setTranslateLang(l.code);
                      updateSettings({ readerTranslateLang: l.code });
                      setLangMenuOpen(false);
                    }}
                  >
                    {l.nativeName}
                  </button>
                ))}
                {isAndroidNative() ? (
                  <button
                    type="button"
                    role="menuitem"
                    className={`ss-reader__lang-item${volumePagingOn ? ' is-active' : ''}`}
                    onClick={() => {
                      setVolumePagingOn((v) => {
                        const next = !v;
                        updateSettings({ readerVolumePaging: next });
                        return next;
                      });
                    }}
                  >
                    {t('reader.volumePaging')}
                  </button>
                ) : null}
              </div>
            ) : null}
            {immersive ? (
              <button
                type="button"
                className="ss-reader__fs ss-reader__fs--float"
                onClick={toggleImmersive}
                aria-label={t('reader.fullscreen')}
                title={t('reader.fullscreen')}
              >
                ⤡
              </button>
            ) : null}
            {book.kind === 'epub' ? (
              <div className="ss-reader__epub">
                <ReactReader
                  url={book.data}
                  readerStyles={EPUB_READER_STYLES}
                  epubOptions={EPUB_OPTIONS}
                  location={location}
                  locationChanged={handleEpubLocationChanged}
                  getRendition={(r) => {
                    renditionRef.current = r;
                    r.themes?.default?.(EPUB_THEME);
                    guardEpubScroll(r);
                    r.on?.('relocated', (l) => {
                      const d = l?.start?.displayed;
                      setChapterLeft(d?.total ? Math.max(0, d.total - d.page) : null);
                    });
                    // Условные страницы epub (~1024 символа) — как «locations» в читалках.
                    const eb = r?.book;
                    eb?.loaded?.navigation
                      ?.then((nav) => {
                        const flat = [];
                        const walk = (items, depth) => {
                          for (const it of items || []) {
                            flat.push({ label: String(it.label || '').trim(), href: it.href, depth });
                            if (it.subitems?.length) walk(it.subitems, depth + 1);
                          }
                        };
                        walk(nav?.toc, 0);
                        setTocItems(flat.filter((x) => x.href));
                      })
                      .catch(() => {});
                    if (eb?.locations && !epubLocationsReady.current) {
                      epubLocationsReady.current = true;
                      Promise.resolve(eb.ready)
                        // Позиция, которая не дошла через location-проп (гонка с загрузкой книги).
                        .then(() => {
                          const pending = pendingRestoreCfiRef.current;
                          if (pending) {
                            pendingRestoreCfiRef.current = null;
                            r.display(pending);
                          }
                        })
                        .then(() => eb.locations.generate(1024))
                        .then(() => {
                          const total = eb.locations.length();
                          const cfi = r.currentLocation?.()?.start?.cfi;
                          const idx = cfi ? eb.locations.locationFromCfi(cfi) : 0;
                          const page = Math.min(total, Math.max(1, idx + 1));
                          setPageInfo({ current: page, total });
                          if (cfi) lastPosRef.current = { cfi, page };
                        })
                        .catch(() => {});
                    }
                    r.hooks?.content?.register?.((contents) => {
                      const doc = contents.document;
                      // Бегущие колонтитулы книги (position:fixed) epub.js рисует на
                      // каждой странице — «дублирующиеся черточки» вверху текста;
                      // фон-картинка body/html тайлится по колонкам тем же способом.
                      try {
                        const win = contents.window;
                        if (win && doc) {
                          for (const root of [doc.documentElement, doc.body]) {
                            if (root && win.getComputedStyle(root).backgroundImage !== 'none') {
                              root.style.backgroundImage = 'none';
                            }
                          }
                          for (const el of doc.querySelectorAll('body *')) {
                            if (win.getComputedStyle(el).position === 'fixed') {
                              el.style.position = 'static';
                            }
                          }
                        }
                      } catch {
                        /* ignore */
                      }
                      // Свайп листает страницу: обработчик react-reader висит на внешнем
                      // div и не видит жесты внутри iframe — вешаем свой на epub-документ.
                      let swipeX = 0;
                      let swipeY = 0;
                      let swipeT = 0;
                      doc?.addEventListener(
                        'touchstart',
                        (ev) => {
                          if (ev.touches?.length !== 1) return;
                          swipeX = ev.touches[0].clientX;
                          swipeY = ev.touches[0].clientY;
                          swipeT = Date.now();
                          scrollGuardUntilRef.current = Infinity;
                        },
                        { passive: true },
                      );
                      doc?.addEventListener(
                        'touchend',
                        (ev) => {
                          scrollGuardUntilRef.current = Date.now() + 400;
                          const sel = doc.getSelection?.();
                          if (sel && !sel.isCollapsed) return; // выделение — не листаем
                          const t = ev.changedTouches?.[0];
                          if (!t) return;
                          const dx = t.clientX - swipeX;
                          const dy = t.clientY - swipeY;
                          if (Date.now() - swipeT < 800 && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                            flipEpubPage(dx < 0 ? 'down' : 'up');
                          }
                        },
                        { passive: true },
                      );
                      doc?.addEventListener('click', (e) => {
                        const a = e.target?.closest?.('a');
                        if (a) {
                          // Внутренняя ссылка (сноска) — запомним точку возврата
                          // и не открываем словарный попап на цифре ссылки.
                          const href = a.getAttribute?.('href') || '';
                          if (href && !/^(https?|mailto|javascript):/i.test(href)) {
                            const cfi = renditionRef.current?.currentLocation?.()?.start?.cfi;
                            if (cfi) pushNavHistory({ cfi, page: epubPageOf(cfi)?.page ?? null });
                          }
                          return;
                        }
                        handleEpubIframeClick(e, doc, doc.defaultView?.frameElement);
                      }, true);
                    });
                  }}
                  handleTextSelected={handleEpubTextSelected}
                  loadingView={
                    <Box className="ss-center-load">
                      <Spinner size="l" />
                    </Box>
                  }
                />
              </div>
            ) : (
              <div
                ref={(el) => {
                  textAreaRef.current = el;
                  contentRef.current = el;
                }}
                onScroll={handleScroll}
                onClick={handleTextTap}
                className="ss-reader__text"
              >
                {book.text}
              </div>
            )}

            {/* Ползунок «перейти на страницу» — оверлей под шапкой, места в потоке не занимает. */}
            {pageInfo && gotoOpen && !barActive ? (
              <div className="ss-reader-goto">
                <button
                  type="button"
                  className="ss-reader-goto__step"
                  onClick={() => setGotoPage((p) => Math.max(1, p - 1))}
                >
                  −
                </button>
                <input
                  className="ss-reader-goto__range"
                  type="range"
                  min={1}
                  max={pageInfo.total}
                  value={gotoPage}
                  onChange={(e) => setGotoPage(Number(e.target.value))}
                  aria-label={t('reader.goto')}
                />
                <button
                  type="button"
                  className="ss-reader-goto__step"
                  onClick={() => setGotoPage((p) => Math.min(pageInfo.total, p + 1))}
                >
                  +
                </button>
                <Button
                  size="s"
                  onClick={() => {
                    if (goToPage(gotoPage)) setGotoOpen(false);
                  }}
                >
                  {t('reader.gotoTarget', {
                    page: gotoPage,
                    percent: Math.round((gotoPage / pageInfo.total) * 100),
                  })}
                </Button>
              </div>
            ) : null}
            {/* Строка выделения — оверлей поверх текста снизу. */}
            {barActive ? (
              <div className="ss-reader-bar__float">
                <div className="ss-reader-bar__row">
                  <PracticeDictionaryAddBar
                    selectedWord={selectedText}
                    loading={adding}
                    addedWord={addedText}
                    onAdd={handleAddToDictionary}
                    disabled={tooLong}
                  />
                  {selectedText && !adding ? (
                    <Button
                      size="s"
                      mode="secondary"
                      onClick={handleCopySelection}
                    >
                      {t('common.copy')}
                    </Button>
                  ) : null}
                  {selectedText && !adding ? (
                    <Button
                      size="s"
                      mode="secondary"
                      onClick={() => {
                        setSelectedText(null);
                        setSelContext(null);
                        clearNativeSelection();
                      }}
                    >
                      {t('common.cancel')}
                    </Button>
                  ) : null}
                </div>
                {tooLong && selectedText ? (
                  <Footnote style={{ color: 'var(--ss-color-text-negative, #e64646)' }}>
                    {t('reader.selectionTooLong', { max: MAX_SELECTION_LEN })}
                  </Footnote>
                ) : null}
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <>
          {loading && (
            <Box className="ss-center-load">
              <Spinner size="l" />
              <Footnote>{t('reader.downloading')}</Footnote>
            </Box>
          )}

          {error && (
            <Group>
              <Box>
                <Text style={{ color: 'var(--ss-color-text-negative, #e64646)' }}>{error}</Text>
              </Box>
            </Group>
          )}

          {myBooks.length ? (
            <Group header={t('reader.myBooks')}>
              {myBooks.map((entry) => (
                <Cell
                  key={entry.id}
                  subtitle={entry.kind.toUpperCase()}
                  after={
                    <button
                      type="button"
                      className="ss-reader-delete"
                      aria-label={t('common.delete')}
                      onClick={(e) => void handleDeleteMyBook(e, entry)}
                    >
                      ×
                    </button>
                  }
                  onClick={() => void handleOpenMyBook(entry)}
                  disabled={loading}
                >
                  {entry.name}
                </Cell>
              ))}
            </Group>
          ) : null}

          <Group header={t('reader.library')}>
            {READER_CATALOG.map((entry) => (
              <Cell
                key={entry.id}
                subtitle={entry.author}
                after={
                  catalogId === entry.id ? (
                    <Spinner size="s" />
                  ) : (
                    <span className="ss-reader-lang">{entry.lang.toUpperCase()}</span>
                  )
                }
                onClick={() => void handleOpenCatalogBook(entry)}
                disabled={loading}
              >
                {entry.title}
              </Cell>
            ))}
          </Group>

          <Group header={t('reader.uploadTitle')}>
            {!hideFileInput && (
              <div className="ss-reader-upload-btn">
                <Button size="l" stretched>
                  {t('reader.uploadBook')}
                </Button>
                <input
                  type="file"
                  accept=".epub,.fb2,.txt,.md,.markdown,.html,.htm,.srt,.csv,.json,text/*"
                  onChange={(e) => void handleUploadBook(e)}
                  className="ss-reader-upload-btn__input"
                />
              </div>
            )}
            <Box>
              <Footnote>{t('reader.botUploadHint')}</Footnote>
            </Box>
          </Group>

          <Group>
            <Box>
              <Text style={{ textAlign: 'center' }}>{t('reader.instructions')}</Text>
            </Box>
          </Group>
        </>
      )}

      {lookup ? (
        <ReaderWordPopup
          anchorRect={lookup.rect}
          word={lookup.word}
          loading={lookup.loading}
          data={lookup.data}
          error={lookup.error}
          adding={lookupAdding}
          addedWord={lookup.addedWord}
          onAdd={() => void handlePopupAdd()}
          onClose={() => setLookup(null)}
        />
      ) : null}

      {snackbar}
    </Panel>
  );
}

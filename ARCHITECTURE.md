# Seashell: карта проекта

Это шпаргалка для чтения кода. Тут описано, где что лежит и как одно нажатие
кнопки проходит через всю систему. Как пользоваться: открываешь любой файл,
находишь его в этой карте и понимаешь, к какому слою он относится.

---

## 1. Общая картина: три папки и один сервер

| Папка | Что это | Куда деплоится |
|---|---|---|
| `seashell_play` | Android-приложение + **общий бэкенд** (`server/`) | бэкенд → `api.sishel.ru` (VPS, PM2 `seashell-api`); фронт → APK через Android Studio |
| `seashell_tg_clean` | Telegram Mini App (фронт) | `front.sishel.ru` (`npm run deploy:tg-web`) |
| `seashell_vk` | старая VK-версия | заброшена (последний коммит 4 месяца назад) |

Фронты разные, а сервер у всех один. Оба фронта ходят на `api.sishel.ru`.

```
 Telegram (tg_clean)      Android (play)
         \                    /
          \   HTTPS /api/...  /
           v                 v
        server/ из seashell_play   →  PostgreSQL
        (Express, Node.js)         →  LLM (DeepSeek / OpenRouter)
                                   →  Piper (озвучка), Whisper (распознавание речи)
```

> **Бэкенд деплоить и редактировать только из `seashell_play`.**
> В `seashell_tg_clean` папки `server/` нет — устаревшая копия удалена,
> чтобы случайно не затереть прод старым кодом.

---

## 2. Главная абстракция: путь одного клика

Почти любая функция в приложении устроена по одной схеме из 6 шагов. Если её
запомнить, любой новый файл становится «шагом N такой-то цепочки».

```
1. Страница (src/pages/XxxPage.jsx)       пользователь нажал кнопку → обработчик
2. API-клиент (src/api/xxxApi.js)         fetch('/api/xxx', заголовки авторизации)
3. buildAuthHeaders.js                    кто я (Telegram/Google), какой язык учу
          ─── сеть ───
4. server/authMiddleware.js               проверяет «кто я», кладёт req.vkUserId
5. server/routes/xxx.js                   app.post('/api/xxx', ...) — разбирает запрос
6. server/<сервис>.js / db.js / llmClient.js   делает работу: база, LLM, синтез речи
          ─── ответ JSON обратно ───
1. Страница: setState(ответ) → React перерисовывает экран
```

### Пример: озвучка слова (тот самый `tts.js`)

| Шаг | Файл | Что происходит |
|---|---|---|
| 1 | `src/pages/PronounTrainerPage.jsx` | `speakEnglish(text)` по нажатию на карточку |
| 1½ | `src/utils/tts.js` | `speakStudyText` → `speakStudyTextImpl`: остановить прошлый звук, счётчик `speakSeq` отсекает устаревшие вызовы, `inflightSpeaks` склеивает одинаковые запросы (это и был фикс гонки) |
| 2 | `src/api/ttsApi.js` | `postTtsSpeak` → `POST /api/tts/speak` |
| 5–6 | `server/tts.js` | `registerTtsSpeak` → `ensureMp3Cached`: запускает Piper, кладёт mp3 в кэш, возвращает URL |
| 1 | `src/utils/tts.js` | `playUrl(url)` играет mp3; если не вышло, `tryWebSpeech` (голос браузера) |

### Пример: примеры в тренажёре

| Шаг | Файл | Что происходит |
|---|---|---|
| 1 | `PronounTrainerPage.jsx` | `useEffect` при открытии → `fetchTrainerExamples('pronouns-en')` |
| 2 | `src/api/trainerApi.js` | `GET /api/trainer/examples?lesson=...` |
| 5 | `server/routes/trainer.js` | ищет урок в таблице `trainer_examples`; если пусто, запускает генерацию в фоне и отвечает `found:false` |
| 6 | `server/trainerGenerator.js` | промпт → LLM → `validateTrainerPayload` (только разрешённые слова) |
| 6 | `server/trainerLessons.js` | список уроков; `cumulativeVocab` / `allowedTrainerWords` = твой кумулятивный словарь по `targetLang` |
| 1 | страница | `setGenerated(r)`; пока данных с сервера нет, работает на встроенных `src/data/pronounTrainerEn.js` |

---

## 3. Фронтенд (`src/`): что в какой папке

| Папка / файл | Роль | Аналогия |
|---|---|---|
| `main.jsx` | точка входа: применяет тему и стили, монтирует `<App/>`, ловит ошибки загрузки | включатель |
| `App.jsx` | **таблица маршрутов**: адрес `#/trainers/pronouns` → `PronounTrainerPage`; узнаёт пользователя Telegram | оглавление |
| `pages/` | экраны, по одному файлу на экран (самые крупные файлы) | комнаты |
| `components/` | переиспользуемые куски UI; базовые кирпичи в `Ui.jsx` (`Panel`, `Button`, `Input`, `Cell`…) | мебель |
| `api/` | общение с сервером, по файлу на тему (`dictionaryApi`, `practiceApi`, `ttsApi`…) | телефон |
| `hooks/` | `useXxx`: логика, которую делят несколько страниц (кнопка «назад», язык, микрофон) | общие привычки |
| `utils/` | чистые функции и сервисы без UI: `tts.js`, `settings.js` (настройки в localStorage), `contentLocale.js` | инструменты |
| `i18n/` | переводы интерфейса: `t('trainer.word.i')` → текст на языке UI; `messages/en.js`, `ru.js`… | словарик |
| `modules/<код>/` | настройки для каждого изучаемого языка (34 папки, все по одному шаблону) | |
| `platform/` | Telegram SDK, id пользователя, Google-вход | |
| `data/` | встроенный контент тренажёров (слова, шаги, оси) | |
| `content/` | большие статические данные: неправильные глаголы, политика конфиденциальности | |
| `styles/` | CSS; тема и UI-стиль переключаются классами на корневом `div` | |

### Экраны и адреса

| Адрес (`#/...`) | Страница | Что делает |
|---|---|---|
| `/` | `HomePage` | главное меню |
| `/dictionary` | `DictionaryPage` (1450 строк, самая большая) | словарь: добавить слово → LLM генерирует примеры |
| `/irregular-verbs` | `IrregularVerbsPage` | неправильные глаголы |
| `/trainers` | `TrainersHubPage` | список уроков |
| `/trainers/pronouns`, `/smalltalk`, `/questions`, `-es` | `*TrainerPage` | уроки Beginner |
| `/practice` | `PracticeHubPage` | хаб разговорной практики |
| `/practice/chat`, `/expert`, `/word/:id`, `/pattern` | `PracticePage`, `ExpertPracticePage`, `WordPracticePage`, `PatternPracticePage` | чаты с LLM |
| `/text-reader` (TG) / `/reader` (Play) | `TextReaderPage` / `ReaderPage` | читалка книг со сносками-переводами |
| `/settings`, `/premium`, `/admin`, `/language`, `/learn-language` | | настройки, оплата, админка, языки |

---

## 4. Бэкенд (`seashell_play/server/`)

| Файл | Роль |
|---|---|
| `index.js` | запуск: подключает middleware, вызывает все `registerXxxRoutes(app)`, стартует сервер на порту 3001 |
| `authMiddleware.js` | цепочка «кто это»: Play-секрет → Google-токен → Telegram initData → dev-заголовки. Результат: `req.vkUserId` (историческое имя, на деле это id любого пользователя) |
| `routes/dictionary.js` | `/api/words`, `/api/sets`, примеры, неправильные глаголы |
| `routes/practice.js` | `/api/practice/*`: ходы во всех режимах чата, сессии, эксперты |
| `routes/trainer.js` | `/api/trainer/examples` |
| `routes/reader.js` | `/api/reader/*`: книги с Gutenberg, определения из Викисловаря, «мои книги» |
| `routes/user.js`, `routes/admin.js` | профиль, лимиты, оплата Stars, реклама; админка |
| `tts.js`, `stt.js` | озвучка (Piper/espeak) и распознавание речи (Whisper) |
| `llmClient.js` | все промпты и вызовы LLM: `generateWordExamples`, `generatePracticeTurn`… |
| `llmQueue.js` | очередь к LLM: по умолчанию 1 запрос одновременно и пауза 1,5 с между запросами, чтобы не словить лимит провайдера |
| `llmProvider.js`, `openrouter.js`, `deepseek.js` | какой провайдер и модель (по умолчанию DeepSeek) |
| `practiceService.js` | логика хода в чате: собрать историю → LLM → сохранить |
| `db.js`, `practiceDb.js`, `*Db.js` | SQL-запросы к PostgreSQL; таблицы создаются при старте (`CREATE TABLE IF NOT EXISTS`) |
| `trainerLessons.js`, `trainerGenerator.js` | реестр уроков и генерация примеров |
| `prompts/` | тексты промптов: `templates/` общие, `targets/<язык>/` для каждого изучаемого языка |
| `telegramBooks.js`, `telegramBilling.js` | бот: приём книг файлами, оплата Stars |
| `tests/` | тесты (`npm test`) |

---

## 5. Повторяющиеся паттерны: по ним узнаётся код

Это и есть «абстракции». Когда видишь их в пятый раз, они начинают узнаваться сами.

1. **Загрузить данные при открытии экрана.**
   ```js
   useEffect(() => {
     let live = true;
     fetchSomething().then((r) => { if (live) setData(r); });
     return () => { live = false; };   // ушли с экрана — ответ уже не нужен
   }, []);
   ```
   Встречается почти на каждой странице. Флаг `live` — это защита от гонки,
   по той же идее, что и `speakSeq` в `tts.js`.

2. **Состояние экрана = набор `useState`.** В начале каждой страницы идёт столбик
   `const [x, setX] = useState(...)`. Это всё, что экран «помнит». Вызвал `setX`,
   и экран перерисовался.

3. **API-клиент = одна функция на один адрес сервера.** `fetch(apiUrl('/...'), { headers: await buildAuthHeaders() })`,
   потом проверка `r.ok`, потом `r.json()`. Все файлы в `src/api/` написаны одинаково.

4. **Маршрут на сервере = `app.post('/api/...', async (req, res) => {...})`.** Читает `req.body` / `req.query`,
   берёт пользователя из `req.vkUserId`, отвечает `res.json(...)` или `res.status(4xx)`.

5. **Тяжёлая работа ставится в очередь:** `enqueueLlm(() => generate...())`. Так сделаны все вызовы LLM.

6. **Прогресс хранится в браузере:** `localStorage.getItem/setItem` в `try/catch` (в приватном режиме может падать).

7. **Шаблон с копиями.** Страницы тренажёров — это один файл, скопированный с заменой данных:
   `PronounTrainerPage` и `SmalltalkTrainerPage` по 555 строк, и после переименования
   они отличаются примерно двадцатью строками. То же с 34 папками `modules/<код>/`
   и 33 файлами `*CardTranslationLocalePicker.jsx`. Разобрал один, значит понял все.

8. **Переводы интерфейса:** `const { t } = useI18n();` → `t('ключ')`. Ключ ищется в `i18n/messages/<язык>.js`,
   если не нашёлся, берётся английский.

---

## 6. Чем отличаются TG и Play

- `src/` почти общий. Различаются около 40 файлов: вход (Telegram или Google),
  `platform/`, `buildAuthHeaders`, настройки, часть `tts.js`, переводы.
- В Play есть `SignInPage`, `OnboardingPage`. Читалка там называется `ReaderPage`, в TG `TextReaderPage`
  (содержимое одинаковое, отличается только имя).
- Уроки тренажёров должны быть одинаковыми в обоих репо: сначала делаются в play,
  потом копируются (см. `.devin/skills/trainer-lessons/SKILL.md`).

---

## 7. Как читать дальше

Порядок, в котором файлы проще всего «щёлкают»:

1. `src/App.jsx`: таблица маршрутов, весь «скелет» приложения на одном экране
2. `src/api/trainerApi.js`: самый короткий API-клиент (22 строки)
3. `server/routes/trainer.js`: самый короткий маршрут сервера, это его пара
4. `src/pages/PronounTrainerPage.jsx`: эталонная страница (`useState`, `useEffect`, обработчики)
5. `src/utils/tts.js`: асинхронность и гонки (ты уже знаешь, что тут чинили)
6. `server/llmQueue.js`: очередь, 80 строк
7. `src/pages/DictionaryPage.jsx`: большой экран, когда первые шесть уже понятны

Вопросы для самопроверки к любому файлу:
- К какому слою он относится (шаг 1–6 из раздела 2)?
- Какое у него состояние и где оно меняется?
- Кто его вызывает и кого вызывает он?

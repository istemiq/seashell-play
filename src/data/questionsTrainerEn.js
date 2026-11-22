/**
 * Контент тренажёра вопросов (English, beginner, урок 3).
 * Словарь строится на уроках 1–2 (местоимения+глаголы, смолтолк) —
 * новые слова добавляются порцией (правило накопления, см. server/trainerLessons.js).
 * Шаг: короткая реплика с пропуском (before/after), ситуация на языке UI,
 * две опции с семантическими тегами и объяснением сдвига смысла.
 */
/**
 * Уровень 0 — словарь к уроку. Карточка = картинка + слово + перевод
 * «за шторкой» (i18n-ключ trKey). Картинки: public/trainer/questions/<id>.png
 */
export const QUESTIONS_WORDS_EN = [
  { id: 'what', word: 'what', trKey: 'trainer.word.what' },
  { id: 'who', word: 'who', trKey: 'trainer.word.who' },
  { id: 'where', word: 'where', trKey: 'trainer.word.where' },
  { id: 'when', word: 'when', trKey: 'trainer.word.when' },
  { id: 'why', word: 'why', trKey: 'trainer.word.why' },
  { id: 'how', word: 'how', trKey: 'trainer.word.how' },
  { id: 'this', word: 'this', trKey: 'trainer.word.this' },
  { id: 'that', word: 'that', trKey: 'trainer.word.that' },
  { id: 'here', word: 'here', trKey: 'trainer.word.here' },
  { id: 'there', word: 'there', trKey: 'trainer.word.there' },
];

export const QUESTIONS_STEPS_EN = [
  {
    axis: 'trainer.questions.axisWhat',
    before: '— ',
    after: ' is this? — It is a book.',
    situation: 'trainer.questions.sit1',
    target: 'What',
    options: [
      { word: 'What', tag: 'trainer.questions.tagThing', text: 'trainer.questions.whatRight' },
      { word: 'Who', tag: 'trainer.questions.tagPerson', text: 'trainer.questions.whatWrong' },
    ],
  },
  {
    axis: 'trainer.questions.axisWho',
    before: '— ',
    after: ' is that? — My friend.',
    situation: 'trainer.questions.sit2',
    target: 'Who',
    options: [
      { word: 'Who', tag: 'trainer.questions.tagPerson', text: 'trainer.questions.whoRight' },
      { word: 'What', tag: 'trainer.questions.tagThing', text: 'trainer.questions.whoWrong' },
    ],
  },
  {
    axis: 'trainer.questions.axisWhere',
    before: '— ',
    after: ' is the book? — Here.',
    situation: 'trainer.questions.sit3',
    target: 'Where',
    options: [
      { word: 'Where', tag: 'trainer.questions.tagPlace', text: 'trainer.questions.whereRight' },
      { word: 'When', tag: 'trainer.questions.tagTime', text: 'trainer.questions.whereWrong' },
    ],
  },
  {
    axis: 'trainer.questions.axisWhen',
    before: '— ',
    after: ' do you walk? — In the morning.',
    situation: 'trainer.questions.sit4',
    target: 'When',
    options: [
      { word: 'When', tag: 'trainer.questions.tagTime', text: 'trainer.questions.whenRight' },
      { word: 'Where', tag: 'trainer.questions.tagPlace', text: 'trainer.questions.whenWrong' },
    ],
  },
  {
    axis: 'trainer.questions.axisHow',
    before: '— ',
    after: ' are you? — Fine, thanks.',
    situation: 'trainer.questions.sit5',
    target: 'How',
    options: [
      { word: 'How', tag: 'trainer.questions.tagManner', text: 'trainer.questions.howRight' },
      { word: 'Why', tag: 'trainer.questions.tagReason', text: 'trainer.questions.howWrong' },
    ],
  },
  {
    axis: 'trainer.questions.axisWhy',
    before: '— ',
    after: ' do you play? — Because it is good.',
    situation: 'trainer.questions.sit6',
    target: 'Why',
    options: [
      { word: 'Why', tag: 'trainer.questions.tagReason', text: 'trainer.questions.whyRight' },
      { word: 'How', tag: 'trainer.questions.tagManner', text: 'trainer.questions.whyWrong' },
    ],
  },
  {
    axis: 'trainer.questions.axisThis',
    before: '— Look, ',
    after: ' is my dog. — Nice!',
    situation: 'trainer.questions.sit7',
    target: 'this',
    options: [
      { word: 'this', tag: 'trainer.questions.tagNear', text: 'trainer.questions.thisRight' },
      { word: 'that', tag: 'trainer.questions.tagFar', text: 'trainer.questions.thisWrong' },
    ],
  },
  {
    axis: 'trainer.questions.axisHere',
    before: '— Where is my book? — The book is ',
    after: '.',
    situation: 'trainer.questions.sit8',
    target: 'here',
    options: [
      { word: 'here', tag: 'trainer.questions.tagNear', text: 'trainer.questions.hereRight' },
      { word: 'there', tag: 'trainer.questions.tagFar', text: 'trainer.questions.hereWrong' },
    ],
  },
];

/**
 * Шаблоны контрастных осей для сгенерированных сервером фреймов
 * (GET /api/trainer/examples?lesson=questions-en). Инсайты общие для
 * любой рамки оси — контраст слов не меняется от реплики к реплике.
 */
export const QUESTIONS_AXES_EN = {
  'what-who': {
    axis: 'trainer.questions.axisWhat',
    target: 'What',
    options: [
      { word: 'What', tag: 'trainer.questions.tagThing', text: 'trainer.questions.whatRight' },
      { word: 'Who', tag: 'trainer.questions.tagPerson', text: 'trainer.questions.whatWrong' },
    ],
  },
  'who-what': {
    axis: 'trainer.questions.axisWho',
    target: 'Who',
    options: [
      { word: 'Who', tag: 'trainer.questions.tagPerson', text: 'trainer.questions.whoRight' },
      { word: 'What', tag: 'trainer.questions.tagThing', text: 'trainer.questions.whoWrong' },
    ],
  },
  'where-when': {
    axis: 'trainer.questions.axisWhere',
    target: 'Where',
    options: [
      { word: 'Where', tag: 'trainer.questions.tagPlace', text: 'trainer.questions.whereRight' },
      { word: 'When', tag: 'trainer.questions.tagTime', text: 'trainer.questions.whereWrong' },
    ],
  },
  'when-where': {
    axis: 'trainer.questions.axisWhen',
    target: 'When',
    options: [
      { word: 'When', tag: 'trainer.questions.tagTime', text: 'trainer.questions.whenRight' },
      { word: 'Where', tag: 'trainer.questions.tagPlace', text: 'trainer.questions.whenWrong' },
    ],
  },
  'how-why': {
    axis: 'trainer.questions.axisHow',
    target: 'How',
    options: [
      { word: 'How', tag: 'trainer.questions.tagManner', text: 'trainer.questions.howRight' },
      { word: 'Why', tag: 'trainer.questions.tagReason', text: 'trainer.questions.howWrong' },
    ],
  },
  'why-how': {
    axis: 'trainer.questions.axisWhy',
    target: 'Why',
    options: [
      { word: 'Why', tag: 'trainer.questions.tagReason', text: 'trainer.questions.whyRight' },
      { word: 'How', tag: 'trainer.questions.tagManner', text: 'trainer.questions.whyWrong' },
    ],
  },
  'this-that': {
    axis: 'trainer.questions.axisThis',
    target: 'this',
    options: [
      { word: 'this', tag: 'trainer.questions.tagNear', text: 'trainer.questions.thisRight' },
      { word: 'that', tag: 'trainer.questions.tagFar', text: 'trainer.questions.thisWrong' },
    ],
  },
  'here-there': {
    axis: 'trainer.questions.axisHere',
    target: 'here',
    options: [
      { word: 'here', tag: 'trainer.questions.tagNear', text: 'trainer.questions.hereRight' },
      { word: 'there', tag: 'trainer.questions.tagFar', text: 'trainer.questions.hereWrong' },
    ],
  },
};

/**
 * Превращает сгенерированные фреймы {axis, before, after} в шаги тренажёра
 * по шаблону оси. Невалидные/неизвестные оси отбрасываются.
 */
export function questionsGeneratedSteps(frames) {
  return (Array.isArray(frames) ? frames : [])
    .map((f) => {
      const tpl = QUESTIONS_AXES_EN[String(f?.axis || '')];
      if (!tpl || typeof f?.before !== 'string' || typeof f?.after !== 'string') return null;
      const words = tpl.options.map((o) => o.word.toLowerCase());
      const target = words.includes(String(f?.target || '').toLowerCase())
        ? tpl.options[words.indexOf(String(f.target).toLowerCase())].word
        : tpl.target;
      return {
        axis: tpl.axis,
        before: f.before,
        after: f.after,
        situation: 'trainer.sitExtra',
        target,
        options: tpl.options,
      };
    })
    .filter(Boolean);
}

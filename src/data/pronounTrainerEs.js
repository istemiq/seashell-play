/**
 * Контент тренажёра местоимений (Español, beginner, урок 1 ES-ветки).
 * Испанская программа — отдельная цепочка накопления (см. targetLang
 * в server/trainerLessons.js). Шаг: фраза с пропуском (before/after),
 * ситуация на языке UI, две опции с тегами и объяснением.
 * `target` — правильный вариант.
 */
/**
 * Уровень 0 — словарь к уроку. Карточка = картинка + слово + перевод
 * «за шторкой» (i18n-ключ trKey). Картинки те же, что у урока en:
 * public/trainer/pronouns/<img>.png (`img` — id английской карточки).
 */
export const PRONOUN_WORDS_ES = [
  { id: 'yo', word: 'yo', trKey: 'trainer.word.yo', img: 'i' },
  { id: 'tu', word: 'tú', trKey: 'trainer.word.tu', img: 'you' },
  { id: 'el', word: 'él', trKey: 'trainer.word.el', img: 'he' },
  { id: 'ella', word: 'ella', trKey: 'trainer.word.ella', img: 'she' },
  { id: 'nosotros', word: 'nosotros', trKey: 'trainer.word.nosotros', img: 'we' },
  { id: 'ellos', word: 'ellos', trKey: 'trainer.word.ellos', img: 'they' },
  { id: 'ellas', word: 'ellas', trKey: 'trainer.word.ellas', img: 'they' },
  { id: 'comer', word: 'comer', trKey: 'trainer.word.comer', img: 'eat' },
  { id: 'beber', word: 'beber', trKey: 'trainer.word.beber', img: 'drink' },
  { id: 'correr', word: 'correr', trKey: 'trainer.word.correr', img: 'run' },
  { id: 'leer', word: 'leer', trKey: 'trainer.word.leer', img: 'read' },
  { id: 'jugar', word: 'jugar', trKey: 'trainer.word.jugar', img: 'play' },
  { id: 'caminar', word: 'caminar', trKey: 'trainer.word.caminar', img: 'walk' },
  { id: 'dormir', word: 'dormir', trKey: 'trainer.word.dormir', img: 'sleep' },
];

export const PRONOUN_STEPS_ES = [
  {
    axis: 'trainer.pronounsEs.axisYoTu',
    before: '',
    after: ' como té.',
    situation: 'trainer.pronounsEs.sit1',
    target: 'Yo',
    options: [
      { word: 'Yo', tag: 'trainer.pronounsEs.tagYo', text: 'trainer.pronounsEs.i1right' },
      { word: 'Tú', tag: 'trainer.pronounsEs.tagTu', text: 'trainer.pronounsEs.i1wrong' },
    ],
  },
  {
    axis: 'trainer.pronounsEs.axisTuYo',
    before: '',
    after: ' bebes agua.',
    situation: 'trainer.pronounsEs.sit2',
    target: 'Tú',
    options: [
      { word: 'Tú', tag: 'trainer.pronounsEs.tagTu', text: 'trainer.pronounsEs.i2right' },
      { word: 'Yo', tag: 'trainer.pronounsEs.tagYo', text: 'trainer.pronounsEs.i2wrong' },
    ],
  },
  {
    axis: 'trainer.pronounsEs.axisElElla',
    before: '',
    after: ' es niño.',
    situation: 'trainer.pronounsEs.sit3',
    target: 'Él',
    options: [
      { word: 'Él', tag: 'trainer.pronounsEs.tagMasc', text: 'trainer.pronounsEs.i3right' },
      { word: 'Ella', tag: 'trainer.pronounsEs.tagFem', text: 'trainer.pronounsEs.i3wrong' },
    ],
  },
  {
    axis: 'trainer.pronounsEs.axisEllaEl',
    before: '',
    after: ' es niña.',
    situation: 'trainer.pronounsEs.sit4',
    target: 'Ella',
    options: [
      { word: 'Ella', tag: 'trainer.pronounsEs.tagFem', text: 'trainer.pronounsEs.i4right' },
      { word: 'Él', tag: 'trainer.pronounsEs.tagMasc', text: 'trainer.pronounsEs.i4wrong' },
    ],
  },
  {
    axis: 'trainer.pronounsEs.axisNosotrosEllos',
    before: '',
    after: ' comemos.',
    situation: 'trainer.pronounsEs.sit5',
    target: 'Nosotros',
    options: [
      { word: 'Nosotros', tag: 'trainer.pronounsEs.tagWe', text: 'trainer.pronounsEs.i5right' },
      { word: 'Ellos', tag: 'trainer.pronounsEs.tagThey', text: 'trainer.pronounsEs.i5wrong' },
    ],
  },
  {
    axis: 'trainer.pronounsEs.axisEllosNosotros',
    before: '',
    after: ' corren.',
    situation: 'trainer.pronounsEs.sit6',
    target: 'Ellos',
    options: [
      { word: 'Ellos', tag: 'trainer.pronounsEs.tagThey', text: 'trainer.pronounsEs.i6right' },
      { word: 'Nosotros', tag: 'trainer.pronounsEs.tagWe', text: 'trainer.pronounsEs.i6wrong' },
    ],
  },
  {
    axis: 'trainer.pronounsEs.axisEllasEllos',
    before: '',
    after: ' son niñas.',
    situation: 'trainer.pronounsEs.sit7',
    target: 'Ellas',
    options: [
      { word: 'Ellas', tag: 'trainer.pronounsEs.tagFem', text: 'trainer.pronounsEs.i7right' },
      { word: 'Ellos', tag: 'trainer.pronounsEs.tagMasc', text: 'trainer.pronounsEs.i7wrong' },
    ],
  },
  {
    axis: 'trainer.pronounsEs.axisYoEl',
    before: '',
    after: ' leo un libro.',
    situation: 'trainer.pronounsEs.sit8',
    target: 'Yo',
    options: [
      { word: 'Yo', tag: 'trainer.pronounsEs.tagYo', text: 'trainer.pronounsEs.i8right' },
      { word: 'Él', tag: 'trainer.pronounsEs.tagMasc', text: 'trainer.pronounsEs.i8wrong' },
    ],
  },
];

/**
 * Шаблоны контрастных осей для сгенерированных сервером фреймов
 * (GET /api/trainer/examples?lesson=pronouns-es). Инсайты общие для
 * любой рамки оси — контраст форм не меняется от предложения к предложению.
 */
export const PRONOUN_AXES_ES = {
  'yo-tu': {
    axis: 'trainer.pronounsEs.axisYoTu',
    target: 'Yo',
    options: [
      { word: 'Yo', tag: 'trainer.pronounsEs.tagYo', text: 'trainer.pronounsEs.i1right' },
      { word: 'Tú', tag: 'trainer.pronounsEs.tagTu', text: 'trainer.pronounsEs.i1wrong' },
    ],
  },
  'tu-yo': {
    axis: 'trainer.pronounsEs.axisTuYo',
    target: 'Tú',
    options: [
      { word: 'Tú', tag: 'trainer.pronounsEs.tagTu', text: 'trainer.pronounsEs.i2right' },
      { word: 'Yo', tag: 'trainer.pronounsEs.tagYo', text: 'trainer.pronounsEs.i2wrong' },
    ],
  },
  'el-ella': {
    axis: 'trainer.pronounsEs.axisElElla',
    target: 'Él',
    options: [
      { word: 'Él', tag: 'trainer.pronounsEs.tagMasc', text: 'trainer.pronounsEs.i3right' },
      { word: 'Ella', tag: 'trainer.pronounsEs.tagFem', text: 'trainer.pronounsEs.i3wrong' },
    ],
  },
  'ella-el': {
    axis: 'trainer.pronounsEs.axisEllaEl',
    target: 'Ella',
    options: [
      { word: 'Ella', tag: 'trainer.pronounsEs.tagFem', text: 'trainer.pronounsEs.i4right' },
      { word: 'Él', tag: 'trainer.pronounsEs.tagMasc', text: 'trainer.pronounsEs.i4wrong' },
    ],
  },
  'nosotros-ellos': {
    axis: 'trainer.pronounsEs.axisNosotrosEllos',
    target: 'Nosotros',
    options: [
      { word: 'Nosotros', tag: 'trainer.pronounsEs.tagWe', text: 'trainer.pronounsEs.i5right' },
      { word: 'Ellos', tag: 'trainer.pronounsEs.tagThey', text: 'trainer.pronounsEs.i5wrong' },
    ],
  },
  'ellos-nosotros': {
    axis: 'trainer.pronounsEs.axisEllosNosotros',
    target: 'Ellos',
    options: [
      { word: 'Ellos', tag: 'trainer.pronounsEs.tagThey', text: 'trainer.pronounsEs.i6right' },
      { word: 'Nosotros', tag: 'trainer.pronounsEs.tagWe', text: 'trainer.pronounsEs.i6wrong' },
    ],
  },
  'ellas-ellos': {
    axis: 'trainer.pronounsEs.axisEllasEllos',
    target: 'Ellas',
    options: [
      { word: 'Ellas', tag: 'trainer.pronounsEs.tagFem', text: 'trainer.pronounsEs.i7right' },
      { word: 'Ellos', tag: 'trainer.pronounsEs.tagMasc', text: 'trainer.pronounsEs.i7wrong' },
    ],
  },
  'yo-el': {
    axis: 'trainer.pronounsEs.axisYoEl',
    target: 'Yo',
    options: [
      { word: 'Yo', tag: 'trainer.pronounsEs.tagYo', text: 'trainer.pronounsEs.i8right' },
      { word: 'Él', tag: 'trainer.pronounsEs.tagMasc', text: 'trainer.pronounsEs.i8wrong' },
    ],
  },
};

/**
 * Превращает сгенерированные фреймы {axis, before, after} в шаги тренажёра
 * по шаблону оси. Невалидные/неизвестные оси отбрасываются.
 */
export function pronounEsGeneratedSteps(frames) {
  return (Array.isArray(frames) ? frames : [])
    .map((f) => {
      const tpl = PRONOUN_AXES_ES[String(f?.axis || '')];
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

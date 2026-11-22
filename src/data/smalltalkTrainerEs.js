/**
 * Контент тренажёра смолтолка (Español, beginner, урок 2 ES-ветки).
 * Словарь строится на местоимениях/глаголах урока pronouns-es —
 * новые слова добавляются порцией (правило накопления,
 * см. server/trainerLessons.js).
 * Шаг: короткая реплика с пропуском (before/after), ситуация на языке UI,
 * две опции с семантическими тегами и объяснением сдвига смысла.
 */
/**
 * Уровень 0 — словарь к уроку. Карточка = картинка + слово + перевод
 * «за шторкой» (i18n-ключ trKey). Картинки те же, что у урока en:
 * public/trainer/smalltalk/<img>.png (`img` — id английской карточки).
 */
export const SMALLTALK_WORDS_ES = [
  { id: 'hola', word: 'hola', trKey: 'trainer.word.hola', img: 'hello' },
  { id: 'adios', word: 'adiós', trKey: 'trainer.word.adios', img: 'bye' },
  { id: 'porfavor', word: 'por favor', trKey: 'trainer.word.porfavor', img: 'please' },
  { id: 'gracias', word: 'gracias', trKey: 'trainer.word.gracias', img: 'thanks' },
  { id: 'perdon', word: 'perdón', trKey: 'trainer.word.perdon', img: 'sorry' },
  { id: 'si', word: 'sí', trKey: 'trainer.word.si', img: 'yes' },
  { id: 'no', word: 'no', trKey: 'trainer.word.no', img: 'no' },
  { id: 'bueno', word: 'bueno', trKey: 'trainer.word.bueno', img: 'good' },
  { id: 'manana', word: 'mañana', trKey: 'trainer.word.manana', img: 'morning' },
  { id: 'tarde', word: 'tarde', trKey: 'trainer.word.tarde', img: 'evening' },
  { id: 'noche', word: 'noche', trKey: 'trainer.word.noche', img: 'night' },
  { id: 'nombre', word: 'nombre', trKey: 'trainer.word.nombre', img: 'name' },
  { id: 'encantado', word: 'encantado', trKey: 'trainer.word.encantado', img: 'nice' },
  { id: 'conocer', word: 'conocer', trKey: 'trainer.word.conocer', img: 'meet' },
  { id: 'bien', word: 'bien', trKey: 'trainer.word.bien', img: 'fine' },
];

export const SMALLTALK_STEPS_ES = [
  {
    axis: 'trainer.smalltalkEs.axisGreet',
    before: '— ',
    after: '! Encantado.',
    situation: 'trainer.smalltalkEs.sit1',
    target: 'Hola',
    options: [
      { word: 'Hola', tag: 'trainer.smalltalkEs.tagGreet', text: 'trainer.smalltalkEs.greetRight' },
      { word: 'Adiós', tag: 'trainer.smalltalkEs.tagFarewell', text: 'trainer.smalltalkEs.greetWrong' },
    ],
  },
  {
    axis: 'trainer.smalltalkEs.axisFarewell',
    before: '— ',
    after: '! Buenas noches.',
    situation: 'trainer.smalltalkEs.sit2',
    target: 'Adiós',
    options: [
      { word: 'Adiós', tag: 'trainer.smalltalkEs.tagFarewell', text: 'trainer.smalltalkEs.byeRight' },
      { word: 'Hola', tag: 'trainer.smalltalkEs.tagGreet', text: 'trainer.smalltalkEs.byeWrong' },
    ],
  },
  {
    axis: 'trainer.smalltalkEs.axisYes',
    before: '— ¿Es bueno? — ',
    after: ', es bueno.',
    situation: 'trainer.smalltalkEs.sit3',
    target: 'Sí',
    options: [
      { word: 'Sí', tag: 'trainer.smalltalkEs.tagAgree', text: 'trainer.smalltalkEs.yesRight' },
      { word: 'No', tag: 'trainer.smalltalkEs.tagRefuse', text: 'trainer.smalltalkEs.yesWrong' },
    ],
  },
  {
    axis: 'trainer.smalltalkEs.axisNo',
    before: '— ¿Corres? — ',
    after: ', yo duermo.',
    situation: 'trainer.smalltalkEs.sit4',
    target: 'No',
    options: [
      { word: 'No', tag: 'trainer.smalltalkEs.tagRefuse', text: 'trainer.smalltalkEs.noRight' },
      { word: 'Sí', tag: 'trainer.smalltalkEs.tagAgree', text: 'trainer.smalltalkEs.noWrong' },
    ],
  },
  {
    axis: 'trainer.smalltalkEs.axisPlease',
    before: '— Lee el libro, ',
    after: '!',
    situation: 'trainer.smalltalkEs.sit5',
    target: 'por favor',
    options: [
      { word: 'por favor', tag: 'trainer.smalltalkEs.tagAsk', text: 'trainer.smalltalkEs.pleaseRight' },
      { word: 'gracias', tag: 'trainer.smalltalkEs.tagThank', text: 'trainer.smalltalkEs.pleaseWrong' },
    ],
  },
  {
    axis: 'trainer.smalltalkEs.axisThanks',
    before: '— El té es bueno. — ',
    after: '!',
    situation: 'trainer.smalltalkEs.sit6',
    target: 'Gracias',
    options: [
      { word: 'Gracias', tag: 'trainer.smalltalkEs.tagThank', text: 'trainer.smalltalkEs.thanksRight' },
      { word: 'Perdón', tag: 'trainer.smalltalkEs.tagSorry', text: 'trainer.smalltalkEs.thanksWrong' },
    ],
  },
  {
    axis: 'trainer.smalltalkEs.axisSorry',
    before: '— Yo como tu té. — ',
    after: '!',
    situation: 'trainer.smalltalkEs.sit7',
    target: 'Perdón',
    options: [
      { word: 'Perdón', tag: 'trainer.smalltalkEs.tagSorry', text: 'trainer.smalltalkEs.sorryRight' },
      { word: 'Gracias', tag: 'trainer.smalltalkEs.tagThank', text: 'trainer.smalltalkEs.sorryWrong' },
    ],
  },
  {
    axis: 'trainer.smalltalkEs.axisNight',
    before: '— Ella duerme. Buenas ',
    after: '!',
    situation: 'trainer.smalltalkEs.sit8',
    target: 'noches',
    options: [
      { word: 'noches', tag: 'trainer.smalltalkEs.tagNight', text: 'trainer.smalltalkEs.nightRight' },
      { word: 'mañana', tag: 'trainer.smalltalkEs.tagMorning', text: 'trainer.smalltalkEs.nightWrong' },
    ],
  },
];

/**
 * Шаблоны контрастных осей для сгенерированных сервером фреймов
 * (GET /api/trainer/examples?lesson=smalltalk-es). Инсайты общие для
 * любой рамки оси — контраст слов не меняется от реплики к реплике.
 */
export const SMALLTALK_AXES_ES = {
  'hola-adios': {
    axis: 'trainer.smalltalkEs.axisGreet',
    target: 'Hola',
    options: [
      { word: 'Hola', tag: 'trainer.smalltalkEs.tagGreet', text: 'trainer.smalltalkEs.greetRight' },
      { word: 'Adiós', tag: 'trainer.smalltalkEs.tagFarewell', text: 'trainer.smalltalkEs.greetWrong' },
    ],
  },
  'adios-hola': {
    axis: 'trainer.smalltalkEs.axisFarewell',
    target: 'Adiós',
    options: [
      { word: 'Adiós', tag: 'trainer.smalltalkEs.tagFarewell', text: 'trainer.smalltalkEs.byeRight' },
      { word: 'Hola', tag: 'trainer.smalltalkEs.tagGreet', text: 'trainer.smalltalkEs.byeWrong' },
    ],
  },
  'si-no': {
    axis: 'trainer.smalltalkEs.axisYes',
    target: 'Sí',
    options: [
      { word: 'Sí', tag: 'trainer.smalltalkEs.tagAgree', text: 'trainer.smalltalkEs.yesRight' },
      { word: 'No', tag: 'trainer.smalltalkEs.tagRefuse', text: 'trainer.smalltalkEs.yesWrong' },
    ],
  },
  'no-si': {
    axis: 'trainer.smalltalkEs.axisNo',
    target: 'No',
    options: [
      { word: 'No', tag: 'trainer.smalltalkEs.tagRefuse', text: 'trainer.smalltalkEs.noRight' },
      { word: 'Sí', tag: 'trainer.smalltalkEs.tagAgree', text: 'trainer.smalltalkEs.noWrong' },
    ],
  },
  'porfavor-gracias': {
    axis: 'trainer.smalltalkEs.axisPlease',
    target: 'por favor',
    options: [
      { word: 'por favor', tag: 'trainer.smalltalkEs.tagAsk', text: 'trainer.smalltalkEs.pleaseRight' },
      { word: 'gracias', tag: 'trainer.smalltalkEs.tagThank', text: 'trainer.smalltalkEs.pleaseWrong' },
    ],
  },
  'gracias-perdon': {
    axis: 'trainer.smalltalkEs.axisThanks',
    target: 'Gracias',
    options: [
      { word: 'Gracias', tag: 'trainer.smalltalkEs.tagThank', text: 'trainer.smalltalkEs.thanksRight' },
      { word: 'Perdón', tag: 'trainer.smalltalkEs.tagSorry', text: 'trainer.smalltalkEs.thanksWrong' },
    ],
  },
  'perdon-gracias': {
    axis: 'trainer.smalltalkEs.axisSorry',
    target: 'Perdón',
    options: [
      { word: 'Perdón', tag: 'trainer.smalltalkEs.tagSorry', text: 'trainer.smalltalkEs.sorryRight' },
      { word: 'Gracias', tag: 'trainer.smalltalkEs.tagThank', text: 'trainer.smalltalkEs.sorryWrong' },
    ],
  },
  'noche-manana': {
    axis: 'trainer.smalltalkEs.axisNight',
    target: 'noches',
    options: [
      { word: 'noche', tag: 'trainer.smalltalkEs.tagNight', text: 'trainer.smalltalkEs.nightRight' },
      { word: 'mañana', tag: 'trainer.smalltalkEs.tagMorning', text: 'trainer.smalltalkEs.nightWrong' },
    ],
  },
};

/**
 * Превращает сгенерированные фреймы {axis, before, after} в шаги тренажёра
 * по шаблону оси. Невалидные/неизвестные оси отбрасываются.
 */
export function smalltalkEsGeneratedSteps(frames) {
  return (Array.isArray(frames) ? frames : [])
    .map((f) => {
      const tpl = SMALLTALK_AXES_ES[String(f?.axis || '')];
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

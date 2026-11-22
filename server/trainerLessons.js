/**
 * Реестр уроков-тренажёров для генерации примеров через LLM.
 *
 * Правило накопления словаря: разрешённый набор урока N = newWords всех
 * уроков 1..N (в порядке TRAINER_LESSONS) + extraForms (формы тех же
 * лексем: местоимённые падежи, глаголы 3-го лица) + carrierWords (нейтральные
 * существительные-носители, не изучаются) + functionWords (клей-фреймы).
 * Новые слова вне этих списков в сгенерированных предложениях запрещены —
 * нарушение ловит валидатор в trainerGenerator.js.
 */

export const TRAINER_LESSONS = [
  {
    id: 'pronouns-en',
    targetLang: 'en',
    level: 'beginner',
    newWords: [
      'i', 'you', 'he', 'she', 'it', 'we', 'they',
      'eat', 'drink', 'run', 'read', 'play', 'walk', 'sleep',
    ],
    // Местоимённая парадигма + -s формы глаголов урока.
    extraForms: [
      'me', 'my', 'mine',
      'him', 'his',
      'her', 'hers',
      'us', 'our', 'ours',
      'them', 'their', 'theirs',
      'your', 'yours',
      'its',
      'eats', 'drinks', 'runs', 'reads', 'plays', 'walks', 'sleeps',
    ],
    // Нейтральные существительные-носители для рамок (This is ___ book).
    carrierWords: ['book', 'ball', 'food', 'dog', 'cat', 'water', 'tea'],
    // Служебные слова каркаса фразы.
    functionWords: [
      'look', 'at', 'now', 'this', 'is', 'a', 'the', 'see', 'with',
      'and', 'on', 'in', 'to', 'no', 'not', 'do', 'does',
    ],
    // Формы той же лексемы для wordExamples: «He runs.» — пример к «run».
    wordForms: {
      i: ['me', 'my', 'mine'],
      you: ['your', 'yours'],
      he: ['him', 'his'],
      she: ['her', 'hers'],
      it: ['its'],
      we: ['us', 'our', 'ours'],
      they: ['them', 'their', 'theirs'],
      eat: ['eats'], drink: ['drinks'], run: ['runs'], read: ['reads'],
      play: ['plays'], walk: ['walks'], sleep: ['sleeps'],
    },
    // Контрастные оси: пара форм в пропуске; правильную выбирает предложение.
    axes: [
      { id: 'i-me', target: 'me', wrong: 'i' },
      { id: 'i-my', target: 'my', wrong: 'me' },
      { id: 'he-him', target: 'he', wrong: 'him' },
      { id: 'she-her', target: 'her', wrong: 'she' },
      { id: 'we-us', target: 'us', wrong: 'we' },
      { id: 'they-them', target: 'they', wrong: 'them' },
      { id: 'you-your', target: 'your', wrong: 'you' },
      { id: 'it-its', target: 'its', wrong: 'it' },
    ],
    framesPerAxis: 2,
  },
  {
    id: 'smalltalk-en',
    targetLang: 'en',
    level: 'beginner',
    newWords: [
      'hello', 'bye', 'please', 'thanks', 'sorry',
      'yes', 'no', 'good', 'morning', 'evening', 'night',
      'name', 'nice', 'meet', 'fine',
    ],
    // Списки урока 1 не накапливаются (только newWords) — нужные формы,
    // носители и клей объявляем заново, плюс формы новых слов и
    // разговорные глаголы-связки (am/are/how/what — база смолтолка).
    extraForms: [
      'me', 'my', 'mine',
      'him', 'his',
      'her', 'hers',
      'us', 'our', 'ours',
      'them', 'their', 'theirs',
      'your', 'yours',
      'its',
      'eats', 'drinks', 'runs', 'reads', 'plays', 'walks', 'sleeps',
      'meets', 'says',
    ],
    carrierWords: ['book', 'ball', 'food', 'dog', 'cat', 'water', 'tea', 'friend'],
    functionWords: [
      'look', 'at', 'now', 'this', 'is', 'am', 'are', 'a', 'the',
      'see', 'with', 'and', 'on', 'in', 'to', 'not', 'do', 'does',
      'how', 'what', 'can', 'have', 'here', 'time', 'later', 'say', 'late', 'for',
    ],
    wordForms: {
      i: ['me', 'my', 'mine'],
      you: ['your', 'yours'],
      he: ['him', 'his'],
      she: ['her', 'hers'],
      it: ['its'],
      we: ['us', 'our', 'ours'],
      they: ['them', 'their', 'theirs'],
      eat: ['eats'], drink: ['drinks'], run: ['runs'], read: ['reads'],
      play: ['plays'], walk: ['walks'], sleep: ['sleeps'],
      meet: ['meets'],
    },
    // Социальные контрасты: встреча/прощание, согласие/отказ,
    // просьба/благодарность/извинение, часть суток.
    axes: [
      { id: 'hello-bye', target: 'hello', wrong: 'bye' },
      { id: 'bye-hello', target: 'bye', wrong: 'hello' },
      { id: 'yes-no', target: 'yes', wrong: 'no' },
      { id: 'no-yes', target: 'no', wrong: 'yes' },
      { id: 'please-thanks', target: 'please', wrong: 'thanks' },
      { id: 'thanks-sorry', target: 'thanks', wrong: 'sorry' },
      { id: 'sorry-thanks', target: 'sorry', wrong: 'thanks' },
      { id: 'night-morning', target: 'night', wrong: 'morning' },
    ],
    framesPerAxis: 2,
  },
  {
    id: 'pronouns-es',
    targetLang: 'es',
    level: 'beginner',
    newWords: [
      'yo', 'tú', 'él', 'ella', 'nosotros', 'ellos', 'ellas',
      'comer', 'beber', 'correr', 'leer', 'jugar', 'caminar', 'dormir',
    ],
    // Спряжения глаголов урока (настоящее время).
    extraForms: [
      'como', 'comes', 'come', 'comemos', 'comen',
      'bebo', 'bebes', 'bebe', 'bebemos', 'beben',
      'corro', 'corres', 'corre', 'corremos', 'corren',
      'leo', 'lees', 'lee', 'leemos', 'leen',
      'juego', 'juegas', 'juega', 'jugamos', 'juegan',
      'camino', 'caminas', 'camina', 'caminamos', 'caminan',
      'duermo', 'duermes', 'duerme', 'dormimos', 'duermen',
    ],
    carrierWords: ['té', 'agua', 'libro', 'niño', 'niña', 'amigo', 'amiga', 'parque', 'casa'],
    functionWords: [
      'mira', 'es', 'son', 'un', 'una', 'el', 'la', 'con', 'y', 'en',
      'a', 'no', 'mi', 'tu', 'su',
    ],
    wordForms: {
      comer: ['como', 'comes', 'come', 'comemos', 'comen'],
      beber: ['bebo', 'bebes', 'bebe', 'bebemos', 'beben'],
      correr: ['corro', 'corres', 'corre', 'corremos', 'corren'],
      leer: ['leo', 'lees', 'lee', 'leemos', 'leen'],
      jugar: ['juego', 'juegas', 'juega', 'jugamos', 'juegan'],
      caminar: ['camino', 'caminas', 'camina', 'caminamos', 'caminan'],
      dormir: ['duermo', 'duermes', 'duerme', 'dormimos', 'duermen'],
    },
    // Контрасты лиц/рода: окончание глагола или род существительного
    // подсказывает местоимение в пропуске.
    axes: [
      { id: 'yo-tu', target: 'yo', wrong: 'tú' },
      { id: 'tu-yo', target: 'tú', wrong: 'yo' },
      { id: 'el-ella', target: 'él', wrong: 'ella' },
      { id: 'ella-el', target: 'ella', wrong: 'él' },
      { id: 'nosotros-ellos', target: 'nosotros', wrong: 'ellos' },
      { id: 'ellos-nosotros', target: 'ellos', wrong: 'nosotros' },
      { id: 'ellas-ellos', target: 'ellas', wrong: 'ellos' },
      { id: 'yo-el', target: 'yo', wrong: 'él' },
    ],
    framesPerAxis: 2,
  },
  {
    id: 'smalltalk-es',
    targetLang: 'es',
    level: 'beginner',
    newWords: [
      'hola', 'adiós', 'por favor', 'gracias', 'perdón',
      'sí', 'no', 'bueno', 'mañana', 'tarde', 'noche',
      'nombre', 'encantado', 'conocer', 'bien',
    ],
    extraForms: [
      'como', 'comes', 'come', 'comemos', 'comen',
      'bebo', 'bebes', 'bebe', 'bebemos', 'beben',
      'corro', 'corres', 'corre', 'corremos', 'corren',
      'leo', 'lees', 'lee', 'leemos', 'leen',
      'juego', 'juegas', 'juega', 'jugamos', 'juegan',
      'camino', 'caminas', 'camina', 'caminamos', 'caminan',
      'duermo', 'duermes', 'duerme', 'dormimos', 'duermen',
      'conozco', 'conoces', 'conoce', 'conocemos', 'conocen',
      'buenos', 'buenas', 'noches', 'tardes', 'encantada', 'días',
    ],
    carrierWords: ['té', 'agua', 'libro', 'niño', 'niña', 'amigo', 'amiga', 'día', 'parque', 'casa'],
    functionWords: [
      'mira', 'es', 'son', 'un', 'una', 'el', 'la', 'con', 'y', 'en',
      'a', 'no', 'mi', 'tu', 'su', 'me', 'te', 'se', 'de', 'muy',
      'qué', 'cómo', 'estoy', 'estás', 'soy', 'eres', 'llamo', 'llamas',
      'por', 'favor', 'mucho', 'muchas', 'aquí', 'hay',
      'nos', 'vemos', 'dile', 'quieres', 'hasta', 'luego',
    ],
    wordForms: {
      'por favor': ['por', 'favor'],
      bueno: ['buenos', 'buenas'],
      noche: ['noches'],
      tarde: ['tardes'],
      encantado: ['encantada'],
      conocer: ['conozco', 'conoces', 'conoce', 'conocemos', 'conocen'],
      comer: ['como', 'comes', 'come', 'comemos', 'comen'],
      beber: ['bebo', 'bebes', 'bebe', 'bebemos', 'beben'],
      correr: ['corro', 'corres', 'corre', 'corremos', 'corren'],
      leer: ['leo', 'lees', 'lee', 'leemos', 'leen'],
      jugar: ['juego', 'juegas', 'juega', 'jugamos', 'juegan'],
      caminar: ['camino', 'caminas', 'camina', 'caminamos', 'caminan'],
      dormir: ['duermo', 'duermes', 'duerme', 'dormimos', 'duermen'],
    },
    axes: [
      { id: 'hola-adios', target: 'hola', wrong: 'adiós' },
      { id: 'adios-hola', target: 'adiós', wrong: 'hola' },
      { id: 'si-no', target: 'sí', wrong: 'no' },
      { id: 'no-si', target: 'no', wrong: 'sí' },
      { id: 'porfavor-gracias', target: 'por favor', wrong: 'gracias' },
      { id: 'gracias-perdon', target: 'gracias', wrong: 'perdón' },
      { id: 'perdon-gracias', target: 'perdón', wrong: 'gracias' },
      { id: 'noche-manana', target: 'noches', wrong: 'mañana' },
    ],
    framesPerAxis: 2,
  },
  {
    id: 'questions-en',
    targetLang: 'en',
    level: 'beginner',
    newWords: [
      'what', 'who', 'where', 'when', 'why', 'how',
      'this', 'that', 'here', 'there',
    ],
    // Списки не накапливаются — объявляем заново + формы новых слов.
    extraForms: [
      'me', 'my', 'mine',
      'him', 'his',
      'her', 'hers',
      'us', 'our', 'ours',
      'them', 'their', 'theirs',
      'your', 'yours',
      'its',
      'eats', 'drinks', 'runs', 'reads', 'plays', 'walks', 'sleeps',
      'meets', 'says',
    ],
    carrierWords: ['book', 'ball', 'food', 'dog', 'cat', 'water', 'tea', 'friend', 'home'],
    functionWords: [
      'look', 'at', 'now', 'is', 'am', 'are', 'a', 'the',
      'see', 'with', 'and', 'on', 'in', 'to', 'not', 'do', 'does',
      'can', 'have', 'time', 'later', 'say', 'late', 'for', 'because',
    ],
    // Вопросительные/указательные слова не спрягаются — свои формы не нужны.
    wordForms: {
      i: ['me', 'my', 'mine'],
      you: ['your', 'yours'],
      he: ['him', 'his'],
      she: ['her', 'hers'],
      it: ['its'],
      we: ['us', 'our', 'ours'],
      they: ['them', 'their', 'theirs'],
      eat: ['eats'], drink: ['drinks'], run: ['runs'], read: ['reads'],
      play: ['plays'], walk: ['walks'], sleep: ['sleeps'],
      meet: ['meets'],
    },
    // Контрасты типа вопроса: вещь/человек, место/время, способ/причина,
    // близко/далеко — ответ после пропуска подсказывает слово.
    axes: [
      { id: 'what-who', target: 'what', wrong: 'who' },
      { id: 'who-what', target: 'who', wrong: 'what' },
      { id: 'where-when', target: 'where', wrong: 'when' },
      { id: 'when-where', target: 'when', wrong: 'where' },
      { id: 'how-why', target: 'how', wrong: 'why' },
      { id: 'why-how', target: 'why', wrong: 'how' },
      { id: 'this-that', target: 'this', wrong: 'that' },
      { id: 'here-there', target: 'here', wrong: 'there' },
    ],
    framesPerAxis: 2,
  },
];

export function trainerLesson(lessonId) {
  return TRAINER_LESSONS.find((l) => l.id === lessonId) || null;
}

/** Накопленный словарь: newWords урока + предыдущих уроков того же языка. */
export function cumulativeVocab(lessonId) {
  const idx = TRAINER_LESSONS.findIndex((l) => l.id === lessonId);
  if (idx < 0) return new Set();
  const lang = TRAINER_LESSONS[idx].targetLang;
  const vocab = new Set();
  for (let i = 0; i <= idx; i += 1) {
    if (TRAINER_LESSONS[i].targetLang !== lang) continue;
    for (const w of TRAINER_LESSONS[i].newWords) vocab.add(w.toLowerCase());
  }
  return vocab;
}

/** Полный разрешённый набор токенов для генерации урока (lowercase). */
export function allowedTrainerWords(lesson) {
  const allowed = cumulativeVocab(lesson.id);
  for (const list of ['extraForms', 'carrierWords', 'functionWords']) {
    for (const w of lesson[list] || []) allowed.add(w.toLowerCase());
  }
  return allowed;
}

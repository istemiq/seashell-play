# Seashell Beginner — учебный план

Цель курса: «коряво, но говорить» → CEFR A1 (~500 слов к концу).
Формат: кумулятивные уроки по 10–15 новых слов; оси строятся на контрастах.
Каждый урок реиспользует весь накопленный словарь своего `targetLang`.

## Готово (уроки 1–3, ~39 слов)

1. `pronouns-en` — i, you, he, she, it, we, they + eat, drink, run, read, play, walk, sleep
2. `smalltalk-en` — hello, bye, please, thanks, sorry, yes, no, good, morning, evening, night, name, nice, meet, fine
3. `questions-en` — what, who, where, when, why, how, this, that, here, there

## Словарные уроки (всё в Present Simple)

4. **Everyday verbs** — want, like, have, go, come, see, know, need, understand
   — самый большой пробел: «I want water», «I don't understand», «Do you have…»
5. **Numbers** — one…twenty + today, tomorrow (цены, время)
6. **Adjectives** — big/small, hot/cold, new/old, bad, easy/hard — пары прямо просятся в оси
7. **Family & people** — man, woman, boy, girl, mother, father, brother, sister, child
8. **Food & order** — bread, milk, coffee, egg, meat, cheese + «Can I have…»
9. **Places & directions** — street, shop, school, home, left, right
10. **Survival** — understand, repeat, slowly, help, excuse me, tired, hungry

После 10 уроков: ~120–150 слов — базовый бытовой минимум.

## Грамматические уроки (на уже выученных глаголах — почти без нового словаря)

11. **Time markers** — now, today, tomorrow, yesterday, later (слова-маркеры)
12. **Future** — will / going to
13. **Past simple** — правильные -ed (walk→walked, play→played)
14. **Past simple** — неправильные (ate, went, drank, saw) — связать с IrregularVerbsPage
15. **can / can't** — способность и просьбы
16. **do / does / don't** — вопросы и отрицания
17. **Plurals + a/an/the**
18. **in / on / at**

## Дальше (A1+)

- days of week, months, clothes, body, weather, money, transport, work/study
- цель ~500 слов = полный A1

## Принципы

- новые уроки добавляются в конец `TRAINER_LESSONS` в `server/trainerLessons.js`
- оси на контрастах (big↔small, this↔that, walked↔walk)
- арт — та же девочка, тот же sketchbook-стиль; `GENERATE-PROMPTS.txt` на каждый урок
- ES-версии зеркалим после стабилизации EN (`pronouns-es`, `smalltalk-es` уже есть)

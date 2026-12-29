# Content contract

All lessons are plain JSON. The server loads every `.json` file it finds in
`content/<lang>/<kind>/` (`lang` = `es` or `it`) and joins them together, so
**adding a lesson means adding an object to a file, or dropping in a new file**.
Restart the server, then run `npm run validate`.

Every file is a JSON **array**. Every item has a unique `id` (unique within its language)
prefixed by language, e.g. `es-g-a1-articles`. Levels are `"A1" "A2" "B1" "B2" "C1"`.

`area` is one of:
`nouns pronouns present past future irregular adjectives adverbs prepositions questions negatives connectors conditional subjunctive vocabulary`

`say` is an English-friendly pronunciation guide: syllables joined by hyphens, the
stressed syllable in CAPITALS, words separated by spaces. Spanish `gracias` → `GRAH-syahs`,
Italian `grazie` → `GRAHT-syeh`. Spanish uses a neutral pronunciation with c/z said as "s" .

## Exercise (used inside grammar topics and in `practice/`)

| type | fields |
|---|---|
| `choice` | `prompt`, `options` (3-4 unique strings), `answer` (exactly one of the options) |
| `fill` | `prompt` with exactly one `___`, `en` (translation of the full sentence), `answers` (array, every correct form), optional `hint` (e.g. the infinitive) |
| `translate_to` | `prompt` (English), `answers` (target language, 1-6 natural variants, best first) |
| `translate_from` | `prompt` (target language), `answers` (English, 1-6 variants, best first) |
| `build` | `en`, `answer` (target sentence), optional `alts` (other valid orders), optional `distractors` (0-3 extra words) |

All exercises also need `explain`: 1-2 sentences in plain English saying *why* the answer is right
and what a wrong answer usually confuses.

- Each `fill` must be unambiguous: context or `hint` must rule out any answer not in `answers`.
- Each `choice` must have exactly one defensible answer; the prompt says what is being asked.
- Matching ignores case, punctuation and extra spaces; do not add variants for those. Do list
  variants with/without subject pronouns, contractions, and common synonyms.
- For `build`, `alts` use exactly the same words as `answer`.

## grammar/ — a topic

```json
{
  "id": "es-g-a1-articles", "level": "A1", "order": 1, "area": "nouns",
  "title": "Nouns, gender and articles",
  "summary": "One sentence: what you'll be able to say after this.",
  "sections": [
    { "heading": "Every noun has a gender", "body": "Simple English. 2-4 short sentences. **bold** and *italic* allowed.",
      "table": { "head": ["", "Singular", "Plural"], "rows": [["masculine", "el libro", "los libros"]] } }
  ],
  "examples": [ { "text": "El libro es nuevo.", "en": "The book is new." } ],
  "mistakes": [ { "wrong": "La problema", "right": "El problema", "why": "..." } ],
  "exercises": [ ],
  "quiz": [ ]
}
```
2-4 sections (`table` optional, but always include one for conjugations), 5-6 examples, 3 mistakes,
6 exercises (mixed types), 5 quiz questions (mixed types, different from the exercises).
`order` is a number that sorts topics inside a level.

## phrases/

```json
{ "id": "es-p-greet-01", "cat": "greetings", "level": "A1", "text": "¿Qué tal?", "en": "How's it going?",
  "say": "keh TAHL", "register": "informal", "ex": { "text": "Hola, Ana, ¿qué tal?", "en": "Hi Ana, how's it going?" },
  "note": "optional usage tip", "reply": { "text": "Muy bien, ¿y tú?", "en": "Very well, and you?" } }
```
`cat`: `greetings casual restaurant travel shopping work social questions connectors slang swearing`.
`register`: `formal informal conversational` (conversational = fine with anyone).
`reply` is required for `questions`, optional elsewhere. For `connectors` add
`"use"`: `reason | cause | consequence | contrast | purpose | sequence`.
For `swearing` add `"strength"`: `mild | strong | very strong`, a `note` on where and with whom it is used, and `"softer"` (what to say
instead) for anything not mild. No slurs against groups of people.
For `slang` add `"region"` (e.g. `Spain`, `Mexico`, `all of Italy`, `Rome`) and a `note` on who says it and when.

## vocab/

```json
{ "id": "es-v-food-01", "topic": "food", "level": "A1", "text": "el pan", "en": "bread", "say": "ehl PAHN",
  "ex": { "text": "Compro pan cada mañana.", "en": "I buy bread every morning." } }
```
`topic`: `food travel home family work hobbies feelings time body city verbs relationships slang numbers maths symbols measures days colours alphabet`. Nouns include the article.
Items in `numbers maths symbols measures alphabet` also need `"sym"`: what is written (`7`, `+`, `%`, `km`, `ñ`). They appear on the Basics page.

## practice/
Exercises as above plus `id`, `level`, `area`, and `skill`: `translate_to translate_from fill conjugation build`.
`skill: "conjugation"` items are `type: "choice"`; every other skill has the matching type.

## scenarios/

```json
{ "id": "es-s-01", "level": "A1", "topic": "food", "title": "Order a coffee",
  "setup": "English: where you are and what you need to do.",
  "line": "Hola, ¿qué le pongo?", "line_en": "Hi, what can I get you?",
  "goals": ["Greet the waiter", "Order a coffee with milk"],
  "model": "Hola, un café con leche, por favor.", "model_en": "Hi, a coffee with milk, please.",
  "useful": [ { "text": "por favor", "en": "please" } ] }
```

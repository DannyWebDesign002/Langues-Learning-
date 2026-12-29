# Lingua Tutor

A personal Spanish and Italian tutor that runs on your own computer: lessons, phrases, flashcards, practice and live AI conversation.

## Start it

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install.

Double-click `start.command`, or run:

```bash
npm start
```

Then open http://localhost:4321. Press Ctrl+C in the terminal to stop. It is reachable only from this computer.

## Set up the AI key

Lessons, phrases, flashcards and practice work without a key. Conversation, word lookup, fresh questions and AI-checked answers need one.

1. Create a key at https://openrouter.ai/keys
2. Add credit at https://openrouter.ai/credits
3. Copy `.env.example` and name the copy `.env`
4. Paste the key after `OPENROUTER_API_KEY=` and save
5. Restart the app, then use **Settings > Test the connection**

If `.env` has no key, the app uses `OPENROUTER_API_KEY` from your shell (for example `~/.zshrc`). A key in `.env` always wins. Never share `.env`.

| Setting in `.env` | What it does |
|---|---|
| `AI_MODEL` | Default `anthropic/claude-sonnet-5.6`. For much cheaper chat with less careful corrections: `anthropic/claude-haiku-5.5` |
| `AI_BASE_URL`, `AI_API_KEY` | Use another OpenAI-compatible service. The model must support JSON-schema output |
| `PORT` | Default 4321 |

What you write in chat, scenarios and AI-checked answers is sent to the AI service. The microphone uses your browser's speech service and works best in Chrome.

## Your progress

Everything is saved in the `data` folder: `progress.json` for progress and one file per conversation in `chats`. Copy the folder to back it up. Delete it to start again.

## Add lessons

Lessons are JSON files in `content/es` (Spanish) and `content/it` (Italian), in the folders `grammar`, `phrases`, `vocab`, `practice` and `scenarios`. Add an item to a file, or add a new file to a folder. The format is described in `content/CONTRACT.md`.

Check your changes, then restart:

```bash
npm run validate
```

## Add a page

Create a view in `public/js/views/`, then add one line each to `ROUTES` and `NAV` in `public/js/app.js`. AI prompts are in `lib/prompts.mjs`. Colours, depth and motion are in `public/css/app.css`. Icons are in `public/js/icons.js`: they are the Linear style of [Iconsax](https://iconsax.io), taken from the MIT-licensed `iconsax-react` package, so keep to that style when you add one.

## Put it on GitHub Pages

`npm run build` packs everything into one file, `github/index.html`, that needs no server. Upload that file to a repository, then turn on Settings > Pages > Deploy from a branch. Do not upload `.env` or `data/`.

In that version progress, chats and your AI key stay in the browser you use. Run the build again after changing anything.

## Tests

```bash
npm test
```

## What changes daily, and saving

- `public/js/daily.js` picks the questions, test, conversation, phrase, slang and chat ideas of the day. They change at midnight.
- The Basics page reads `content/<lang>/vocab/basics.json`; `public/js/numbers.js` writes any number in words.
- Progress saves itself after every answer. The Save progress page adds save points (kept in the browser) and a file you can load on another device.

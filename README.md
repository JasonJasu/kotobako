# Kotoba

Vocabulary flashcards that run on your own computer. Paste words or a whole article, and Kotoba makes the cards from offline dictionaries: readings, meanings and example sentences. It is built for Japanese first, and works with Chinese, Korean, Indonesian, German, French, Spanish, Russian and English too.

## Start

You need [Node.js](https://nodejs.org) 22.17 or newer.

On Windows, double-click **Start Kotoba.cmd**. Anywhere else:

```sh
npm install
npm start
```

Then open http://localhost:3456. The first start takes a little longer because the app is being built.

Next, open **Dictionary → Dictionaries** and install the dictionary for your language. After that, looking up words needs no internet. Kotoba reminds you when a dictionary is over three months old, or can update them by itself if you turn that on there.

## What it does

- **Go back over what you looked up.** The Dictionary page keeps a search history by day and shows which words aren't cards yet, and suggests the ones you keep looking up. Each card also keeps a history of your answers.
- **Keeps a record for later.** Study time, study modes, words played and more, as daily totals on your computer. Turn it off or delete it under **Settings → Activity**.
- **Know how long it takes.** Study shows about how many minutes your due cards need, based on your own pace.
- **Set a daily goal** under **Settings → Studying**. Study shows how far along you are today.
- **Look back at any day.** A study calendar under **Progress** shows the words you studied, missed and looked up, and a recap compares your last 7 days with the 7 before.
- **Add words** from a list, an article, the dictionary, an Anki text file, or a ready-made JLPT N5–N1 deck (**Decks → New deck**).
- **Search** in the language itself, in English, or in romaji (`tabeta` finds 食べる).
- **Write notes** on your cards: a memory aid, where you saw the word, or how it differs from another.
- **Study** in five ways: word → meaning, meaning → word, fill in the blank, typing and listening. All five share one schedule. Use the whole board or one card at a time.
- **Space reviews** with SM-2. Missed cards come back in the same session, and new cards are limited per day.
- **Read** example sentences with furigana, and see where the pitch falls (install **Pitch accent** under Dictionary → Dictionaries). Furigana is automatic, so it is occasionally wrong.
- **Learn grammar**: 90 points from N5 to N3 with examples, which can be studied as cards.
- **Look up** verbs and adjectives with all their conjugations.
- **Look up names** of people and places: 山田 is やまだ, a surname. Word lists can contain names too. This needs the **Names of people and places** add-on under Dictionary → Dictionaries.
- **Compare** words with similar ones and opposites. Similar words need the **Similar words** add-on under Dictionary → Dictionaries.
- **Explore** each kanji's readings, common words and stroke order, find a kanji by its parts, and practise with kana tables. Stroke order and parts need the **Stroke order + kanji parts** add-on under Dictionary → Dictionaries.
- **Choose** light or dark, or match your device, under Settings.
- **Track** your streak, accuracy and hardest words under Progress.

| Key | Action |
| --- | --- |
| Arrow keys | Choose a card |
| Space | Flip |
| 1 2 3 4 | Again, Hard, Good, Easy |
| U | Undo the last answer |
| P | Play the word |

## Use it on your phone

1. Start Kotoba with `Start Kotoba.cmd` or `npm start` (not `npm run dev`).
2. Open **Settings → Phone** on the computer and choose a password.
3. On the phone, connected to the same Wi-Fi, open the address shown there.

If the page doesn't load, allow Node.js on private networks in your firewall. Traffic isn't encrypted, so only do this on a network you trust, and don't open the port to the internet. The computer Kotoba runs on never asks for the password.

## Your data

| File | Contents |
| --- | --- |
| `kotoba.db` | Decks, cards, review history and settings |
| `dictionaries.db` | Installed dictionaries, which can be downloaded again |
| `backups/` | Copies made automatically every day (the last 20), and before an upgrade or a restore (the last 20) |

**Settings → Backup** saves everything in one file and restores it. **Decks → Save deck as file** saves one deck with its progress, to share or to open in another Kotoba with **Open deck file**.

Under **Settings → Backup → Second backup folder** you can also have Kotoba keep the last 20 daily copies in a cloud folder or on another drive. Those leave out the password, and **Restore a backup** opens them. Deleted cards and decks stay in **Settings** until you remove them there.

For natural Japanese with the right pitch accent, Kotoba can use [COEIROINK](https://coeiroink.com) on the same computer: open it, or put the path of its folder in `voice-engine.txt` and Kotoba starts its engine itself. Each voice has its own terms of use and credit (COEIROINK:つくよみちゃん, for example). Otherwise, pronunciation uses your device's own voices. If it has none for the language, the word is sent to Google Translate to fetch the audio. Nothing else you study leaves your computer. The typefaces load from Google Fonts when you are online.

## Docker

```sh
docker build -t kotoba .
docker run -p 3000:3000 -v kotoba-data:/data -e KOTOBA_PASSWORD=choose-one kotoba
```

The password is required here, because Kotoba can't tell your computer from others inside a container.

| Variable | Meaning | Default |
| --- | --- | --- |
| `PORT`, `HOST` | Where to listen | `3456` (`3000` in Docker), `0.0.0.0` |
| `DB_PATH`, `DICT_DB_PATH` | Database files | next to the app (`/data` in Docker) |
| `KOTOBA_PASSWORD` | Password, unless one is set in Settings | none |

## Development

```sh
npm run dev     # development server on http://localhost:5173
npm test        # tests, on temporary databases
npm run check   # types
```

Dictionaries are defined in `src/lib/server/dictionaries.ts`. To support another one, add it to `PACKS`, plus a parser if its format is new.

## Dictionary sources

- Japanese: [JMdict and KANJIDIC](https://www.edrdg.org/) © EDRDG, CC BY-SA 4.0, through [jmdict-simplified](https://github.com/scriptin/jmdict-simplified). Example sentences: [Tatoeba](https://tatoeba.org), CC BY 2.0.
- Names: [JMnedict](https://www.edrdg.org/enamdict/enamdict_doc.html) © EDRDG, CC BY-SA 4.0, through jmdict-simplified.
- JLPT levels: Jonathan Waller's lists from [tanos.co.uk](https://www.tanos.co.uk/jlpt/), CC BY, linked to JMdict by [yomitan-jlpt-vocab](https://github.com/stephenmk/yomitan-jlpt-vocab), CC BY-SA 4.0. There are no official lists, so the levels are estimates.
- Stroke order: [KanjiVG](https://kanjivg.tagaini.net) © Ulrich Apel, CC BY-SA 3.0. Kanji parts: KRADFILE © [EDRDG](https://www.edrdg.org), CC BY-SA 4.0.
- Similar words: [Japanese WordNet](https://bond-lab.github.io/wnja/) © 2009-2011 NICT, 2012-2026 Francis Bond and Takayuki Kuribayashi, under its [own licence](https://github.com/bond-lab/wnja/blob/main/docs/license.txt).
- Pitch accent: [Kanjium](https://github.com/mifunetoshiro/kanjium) by Uros O., CC BY-SA 4.0.
- Chinese: [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cedict), CC BY-SA 4.0.
- Other languages: [Wiktionary](https://www.wiktionary.org) through [kaikki.org](https://kaikki.org), CC BY-SA.

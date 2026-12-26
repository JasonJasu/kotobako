# Kotobako 言箱

A language-wide dictionary and flashcard app for learning vocabulary, running on your own rig. Look up a word, save it to a deck, and Kotobako brings it back; its like anki!

**[Try it online](https://kotobako.nightpotatou.uk)**: look up words and study a sample deck, with nothing to install and no account. To keep decks of your own, make an account there, or [run it yourself](#start). With an account, your email address and decks are stored on that server; its About page says what is kept.

This was a fork of a kotoba project from a friend [Andrew Y](https://github.com/YushchenkoAndrew), his version was that a flashcard app wired to a local LLM, and let it look up for everything for you.
I advocate for the use-llm-only-when-you-need-it association, so I stripped them and replaced it with actual dictionaries open for personal use. Though, it will take some space, its entirely
worth it. I am not bringing a whole entire walking translator to a reading session, kek.

Everyday, there is always moments when I need to double check words in some languages, that turned into a jumbles of open tabs. I was hoping to compile all those tabs into one; what
I'm trying to achieve with Kotobako. It was made for Japanese, English, and Bahasa Indonesia at first, but then eh, lets make it works with German, Chinese, Korean, French, Spanish, Russian
and Ukrainian. Might as well LOL.

- **Private:** when you run it yourself, there is no account, and your cards stay on your computer.
- **Offline:** once a dictionary is installed, looking up words and studying need no internet.
- **No AI:** meanings come from free dictionaries such as JMdict and Wiktionary, plus a few short ones written by hand for everyday words.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/study-dark.png">
  <img src="docs/screenshots/study.png" alt="The Study page: a board of Japanese cards, with 食べる turned over to show its meaning and four answer buttons">
</picture>

## Contents

[Start](#start) · [Your first deck](#your-first-deck) · [What it does](#what-it-does) · [Languages](#languages) · [Shortcuts](#shortcuts) · [Phone](#use-it-on-your-phone) · [Your data](#your-data) · [Audio](#audio-and-internet-use) · [Docker](#docker) · [Host it for several people](#host-it-for-several-people) · [Development](#development) · [Licence](#licence) · [Credits](#credits)

## Start

You need [Node.js](https://nodejs.org), a free program: the version marked LTS, or any from 22.17 except 23. If you got Kotobako as a zip file, unzip all of it first.

**On Windows**, double-click **Start Kotobako.cmd**.

**Anywhere else:**

```sh
npm install
npm start
```

Then open <http://localhost:3456>. The first start needs internet and takes a few minutes, because it fetches the parts Kotobako is built from. There is nothing else to set up: Kotobako makes its own database. Close the window it runs in to stop it.

## Your first deck

1. Open **Dictionary → Dictionaries** and install the dictionary for your language.
2. Look up a word there and press **Save**. It goes to **My Words**, a deck in the language of your first dictionary.
3. Open **Study** to review your cards.

For another language, or a ready-made deck such as JLPT N5, HSK 1 or A1, open **Decks → New deck**. Under **Save words to** on the Dictionary page, you choose the deck.

The deck you choose decides which dictionary is searched.

## What it does

### Look up words

- Search in the language itself, in English, or by how it sounds in Latin letters: romaji (`tabeta` finds 食べる), pinyin (`pengyou` finds 朋友), Korean (`hakgyo` finds 학교), Russian (`privet` finds привет) and Ukrainian (`dyakuyu` finds дякую). Typos and unknown words get suggestions.
- Forms lead to their word: 買えなかった → 買う, しない → する, went → go.
- Names of countries, cities and feasts open without their capitals too: `germany`, `états-unis`, `санкт-петербург`.
- See meanings, readings and usage labels such as "colloquial", with example sentences where the dictionary has them.
- Go back over your search history by day, with suggestions for words you keep looking up but haven't saved.

![The Dictionary page for 覚える: pitch accent, meanings in English and Japanese, and conjugations](docs/screenshots/dictionary.png)

### Collect words

- Save words one at a time, paste a list, or paste a whole article and pick the words you want.
- Open an Anki text file, or start from a ready-made deck for one level: JLPT, HSK or A1–C2. Without a list of levels, you get the words used most.
- Study grammar as cards, in every language.
- Write notes on your cards: a memory aid, where you saw the word, or how it differs from another.

### Study

- Five ways: word → meaning, meaning → word, fill in the blank, typing and listening. All five share one schedule. Answers in other alphabets can be typed in Latin letters: `kinou`, `pengyou`, `chingu`, `privet`.
- Reviews are spaced with SM-2. Missed cards come back in the same session, and new cards are limited per day.
- Use the whole board or one card at a time, and see about how many minutes your due cards need.

### Follow your progress

- Set a daily goal under **Settings → Studying**.
- See your streak, accuracy and hardest words under **Progress**, with a calendar of every day and a recap of the last 7 days.
- See how many words of each level you have learned.
- Kotobako keeps daily totals of your study time and activity on your computer. Turn that off or delete it under **Settings → Activity**.

### Learn to read and write

The fourth page in the menu follows the language of your deck. You can hear every letter, and hide the sounds to test yourself.

- Japanese: kanji with readings and common words, and kana tables.
- Chinese: simplified and traditional characters with an animation of how to write them, and a pinyin table with every syllable in its four tones.
- Korean: Hangul, how its letters form blocks, and the 가나다 table. Russian and Ukrainian: Cyrillic.
- English, German, French, Spanish and Indonesian: the alphabet with the names of its letters, and the spellings that sound different from what you'd expect.

### Japanese extras

- Furigana on example sentences. It is automatic, so it is occasionally wrong.
- All conjugations of verbs and adjectives, and opposites.
- 90 grammar points from N5 to N3, which can be studied as cards.
- With add-ons from **Dictionary → Dictionaries**: pitch accent, stroke order, finding a kanji by its parts, similar words, names of people and places, and meanings explained in Japanese.

![The kanji page for 食: meaning, readings, an animation of how to write it, and common words](docs/screenshots/kanji.png)

## Languages

Each dictionary is a separate add-on under **Dictionary → Dictionaries**. You can install, update or remove any of them without losing cards.

| Language   | Download | Notes                                                                                                                                                                                          |
| ---------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Japanese   | 16 MB    | Includes JLPT levels. Add-ons: names (14 MB), pitch accent (3 MB), stroke order and kanji parts (4 MB), similar words (49 MB), explanations in Japanese (67 MB), more example sentences (7 MB) |
| English    | 534 MB   | Meanings in English. Forms lead to their word: went → go. Add-on: more example sentences (7 MB)                                                                                                |
| German     | 99 MB    | Articles and plurals (das Haus, die Häuser), split verbs (steht … auf → aufstehen), long words taken apart, and typing without ä, ö, ü or ß. Add-on: example sentences (10 MB)                 |
| Indonesian | 11 MB    | Prefixes, endings and doubled words: bukunya → buku. Add-on: example sentences (under 1 MB)                                                                                                    |
| Chinese    | 4 MB     | Everyday readings and meanings first. Simplified and traditional. Add-ons: stroke order (26 MB) and example sentences (2 MB)                                                                   |
| Korean     | 22 MB    | Finds words with their endings: 학교에서 → 학교. Words it lacks are taken apart: 공연하다 → 공연 + 하다. Add-on: example sentences (under 1 MB, only a few thousand)                           |
| French     | 59 MB    | Finds words without their accents, and after l' and qu'. Answers may leave accents out too. Articles: la maison, l'eau (f), le cheval, les chevaux. Add-on: example sentences (8 MB)           |
| Spanish    | 103 MB   | Finds words without their accents, and answers may leave them out too. Articles: la casa, el agua (f). Add-on: example sentences (7 MB)                                                        |
| Russian    | 91 MB    | Finds forms of words, with or without stress marks. Add-on: example sentences (14 MB)                                                                                                          |
| Ukrainian  | 37 MB    | The same, and typing without ґ or the apostrophe: сімя → сім'я. Add-on: example sentences (4 MB)                                                                                               |

Levels are small add-ons of their own, up to 3 MB: HSK 1–9 for Chinese, A1–C2 for English, French and Russian, A1–C1 for Spanish and Ukrainian, A1–B1 for German, and three levels for Korean. Indonesian has no free list, so its words are ordered by how often they are used.

Looking up the German plural Häuser finds Haus, with its article:

![The Dictionary page for Häuser, showing das Haus, die Häuser](docs/screenshots/german.png)

Kotobako reminds you when a dictionary is over three months old, or can update them by itself if you turn that on.

## Shortcuts

| Key        | Action                  |
| ---------- | ----------------------- |
| Arrow keys | Choose a card           |
| Space      | Flip                    |
| 1 2 3 4    | Again, Hard, Good, Easy |
| U          | Undo the last answer    |
| P          | Play the word           |

## Use it on your phone

1. Start Kotobako with `Start Kotobako.cmd` or `npm start` (not `npm run dev`).
2. Open **Settings → Phone** on the computer and choose a password.
3. On the phone, connected to the same Wi-Fi, open the address shown there.

<p>
  <img src="docs/screenshots/phone-study.png" width="280" alt="Studying a card on a phone">
  <img src="docs/screenshots/phone-dictionary.png" width="280" alt="Looking up 散歩 on a phone">
</p>

If the page doesn't load, allow Node.js on private networks in your firewall. Traffic isn't encrypted, so only do this on a network you trust, and don't open the port to the internet. The computer Kotobako runs on never asks for the password.

## Your data

| File              | Contents                                                                                            |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| `kotobako.db`     | Decks, cards, review history and settings                                                           |
| `dictionaries.db` | Installed dictionaries, which can be downloaded again                                               |
| `backups/`        | Copies made automatically every day (the last 20), and before an upgrade or a restore (the last 20) |

- **Back up everything:** **Settings → Backup** saves everything in one file and restores it. Keep a copy on another device, because the automatic copies are on the same disk.
- **Second backup folder:** under **Settings → Backup**, Kotobako can also keep the last 20 daily copies on another drive or in a cloud folder. Those leave out the password.
- **Share one deck:** **Decks → Save deck as file** saves a deck with its progress. **Open deck file** opens it in another Kotobako.
- **Anki:** import and export under **Settings → Anki**.
- **Deleted cards and decks** stay in **Settings** until you remove them there.

## Audio and internet use

Pronunciation uses your device's own voices. If it has none for the language, the word is sent to Google Translate to fetch the audio. Nothing else you study leaves your computer. Dictionaries are downloaded from their sources, and the typefaces load from Google Fonts when you are online.

For natural Japanese with the right pitch accent, Kotobako can use [COEIROINK](https://coeiroink.com) on the same computer: open it, or put the path of its folder in `voice-engine.txt` and Kotobako starts its engine itself. Each voice has its own terms of use and credit (COEIROINK:つくよみちゃん, for example). A [VOICEVOX](https://voicevox.hiroshiba.jp) engine works too, with its address in `VOICEVOX_URL`.

## Docker

```sh
docker build -t kotobako .
docker run -p 3000:3000 -v kotobako-data:/data -e KOTOBAKO_PASSWORD=choose-one kotobako
```

The password is required here, because Kotobako can't tell your computer from others inside a container.

The image has no decks, cards or dictionaries in it: those are in the volume `kotobako-data`, which stays on your computer. Everyone who runs the image starts empty and chooses their own password.

| Variable                  | Meaning                                          | Default                              |
| ------------------------- | ------------------------------------------------ | ------------------------------------ |
| `PORT`, `HOST`            | Where to listen                                  | `3456` (`3000` in Docker), `0.0.0.0` |
| `DB_PATH`, `DICT_DB_PATH` | Database files                                   | next to the app (`/data` in Docker)  |
| `KOTOBAKO_PASSWORD`       | Password, unless one is set in Settings          | none                                 |
| `VOICE_ENGINE`            | COEIROINK folder, instead of `voice-engine.txt`  | none                                 |
| `VOICEVOX_URL`            | Address of a VOICEVOX engine                     | none                                 |
| `VOICEVOX_STYLE`          | Number of the one VOICEVOX voice to use          | all of them, to choose in Settings   |
| `ONLINE_VOICE`            | `off` to never fetch audio from Google Translate | on                                   |
| `KOTOBAKO_PREVIEW`        | `1` for a public preview, see below              | off                                  |
| `KOTOBAKO_ACCOUNTS`       | `1` to host it for several people, see below     | off                                  |
| `KOTOBAKO_DONATE_URL`     | An `https://` page for donations                 | none, and no link is shown           |

## A public preview

To let others try Kotobako on a website, run it as a preview. Visitors can look words up, read the grammar and writing pages, and study a sample deck of each language. Their answers stay in their own browser tab. The server refuses everything that would save or change something, limits how much one visitor can ask, and never opens your cards: it keeps its sample decks in a file of its own, `preview.db`. To also let people make accounts, as on <https://kotobako.nightpotatou.uk>, see [Host it for several people](#host-it-for-several-people).

`compose.preview.yaml` sets it up with Docker, also on a small ARM server:

1. Make the folder `preview-data` next to it, and copy `dictionaries.db` from a Kotobako that isn't running into it. That decides which languages the preview has.
2. Start it, and look at <http://your-server:3000>:

   ```sh
   docker compose -f compose.preview.yaml up -d --build
   ```

3. To put it online without opening a port, make a tunnel in the [Cloudflare dashboard](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) that leads your own domain to `http://kotobako:3000`. Put its token in a file called `.env` as `TUNNEL_TOKEN=…`, and start again with `--profile public`.
4. For a natural Japanese voice, add `--profile voice`. It runs [VOICEVOX](https://voicevox.hiroshiba.jp), about a 2 GB download. Without it, or when it is busy, visitors hear their browser's own voice, or Google's. A small server needs a while to load the voice: `docker compose -f compose.preview.yaml logs kotobako` says when it is ready.

   ```sh
   docker compose -f compose.preview.yaml --profile public --profile voice up -d
   ```

Browsers without a voice for a language, such as Firefox on many computers, get the audio from Google Translate through your server. Only words from the dictionaries are fetched, at most 30 new ones a minute, and each is kept in `preview-data/speech`. This is not an official service of Google: it can stop working, or block your server, and its terms may not allow a public site. `ONLINE_VOICE=off` in `.env` turns it off.

The page **About** names the dictionaries and the voice, as their licences ask. Keep the preview free and without ads: some level lists are for non-commercial use only. The German level list may not be passed on, so the preview leaves it out. Each VOICEVOX voice has terms of its own. The one set here is VOICEVOX:ずんだもん ([terms](https://zunko.jp/con_ongen_kiyaku.html)), and `VOICEVOX_STYLE` chooses another. COEIROINK is never used in a preview, because its terms don't allow giving the audio to just anyone.

## Host it for several people

With `KOTOBAKO_ACCOUNTS=1`, people log in with an email address and a password, and each has their own decks. Without it, nothing changes: Kotobako stays the app for one person described above.

- **Separate data:** everyone has a database file of their own, `users/<id>/kotobako.db`. The dictionaries are shared.
- **Account page:** where you're logged in, with a button to log out each device, and the logins and failed tries of the last 90 days. People can also change their password or delete their account there.
- **Looking around:** with `KOTOBAKO_VISITORS=on`, people without an account can use the dictionaries, grammar and writing pages, and study a sample deck of each language. As in the preview, nothing of theirs is saved, and the sample decks are in a file of their own, `preview.db`. Without it, they only see the login page. `compose.accounts.yaml` turns it on.
- **By invitation:** an admin makes links under **People**. Each makes one account. `KOTOBAKO_SIGNUP=open` lets anyone sign up, at most 10 an hour and until there are 50 accounts. Invitations always work. Email addresses aren't checked, so expect made-up ones.
- **Admins** install dictionaries, invite people, turn off accounts, and delete accounts that are turned off. The app doesn't show them anyone's cards, but whoever runs the server can open the files.

`compose.accounts.yaml` sets it up with Docker:

1. Make the folder `accounts-data` next to it, and start it. The folder has to belong to user 1000, which is the first user on most servers. If you made it as root, run `chown 1000:1000 accounts-data`, or put your own user and group in `.env` as `KOTOBAKO_USER=…:…`. Otherwise the log says "Unable to open connection to local database".

   ```sh
   docker compose -f compose.accounts.yaml up -d --build
   ```

2. Find the link for the first admin, and open it on your Kotobako's address, such as <http://localhost:3001/signup#…>:

   ```sh
   docker compose -f compose.accounts.yaml logs accounts
   ```

3. Install the dictionaries, under **Dictionary → Dictionaries**. Visitors get the sample deck of a new language within a minute. Or copy `dictionaries.db` from a Kotobako that isn't running into `accounts-data` before you start.
4. To put it online, make a new tunnel in the Cloudflare dashboard that leads your domain to `http://accounts:3000`. Put its token in `.env` as `ACCOUNTS_TUNNEL_TOKEN=…`, and start again with `--profile public`. Don't use the token of a preview that is still running: visitors would end up at either one. Always use https, because people send their passwords. For a natural Japanese voice, add `--profile voice`, as for the preview. Another proxy has to set `X-Forwarded-Proto`, and `ADDRESS_HEADER` has to name the header with the visitor's address.

If the preview was online before, this can take its place at the same address: stop the preview, and use its token as `ACCOUNTS_TUNNEL_TOKEN`. The address that leads to `http://kotobako:3000` then opens this one.

Kotobako sends no email. When someone forgets their password, an admin makes a link for a new one under **People**. If the only admin forgets theirs, start once with `KOTOBAKO_RESET=their@email`: the link is in the log.

| Variable              | Meaning                                                            | Default |
| --------------------- | ------------------------------------------------------------------ | ------- |
| `KOTOBAKO_VISITORS`   | `on` to let people look around without an account                  | off, but on in `compose.accounts.yaml` |
| `KOTOBAKO_SIGNUP`     | `open` to let anyone sign up                                       | invited |
| `KOTOBAKO_MAX_ACCOUNTS` | With `open`: from how many accounts on only invitations work     | `50`    |
| `KOTOBAKO_USER_MB`    | How large one person's file may get before nothing more can be added. Their copies together may take as much again | `100`   |
| `KOTOBAKO_RESET`      | The email address of someone who needs a new password              | none    |
| `KOTOBAKO_DONATE_URL` | Shows **Donate** in the menu, under About and when logging in      | none    |

Keep it free and without ads, as for the preview: some level lists are for non-commercial use only. The German level list and COEIROINK are left out, and Google Translate is only used with `ONLINE_VOICE=on` (`ACCOUNTS_ONLINE_VOICE=on` in `.env` for Docker). Copies are made on the server every day, but on the same disk, so also copy `accounts-data` somewhere else. You're responsible for people's email addresses and cards, so check which privacy rules apply to you.

## Development

```sh
npm run dev     # development server on http://localhost:5173
npm test        # tests, on temporary databases
npm run check   # types
npm run check:words    # looks up the words of all levels in the installed dictionaries, typed in every way (about 6 minutes)
npm run first-meanings # works out from the example sentences which meaning of a word comes first
npm run zip     # kotobako.zip, to give to someone: the last commit, without your cards or dictionaries
```

Built with [SvelteKit](https://svelte.dev), TypeScript and SQLite.

| Folder               | Contents                                                                      |
| -------------------- | ----------------------------------------------------------------------------- |
| `src/routes`         | Pages, and the API under `api/`                                               |
| `src/lib/components` | Parts of the pages                                                            |
| `src/lib/languages`  | One folder per language: its dictionaries, writing, grammar and look-up rules |
| `src/lib/server`     | Look-ups, installing dictionaries, studying and backups, for every language   |
| `tests`              | Tests                                                                         |

To add a language that has a Wiktionary dictionary on [kaikki.org](https://kaikki.org):

1. Make a folder for it in `src/lib/languages`. `index.ts` says how it is written, and `server.ts` lists its dictionaries. `indonesian` is a small example. Rules that several languages share are in `shared.ts`.
2. Add it to `src/lib/languages/index.ts` and `src/lib/languages/server.ts`.

A language works with just that. When it needs rules of its own, such as finding the base form of a word, add them to its `server.ts`; `src/lib/languages/server.ts` lists what is possible. A dictionary in another format also needs a parser there.

## Licence

Kotobako is under the [MIT licence](LICENSE): you may use, change and share it, as long as you keep that notice with it.

This covers Kotobako itself, not the dictionaries, word lists, stroke drawings and voices it can use. Those keep their own licences, listed below. The level lists for French, Spanish, Russian and Ukrainian are for non-commercial use only, and the German ones may not be passed on, so share Kotobako without your `dictionaries.db`.

One file in Kotobako itself contains dictionary text: [first-meanings.json](src/lib/languages/first-meanings.json) holds about 2,100 short meanings taken from JMdict, CC-CEDICT and Wiktionary. That file is under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), not the MIT licence.

## Credits

Kotobako stands on other people's work. Dictionaries are downloaded from their sources and keep their own licences. And again, this was built from [Andrew Y](https://github.com/YushchenkoAndrew)'s fork.

### Dictionaries

- Japanese: [JMdict and KANJIDIC](https://www.edrdg.org/) © EDRDG, CC BY-SA 4.0, through [jmdict-simplified](https://github.com/scriptin/jmdict-simplified). Example sentences: [Tatoeba](https://tatoeba.org), CC BY 2.0.
- Names: [JMnedict](https://www.edrdg.org/enamdict/enamdict_doc.html) © EDRDG, CC BY-SA 4.0, through jmdict-simplified.
- JLPT levels: Jonathan Waller's lists from [tanos.co.uk](https://www.tanos.co.uk/jlpt/), CC BY, linked to JMdict by [yomitan-jlpt-vocab](https://github.com/stephenmk/yomitan-jlpt-vocab), CC BY-SA 4.0. There are no official lists, so the levels are estimates.
- Levels, downloaded from their makers when you install them:
  - Chinese: HSK lists of November 2025 from [Complete HSK Vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) by Yanis Zafirópulos, MIT.
  - English: [CEFR-J Wordlist 1.5](https://github.com/openlanguageprofiles/olp-en-cefrj) compiled by Yukio Tono, © Tono Laboratory, Tokyo University of Foreign Studies, free to use with citation. C1 and C2: Octanove Vocabulary Profile by Octanove Labs, CC BY-SA 4.0.
  - German: word lists of the Goethe-Zertifikat exams, © Goethe-Institut, offered for download by [DWDS](https://www.dwds.de/lemma/wortschatz-goethe-zertifikat). They may not be passed on.
  - French: [FLELex](https://cental.uclouvain.be/cefrlex/flelex/), and Spanish: [ELELex](https://cental.uclouvain.be/cefrlex/elelex/), CEFRLex project, UCLouvain, CC BY-NC-SA 4.0. The Spanish levels are worked out from ELELex's counts.
  - Russian: [Kelly project](https://ssharoff.github.io/kelly/), CC BY-NC-SA 2.0, through [kelly-lists](https://github.com/rogerbf/kelly-lists).
  - Ukrainian: [Ukrainian Vocabulary Profile (PULS)](https://puls.peremova.org) by O. Synchak, V. Starko, M. Burak, M. Svystun and others, Ukrainian Language and Culture School at UCU, Lviv, 2026, CC BY-NC-SA 4.0, through [UA Vocab](https://github.com/jake0lawrence/UA-Vocab) by Jake Lawrence, with the authors' permission.
  - Korean: [한국어 학습용 어휘 목록](https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70) © National Institute of Korean Language, KOGL Type 1.
- Stroke order of kanji and kana: [KanjiVG](https://kanjivg.tagaini.net) © Ulrich Apel, CC BY-SA 3.0. Kanji parts: KRADFILE © [EDRDG](https://www.edrdg.org), CC BY-SA 4.0.
- Stroke order of Chinese characters: [AnimCJK](https://github.com/parsimonhi/animCJK) © FM&SH, and [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) by Shaunak Kishore, which it is derived from. Both come from fonts by Arphic Technology, under the [Arphic Public License](https://github.com/parsimonhi/animCJK/blob/master/licenses/APL/english/ARPHICPL.TXT).
- Similar words: [Japanese WordNet](https://bond-lab.github.io/wnja/) © 2009-2011 NICT, 2012-2026 Francis Bond and Takayuki Kuribayashi, under its [own licence](https://github.com/bond-lab/wnja/blob/master/docs/license.txt).
- Explanations in Japanese: [Japanese Wiktionary](https://ja.wiktionary.org) by its contributors, CC BY-SA 4.0, through [kaikki.org](https://kaikki.org/jawiktionary/).
- Pitch accent: [Kanjium](https://github.com/mifunetoshiro/kanjium) by Uros O., CC BY-SA 4.0.
- Chinese: [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cedict), CC BY-SA 4.0.
- Example sentences in Chinese, French, German, Indonesian, Korean, Russian, Spanish and Ukrainian, and more of them in Japanese and English: [Tatoeba](https://tatoeba.org), CC BY 2.0, through [OPUS](https://opus.nlpl.eu) (J. Tiedemann, 2012, Parallel Data, Tools and Interfaces in OPUS).
- Other languages: [Wiktionary](https://www.wiktionary.org) by its contributors, CC BY-SA, through [kaikki.org](https://kaikki.org).

The Ukrainian dictionary also downloads the list of most used words from [UA Vocab](https://github.com/jake0lawrence/UA-Vocab) by Jake Lawrence, CC BY 4.0, counted in [UberText 2.0](https://lang.org.ua/en/ubertext/) by Dmytro Chaplynskyi. It decides between words that share a form.

The Wiktionary data is extracted with [Wiktextract](https://github.com/tatuylonen/wiktextract) by Tatu Ylonen and contributors.

### Reading Japanese

- [kuromoji.js](https://github.com/takuyaa/kuromoji.js) by Takuya Asano, Apache 2.0, splits text into words. It includes the IPADIC dictionary © 2000-2003 Nara Institute of Science and Technology.
- [kuroshiro](https://github.com/hexenq/kuroshiro) and its kuromoji analyzer by Hexen Qi, MIT, give readings.

### Studying

- Reviews are spaced with [SM-2](https://super-memory.com/english/ol/sm2.htm), the SuperMemo algorithm by Piotr Woźniak.

### Audio

- [COEIROINK](https://coeiroink.com), optional and not included, for natural Japanese. Its voices are credited by name, such as COEIROINK:つくよみちゃん and COEIROINK:MANA, and each has its own terms.
- [VOICEVOX](https://voicevox.hiroshiba.jp) by Hiroshiba Kazuyuki, optional and not included, for natural Japanese in a public preview. Its voices are credited by name, such as VOICEVOX:ずんだもん, and each has its own terms.
- Google Translate, when the device has no voice for a language.

### Look

- Colours: [Catppuccin](https://catppuccin.com) Mocha, MIT. The light theme is Kotobako's own.
- Typefaces: [Inter](https://rsms.me/inter/) by Rasmus Andersson, and [Noto Sans JP](https://fonts.google.com/noto/specimen/Noto+Sans+JP) and [Noto Serif JP](https://fonts.google.com/noto/specimen/Noto+Serif+JP) by Google and Adobe, SIL Open Font License, through Google Fonts.

### Software

- [SvelteKit](https://svelte.dev) and [Svelte](https://svelte.dev), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com) and the [libSQL client](https://github.com/tursodatabase/libsql-client-ts), MIT
- [TypeScript](https://www.typescriptlang.org), Apache 2.0
- [Node.js](https://nodejs.org), MIT, and [SQLite](https://sqlite.org), public domain

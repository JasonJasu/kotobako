import { sentences, type Pack, type Source } from "#lib/server/packs.ts";

const JMDICT_REPO = "scriptin/jmdict-simplified";
const JLPT_LISTS = "https://raw.githubusercontent.com/stephenmk/yomitan-jlpt-vocab/b062d4e38c4bdd0950ae1d4ec55f04b176182e03/original_data";

export const packs: Pack[] = [
  {
    id: "jmdict",
    language: "Japanese",
    name: "JMdict + KANJIDIC",
    downloadMB: 16,
    levels: true,
    credit: "JMdict/KANJIDIC © EDRDG, CC BY-SA 4.0. Examples: Tatoeba, CC BY 2.0. JLPT levels (unofficial): Jonathan Waller, tanos.co.uk, CC BY",
    sources: [
      // Before the dictionary, which links each word to its level
      ...[5, 4, 3, 2, 1].map((level): Source => ({ format: "jlpt", level, url: `${JLPT_LISTS}/n${level}.csv` })),
      { format: "jmdict", repo: JMDICT_REPO, asset: /^jmdict-examples-eng-.*\.json\.tgz$/ },
      { format: "kanjidic", repo: JMDICT_REPO, asset: /^kanjidic2-en-.*\.json\.tgz$/ },
    ],
  },
  {
    id: "jmnedict",
    language: "Japanese",
    name: "Names of people and places",
    downloadMB: 14,
    credit: "JMnedict © EDRDG, CC BY-SA 4.0",
    extra: true,
    sources: [{ format: "names", repo: JMDICT_REPO, asset: /^jmnedict-all-.*\.json\.tgz$/ }],
  },
  {
    id: "pitch-accent",
    language: "Japanese",
    name: "Pitch accent",
    downloadMB: 3,
    credit: "Kanjium by Uros O., CC BY-SA 4.0",
    extra: true,
    sources: [{ format: "pitch", url: "https://raw.githubusercontent.com/mifunetoshiro/kanjium/685d4d723d6d20bf9beb169103aeac188eb067ad/data/source_files/raw/accents.txt" }],
  },
  {
    id: "kanji-strokes",
    language: "Japanese",
    name: "Stroke order + kanji parts",
    downloadMB: 4,
    strokes: true,
    credit: "Strokes: KanjiVG © Ulrich Apel, CC BY-SA 3.0. Parts: KRADFILE © EDRDG, CC BY-SA 4.0",
    extra: true,
    sources: [
      { format: "strokes", repo: "KanjiVG/kanjivg", asset: /^kanjivg-\d+\.xml\.gz$/ },
      { format: "parts", repo: JMDICT_REPO, asset: /^kradfile-.*\.json\.tgz$/ },
    ],
  },
  { ...sentences("Japanese", 7, "en-ja"), name: "More example sentences" },
  {
    id: "japanese-wordnet",
    language: "Japanese",
    name: "Similar words",
    downloadMB: 49,
    credit: "Japanese WordNet © 2009-2011 NICT, 2012-2026 Francis Bond and Takayuki Kuribayashi",
    extra: true,
    sources: [{ format: "wordnet", repo: "bond-lab/wnja", asset: /^wnja-[\d.]+\.xml$/ }],
  },
  {
    id: "japanese-explanations",
    language: "Japanese",
    name: "Explanations in Japanese",
    downloadMB: 67,
    credit: "Japanese Wiktionary via kaikki.org, CC BY-SA 4.0",
    extra: true,
    sources: [{ format: "jawiktionary", url: "https://kaikki.org/jawiktionary/raw-wiktextract-data.jsonl.gz" }],
  },
];

// Search layer: English via the Datamuse API, Hindi/Marathi via the local engine (public/js/indic.js).

export type Lang = "en" | "hi" | "mr";
export type Mode = "rel_rhy" | "rel_nry" | "rel_syn" | "ml";
export type Filter = "all" | "words" | "phrases";
export type Tier = "high" | "med" | "low";

export type Word = {
  word: string;
  roman?: string;
  pos?: string;
  meanings: { pos?: string; text: string }[];
  syl: number;
  tier: Tier;
  kind?: string;
};

export type Group = { key: string; title: string; hint?: string; words: Word[] };

export type Head = { word: string; roman?: string; pos?: string; meaning?: string; tail?: string; known: boolean };

export type SearchResult = {
  query: string;
  lang: Lang;
  mode: Mode;
  head: Head | null;
  groups: Group[];
  total: number;
  note?: string;
  fallback?: string;
};

type IndicEntry = { word: string; roman: string; meaning: string; pos: string; ph: string[] };
type IndicHit = { e: IndicEntry; score: number; tier: Tier; kind?: string };
declare global {
  interface Window {
    RhymelexIndic: {
      ensureLoaded(lang: string): Promise<void>;
      search(q: string, lang: string, mode: string): { target: string; head: IndicEntry | null; results: IndicHit[]; tail?: string; note?: string };
      syllables(ph: string[]): number;
    };
  }
}

export const POS_NAMES: Record<string, string> = {
  n: "Noun", v: "Verb", adj: "Adjective", adv: "Adverb", pron: "Pronoun", conj: "Conjunction",
  intj: "Interjection", post: "Postposition", num: "Numeral", part: "Particle", u: "Other",
};

export const NEAR_KINDS: Record<string, { title: string; hint: string }> = {
  loose: { title: "Sound-alike", hint: "Differs only in vowel length, nukta or ट/त-type letters" },
  cluster: { title: "Cluster slant", hint: "Same vowel before a similar consonant cluster — बुद्ध · मुक्त · युद्ध" },
  slant: { title: "Slant rhyme", hint: "Same vowel, similar final consonant" },
  assonance: { title: "Assonance", hint: "Same final vowel sound" },
  consonance: { title: "Consonance", hint: "Same final consonant, different vowel" },
};

type DatamuseItem = { word: string; score?: number; numSyllables?: number; defs?: string[] };

async function datamuse(params: string): Promise<DatamuseItem[]> {
  const r = await fetch(`https://api.datamuse.com/words?${params}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`Datamuse ${r.status}`);
  const data: unknown = await r.json();
  return Array.isArray(data) ? (data as DatamuseItem[]) : [];
}

function parseDefs(defs?: string[]) {
  return (defs || []).slice(0, 4).map((d) => {
    const [pos, ...rest] = d.split("\t");
    return { pos, text: rest.join(" ") };
  });
}

// Keep the headline meaning short: drop leading labels like "(uncountable)" and cut at ~140 chars
function shorten(t: string) {
  const s = t.replace(/^(\([^)]*\)\s*)+/, "");
  return s.length > 140 ? s.slice(0, 140).replace(/\s+\S*$/, "") + "…" : s;
}

function bySyllables(words: Word[]): Group[] {
  const map = new Map<number, Word[]>();
  for (const w of words) map.set(w.syl, [...(map.get(w.syl) || []), w]);
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, ws]) => ({ key: `s${n}`, title: `${n} Syllable${n > 1 ? "s" : ""}`, words: ws }));
}

function applyFilter(words: Word[], filter: Filter) {
  return words.filter((w) => {
    const phrase = w.word.includes(" ");
    return filter === "words" ? !phrase : filter === "phrases" ? phrase : true;
  });
}

async function searchEnglish(query: string, mode: Mode, filter: Filter): Promise<SearchResult> {
  const q = encodeURIComponent(query);
  let fallback: string | undefined;
  let [items, headItems] = await Promise.all([
    datamuse(`${mode}=${q}&md=sd&max=1000`),
    datamuse(`sp=${q}&md=sd&max=1`).catch(() => [] as DatamuseItem[]),
  ]);
  if (items.length === 0 && query.includes(" ")) {
    const last = query.trim().split(/\s+/).pop()!;
    items = await datamuse(`${mode}=${encodeURIComponent(last)}&md=sd&max=1000`);
    if (items.length) fallback = last;
  }
  const words: Word[] = items.map((it) => ({
    word: it.word,
    meanings: parseDefs(it.defs),
    syl: it.numSyllables || 1,
    tier: (it.score ?? 0) > 2500 ? "high" : (it.score ?? 0) < 1000 ? "low" : "med",
  }));
  const filtered = applyFilter(words, filter);
  const hd = headItems[0];
  const headDefs = hd && hd.word.toLowerCase() === query.toLowerCase() ? parseDefs(hd.defs) : [];
  return {
    query,
    lang: "en",
    mode,
    head: {
      word: query,
      pos: headDefs[0]?.pos,
      meaning: headDefs[0] ? shorten(headDefs[0].text) : undefined,
      known: headDefs.length > 0,
    },
    groups: bySyllables(filtered),
    total: filtered.length,
    fallback,
  };
}

async function searchIndic(query: string, lang: "hi" | "mr", mode: Mode, filter: Filter): Promise<SearchResult> {
  const L = window.RhymelexIndic;
  await L.ensureLoaded(lang);
  const out = L.search(query, lang, mode === "rel_syn" ? "rel_rhy" : mode);
  let words: Word[] = out.results.map((r) => ({
    word: r.e.word,
    roman: r.e.roman,
    pos: r.e.pos,
    meanings: r.e.meaning ? [{ pos: r.e.pos, text: r.e.meaning }] : [],
    syl: L.syllables(r.e.ph),
    tier: r.tier,
    kind: r.kind,
  }));
  if (filter === "phrases") words = [];

  let groups: Group[];
  if (mode === "rel_nry") {
    groups = Object.keys(NEAR_KINDS)
      .map((k) => ({ key: k, ...NEAR_KINDS[k], words: words.filter((w) => w.kind === k) }))
      .filter((g) => g.words.length);
  } else groups = bySyllables(words);

  const h = out.head;
  return {
    query,
    lang,
    mode,
    head: h
      ? { word: h.word, roman: h.roman, pos: h.pos, meaning: h.meaning, tail: out.tail, known: true }
      : { word: out.target, tail: out.tail, known: false },
    groups,
    total: words.length,
    note:
      out.note ||
      (filter === "phrases" ? "The Hindi and Marathi word lists have single words only. Switch the filter to Words & Phrases." : undefined),
  };
}

export function search(query: string, lang: Lang, mode: Mode, filter: Filter) {
  return lang === "en" ? searchEnglish(query, mode, filter) : searchIndic(query, lang, mode, filter);
}

export type LangSuggestion = { lang: Lang; total: number };

const ALL_LANGS: Lang[] = ["en", "hi", "mr"];

/** Probe the other supported languages to find where the query has matches. */
export async function findOtherLangs(
  query: string,
  currentLang: Lang,
  mode: Mode,
  filter: Filter
): Promise<LangSuggestion[]> {
  const others = ALL_LANGS.filter((l) => l !== currentLang);
  const checks = await Promise.all(
    others.map(async (l) => {
      try {
        const res = await search(query, l, mode, filter);
        return { lang: l, total: res.total };
      } catch {
        return { lang: l, total: 0 };
      }
    })
  );
  return checks.filter((c) => c.total > 0);
}

export const isDevanagari = (s: string) => /[ऀ-ॿ]/.test(s);

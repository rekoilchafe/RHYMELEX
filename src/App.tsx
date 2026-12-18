import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, animate, useMotionValue, useTransform } from "motion/react";
import { AnimatedTabs } from "@/components/ui/animated-tabs";
import { FlipWords } from "@/components/ui/flip-words";
import { GlowingEffect } from "@/components/ui/glowing-effect";
import { HoverBorderGradient } from "@/components/ui/hover-border-gradient";
import { PlaceholdersAndVanishInput } from "@/components/ui/placeholders-and-vanish-input";
import { Spotlight } from "@/components/ui/spotlight";
import { TextGenerateEffect } from "@/components/ui/text-generate-effect";
import { WordTooltip, useTooltipMotion } from "@/components/ui/word-tooltip";
import { cn } from "@/lib/utils";
import {
  POS_NAMES,
  findOtherLangs,
  isDevanagari,
  search,
  type Filter,
  type Group,
  type Lang,
  type LangSuggestion,
  type Mode,
  type SearchResult,
  type Word,
} from "@/lib/rhymes";

const LANGS: { value: Lang; title: string; short: string }[] = [
  { value: "en", title: "English", short: "EN" },
  { value: "hi", title: "हिंदी", short: "HI" },
  { value: "mr", title: "मराठी", short: "MR" },
];

const PLACEHOLDERS: Record<Lang, string[]> = {
  en: ["Type a word… heart", "Try a phrase… starry night", "What rhymes with orange?", "fire, desire, higher…"],
  hi: ["हिंदी शब्द लिखें… दिल", "Type in English… zindagi", "मोहब्बत, इबादत, क़यामत…", "pyaar, raat, safar…"],
  mr: ["मराठी शब्द लिहा… गाव", "Type in English… jaati", "सकाळ, आभाळ, काळ…", "paani, buddha, dola…"],
};

const SUGGESTIONS: Record<Lang, { word: string; note: string }[]> = {
  en: [
    { word: "heart", note: "start, apart, art" },
    { word: "starry night", note: "phrases work too" },
    { word: "orange", note: "the famous one" },
  ],
  hi: [
    { word: "दिल", note: "मंज़िल · महफ़िल · मुश्किल" },
    { word: "ज़िंदगी", note: "बंदगी · सादगी · ताज़गी" },
    { word: "मोहब्बत", note: "इबादत · क़यामत · हसरत" },
  ],
  mr: [
    { word: "जाती", note: "नाती · माती · हाती" },
    { word: "गाव", note: "घाव · डाव · लगाव" },
    { word: "बुद्ध", note: "मुक्त · गुप्त · युद्ध" },
  ],
};

const CARD_THEMES = [
  { card: "bg-paper text-ink", pill: "bg-ink/[0.05] text-ink ring-ink/10", hover: "bg-ink", hoverText: "text-paper", sub: "text-ink/45", chip: "bg-ink text-paper" },
  { card: "bg-butter text-ink", pill: "bg-white/45 text-ink ring-ink/10", hover: "bg-ink", hoverText: "text-butter", sub: "text-ink/50", chip: "bg-ink text-butter" },
  { card: "bg-periwinkle text-white", pill: "bg-white/15 text-white ring-white/20", hover: "bg-white", hoverText: "text-periwinkle", sub: "text-white/60", chip: "bg-white text-periwinkle" },
  { card: "bg-coral text-white", pill: "bg-white/15 text-white ring-white/25", hover: "bg-ink", hoverText: "text-white", sub: "text-white/65", chip: "bg-ink text-white" },
  { card: "bg-mint text-ink", pill: "bg-white/45 text-ink ring-ink/10", hover: "bg-ink", hoverText: "text-mint", sub: "text-ink/50", chip: "bg-ink text-mint" },
  { card: "bg-ink text-paper", pill: "bg-white/[0.07] text-paper ring-white/10", hover: "bg-coral", hoverText: "text-white", sub: "text-white/45", chip: "bg-coral text-white" },
];

const spring = { type: "spring", stiffness: 260, damping: 26 } as const;
const canHover = typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;

export default function App() {
  const [lang, setLang] = useState<Lang>("en");
  const [mode, setMode] = useState<Mode>("rel_rhy");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [trail, setTrail] = useState<string[]>([]);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);
  const topRef = useRef<HTMLDivElement>(null);

  const run = useCallback(async (q: string, l: Lang, m: Mode, f: Filter) => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const r = await search(q, l, m, f);
      if (id === reqId.current) setResult(r);
    } catch {
      if (id === reqId.current) {
        setResult(null);
        setError("Couldn't reach the English rhyme service. Check your connection and try again.");
      }
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  // Re-run when settings change
  useEffect(() => {
    if (query) run(query, lang, mode, filter);
  }, [lang, mode, filter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Synonyms only exist for English
  useEffect(() => {
    if (lang !== "en" && mode === "rel_syn") setMode("rel_rhy");
    if (lang !== "en") window.RhymelexIndic?.ensureLoaded(lang);
  }, [lang, mode]);

  const go = (q: string, opts: { fromChain?: boolean } = {}) => {
    const clean = q.trim();
    if (!clean) return;
    // Typing Devanagari while on English switches to Hindi automatically
    const l = lang === "en" && isDevanagari(clean) ? "hi" : lang;
    if (l !== lang) setLang(l);
    setQuery(clean);
    setTrail((t) => (opts.fromChain ? [...t, clean] : [clean]).slice(-8));
    run(clean, l, mode, filter);
    if (opts.fromChain) topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goBackTo = (i: number) => {
    const w = trail[i];
    setTrail((t) => t.slice(0, i + 1));
    setQuery(w);
    run(w, lang, mode, filter);
  };

  const modeTabs = useMemo(
    () => [
      { value: "rel_rhy" as Mode, title: "Perfect" },
      { value: "rel_nry" as Mode, title: "Slant" },
      { value: "rel_syn" as Mode, title: "Synonyms", disabled: lang !== "en" },
      { value: "ml" as Mode, title: "Related" },
    ],
    [lang]
  );

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Spotlight />
      <div ref={topRef} className="relative z-10 mx-auto max-w-[1240px] px-4 pb-24 pt-6 sm:px-6 lg:pt-10">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring, delay: 0.05 }}
          className="mb-6 flex flex-wrap items-center justify-between gap-4 lg:mb-10"
        >
          <div className="flex items-center gap-3">
            <Logo />
            <div>
              <div className="display text-[2rem] sm:text-[2.4rem]">RHYMELEX</div>
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink/55">Rhyme engine · EN · हिं · मरा</div>
            </div>
          </div>
          <AnimatedTabs
            id="lang"
            tabs={LANGS.map((l) => ({ value: l.value, title: <span lang={l.value}>{l.title}</span> }))}
            value={lang}
            onChange={setLang}
            containerClassName="rounded-full bg-ink p-1.5 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.5)]"
            tabClassName="px-4 py-2 text-sm font-semibold text-white/60 sm:px-5"
            activeTabClassName="bg-paper"
            activeTextClassName="text-ink"
          />
        </motion.header>

        <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-8">
          {/* Left column */}
          <div className="space-y-5 lg:sticky lg:top-8 lg:self-start">
            <motion.section
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ ...spring, delay: 0.12 }}
              className="relative rounded-[32px] bg-ink p-5 text-paper shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)] sm:p-6"
            >
              <GlowingEffect disabled={false} glow proximity={80} spread={36} inactiveZone={0.2} borderWidth={2} />
              <div className="relative">
                <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.2em] text-white/45">Find the rhyme</div>
                <h1 className="display text-[2.6rem] leading-[0.95] sm:text-5xl">
                  Words that
                  <br />
                  land for
                  <span className="block text-coral">
                    <FlipWords
                      words={["rappers", "poets", "songwriters", "कवी", "गीतकार", "lyricists"]}
                      className="!px-0 text-coral"
                    />
                  </span>
                </h1>

                <div className="mt-5">
                  <PlaceholdersAndVanishInput placeholders={PLACEHOLDERS[lang]} onChange={() => {}} onSubmit={(v) => go(v)} lang={lang} />
                </div>

                <div className="mt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Mode</div>
                <AnimatedTabs
                  id="mode"
                  tabs={modeTabs}
                  value={mode}
                  onChange={setMode}
                  containerClassName="mt-2 grid grid-cols-4 gap-1 rounded-full bg-white/[0.05] p-1"
                  tabClassName="px-2 py-2 text-[13px] font-semibold text-white/60"
                  activeTabClassName="bg-coral"
                  activeTextClassName="text-white"
                />

                <div className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Show</div>
                <AnimatedTabs
                  id="filter"
                  tabs={[
                    { value: "all" as Filter, title: "Words & phrases" },
                    { value: "words" as Filter, title: "Words" },
                    { value: "phrases" as Filter, title: "Phrases" },
                  ]}
                  value={filter}
                  onChange={setFilter}
                  containerClassName="mt-2 gap-1"
                  tabClassName="px-3 py-1.5 text-xs font-medium text-white/55"
                  activeTabClassName="bg-white/12 ring-1 ring-white/15"
                  activeTextClassName="text-white"
                />

                <AnimatePresence>
                  {trail.length > 1 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Your chain</div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {trail.map((w, i) => (
                          <motion.button
                            layout
                            key={w + i}
                            initial={{ opacity: 0, scale: 0.6 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={spring}
                            onClick={() => goBackTo(i)}
                            className={cn(
                              "rounded-full px-3 py-1 text-xs font-medium ring-1 transition-colors",
                              i === trail.length - 1 ? "bg-butter text-ink ring-butter" : "text-white/70 ring-white/15 hover:bg-white/10"
                            )}
                          >
                            {w}
                          </motion.button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.section>

            <AnimatePresence mode="popLayout">
              {result?.head && (
                <HeadCard key={`${result.lang}-${result.head.word}`} result={result} loading={loading} />
              )}
            </AnimatePresence>
          </div>

          {/* Right column */}
          <div className="min-w-0">
            <AnimatePresence mode="wait">
              {error ? (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-[32px] bg-coral p-8 text-white"
                >
                  <div className="display text-4xl">Signal lost</div>
                  <p className="mt-2 max-w-md text-white/85">{error}</p>
                </motion.div>
              ) : loading && !result ? (
                <Skeleton key="skeleton" />
              ) : result ? (
                <Results
                  key={`${result.lang}-${result.mode}-${result.query}`}
                  result={result}
                  filter={filter}
                  loading={loading}
                  onPick={(w) => go(w, { fromChain: true })}
                  onSwitchLang={(l) => setLang(l)}
                />
              ) : (
                <Welcome key={`welcome-${lang}`} lang={lang} onPick={(w) => go(w)} />
              )}
            </AnimatePresence>
          </div>
        </div>

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.16em] text-ink/45">
          <span>English rhymes by Datamuse · Hindi &amp; Marathi meanings from Wiktionary (CC BY-SA)</span>
          <a className="underline-offset-4 hover:underline" href="https://github.com/rekoilchafe/RHYMELEX">GitHub ↗</a>
        </footer>
      </div>
    </div>
  );
}

function Logo() {
  return (
    <motion.div
      whileHover={{ rotate: -12, scale: 1.06 }}
      transition={spring}
      className="relative grid h-12 w-12 place-items-center rounded-2xl bg-ink text-paper shadow-lg"
    >
      <span className="display text-2xl text-butter">R</span>
      <span className="absolute -right-1 -top-1 h-4 w-4 rounded-full border-2 border-sage bg-coral" />
    </motion.div>
  );
}

function CountUp({ value }: { value: number }) {
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString());
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1] });
    return c.stop;
  }, [value, mv]);
  return <motion.span>{rounded}</motion.span>;
}

function HeadCard({ result, loading }: { result: SearchResult; loading: boolean }) {
  const h = result.head!;
  const deva = isDevanagari(h.word);
  const langName = result.lang === "en" ? "English" : result.lang === "hi" ? "Hindi" : "Marathi";
  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 30, rotate: -2, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95, transition: { duration: 0.2 } }}
      transition={spring}
      className="grain relative overflow-hidden rounded-[32px] bg-coral p-6 text-white shadow-[0_30px_60px_-30px_rgba(242,112,95,0.9)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/75">Rhyming with</div>
        <span className="rounded-full bg-white/20 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider">{langName}</span>
      </div>
      <motion.div
        initial={{ opacity: 0, filter: "blur(10px)", y: 10 }}
        animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        lang={deva ? result.lang : undefined}
        className={cn("mt-2 break-words", deva ? "text-5xl font-bold leading-tight" : "display text-6xl")}
      >
        {h.word}
      </motion.div>
      {h.roman && <div className="mt-1 font-mono text-sm text-white/80">/{h.roman}/</div>}

      <div className="mt-4 min-h-[3rem]">
        {h.meaning ? (
          <div className="flex flex-wrap items-baseline gap-2">
            {h.pos && (
              <span className="rounded-full bg-ink px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-butter">
                {POS_NAMES[h.pos] || h.pos}
              </span>
            )}
            <TextGenerateEffect words={h.meaning} className="text-lg font-medium leading-snug text-white" />
          </div>
        ) : (
          <p className="text-sm text-white/80">
            {result.lang === "en" ? "No dictionary entry — rhymes are matched by sound." : "Not in the word list yet — matching by sound."}
          </p>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-white/15 p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-white/70">Found</div>
          <div className="display text-3xl">
            {loading ? "…" : <CountUp value={result.total} />}
          </div>
        </div>
        <div className="rounded-2xl bg-ink p-3 text-paper">
          <div className="font-mono text-[10px] uppercase tracking-wider text-white/50">{h.tail ? "Ending" : "Mode"}</div>
          <div className="display text-3xl text-butter">
            {h.tail ? `-${h.tail}` : result.mode === "rel_rhy" ? "Perfect" : result.mode === "rel_nry" ? "Slant" : result.mode === "rel_syn" ? "Synonym" : "Related"}
          </div>
        </div>
      </div>
      {result.fallback && (
        <p className="mt-3 text-xs text-white/85">No exact match for the phrase, so these rhyme with its last word, “{result.fallback}”.</p>
      )}
    </motion.section>
  );
}

function Results({
  result,
  filter,
  loading,
  onPick,
  onSwitchLang,
}: {
  result: SearchResult;
  filter: Filter;
  loading: boolean;
  onPick: (w: string) => void;
  onSwitchLang: (lang: Lang) => void;
}) {
  const [suggestions, setSuggestions] = useState<LangSuggestion[]>([]);
  const [checkingLangs, setCheckingLangs] = useState(false);
  const [activePill, setActivePill] = useState<string | null>(null);

  useEffect(() => {
    if (!activePill) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-word-pill]")) setActivePill(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [activePill]);

  useEffect(() => {
    if (result.total !== 0) return;
    let cancelled = false;
    setCheckingLangs(true);
    setSuggestions([]);
    findOtherLangs(result.query, result.lang, result.mode, filter).then((hits) => {
      if (!cancelled) {
        setSuggestions(hits);
        setCheckingLangs(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [result.query, result.lang, result.mode, result.total, filter]);

  if (result.total === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        className="rounded-[32px] bg-paper p-8"
      >
        <div className="display text-4xl">Nothing yet</div>
        <p className="mt-2 max-w-md text-ink/70">{result.note || "No results for this word with these settings. Try Near / Slant, or another spelling."}</p>

        {checkingLangs && (
          <p className="mt-4 font-mono text-xs uppercase tracking-wider text-ink/45">Checking other languages…</p>
        )}

        {!checkingLangs && suggestions.length > 0 && (
          <div className="mt-6 border-t border-ink/10 pt-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink/55">
              Matches found in other languages
            </div>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {suggestions.map((s) => {
                const info = LANGS.find((l) => l.value === s.lang)!;
                return (
                  <motion.button
                    key={s.lang}
                    whileHover={{ scale: 1.04, y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    transition={spring}
                    onClick={() => onSwitchLang(s.lang)}
                    className="inline-flex items-center gap-2.5 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper shadow-sm transition-colors hover:bg-coral"
                  >
                    <span>
                      Switch to <span lang={s.lang}>{info.title}</span>
                    </span>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-xs text-butter">
                      {s.total}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        )}
      </motion.div>
    );
  }
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: loading ? 0.45 : 1 }}
      exit={{ opacity: 0, y: 12, transition: { duration: 0.18 } }}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-2 px-1">
        <h2 className="display text-4xl sm:text-5xl">
          <CountUp value={result.total} /> {result.mode === "rel_syn" ? "synonyms" : result.mode === "ml" ? "related words" : "rhymes"}
        </h2>
        <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-wider text-ink/55">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-ink" />Strongest</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-ink/25" />Weaker</span>
          <span className="hidden sm:inline">Hover for meaning · click to chain</span>
          <span className="sm:hidden">Tap for meaning · tap again to chain</span>
        </div>
      </div>
      <LayoutGroup>
        {result.groups.map((g, i) => (
          <GroupCard
            key={g.key}
            group={g}
            index={i}
            lang={result.lang}
            activePill={activePill}
            setActivePill={setActivePill}
            onPick={onPick}
          />
        ))}
      </LayoutGroup>
    </motion.div>
  );
}

function GroupCard({
  group,
  index,
  lang,
  activePill,
  setActivePill,
  onPick,
}: {
  group: Group;
  index: number;
  lang: Lang;
  activePill: string | null;
  setActivePill: (key: string | null) => void;
  onPick: (w: string) => void;
}) {
  const theme = CARD_THEMES[index % CARD_THEMES.length];
  const [expanded, setExpanded] = useState(false);
  const LIMIT = 60;
  const words = expanded ? group.words : group.words.slice(0, LIMIT);
  const groupActive = activePill?.startsWith(`${group.key}:`) ?? false;

  return (
    <motion.section
      initial={{ opacity: 0, y: 40, rotate: index % 2 ? 1.2 : -1.2, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      transition={{ ...spring, delay: Math.min(index * 0.08, 0.5) }}
      className={cn("relative rounded-[28px] p-5 sm:p-6", theme.card, groupActive && "z-20")}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="display text-3xl sm:text-4xl">{group.title}</h3>
          {group.hint && <p className={cn("mt-1 text-sm", theme.sub)}>{group.hint}</p>}
        </div>
        <span className={cn("rounded-full px-3 py-1 font-mono text-xs font-semibold", theme.chip)}>{group.words.length}</span>
      </div>
      <div className="flex flex-wrap gap-2" onMouseLeave={() => { if (canHover) setActivePill(null); }}>
        {words.map((w, i) => {
          const pillKey = `${group.key}:${w.word}`;
          return (
            <WordPill
              key={w.word}
              word={w}
              lang={lang}
              index={i}
              groupKey={group.key}
              theme={theme}
              hovered={activePill === pillKey}
              onHover={() => setActivePill(pillKey)}
              onPick={onPick}
            />
          );
        })}
        {group.words.length > LIMIT && (
          <motion.button
            layout
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setExpanded((e) => !e)}
            className={cn("rounded-full px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider", theme.chip)}
          >
            {expanded ? "Show less" : `+${group.words.length - LIMIT} more`}
          </motion.button>
        )}
      </div>
    </motion.section>
  );
}

function WordPill({
  word,
  lang,
  index,
  groupKey,
  theme,
  hovered,
  onHover,
  onPick,
}: {
  word: Word;
  lang: Lang;
  index: number;
  groupKey: string;
  theme: (typeof CARD_THEMES)[number];
  hovered: boolean;
  onHover: () => void;
  onPick: (w: string) => void;
}) {
  const { rotate, translateX, onMouseMove } = useTooltipMotion();
  const deva = isDevanagari(word.word);
  const hasInfo = word.meanings.length > 0 || !!word.roman;
  const ref = useRef<HTMLButtonElement>(null);
  const lastPointer = useRef<string>("mouse");
  const [isTouchMode, setIsTouchMode] = useState(!canHover);
  const [align, setAlign] = useState<"left" | "center" | "right">("center");
  const measure = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const mid = r.left + r.width / 2;
    setAlign(mid < 150 ? "left" : window.innerWidth - mid < 150 ? "right" : "center");
  };
  return (
    <motion.button
      data-word-pill
      initial={{ opacity: 0, y: 12, scale: 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 24, delay: 0.15 + Math.min(index * 0.012, 0.6) }}
      whileTap={{ scale: 0.92 }}
      ref={ref}
      onPointerDown={(e) => {
        lastPointer.current = e.pointerType;
        setIsTouchMode(!canHover || e.pointerType === "touch");
      }}
      onMouseEnter={() => {
        if (!canHover || lastPointer.current === "touch") return;
        measure();
        onHover();
      }}
      onFocus={() => {
        if (!canHover || lastPointer.current === "touch") return;
        measure();
        onHover();
      }}
      onMouseMove={onMouseMove}
      onClick={() => {
        const touch = !canHover || lastPointer.current === "touch";
        if (touch && hasInfo && !hovered) {
          measure();
          onHover();
          return;
        }
        onPick(word.word);
      }}
      className={cn(
        "group/pill relative rounded-full px-4 py-2 text-left ring-1 transition-[box-shadow,opacity]",
        theme.pill,
        word.tier === "low" && "opacity-70",
        hovered && "z-30"
      )}
    >
      <AnimatePresence>
        {hovered && (
          <motion.span
            layoutId={`hover-bg-${groupKey}`}
            className={cn("absolute inset-0 rounded-full", theme.hover)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.15 } }}
            exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.1 } }}
          />
        )}
      </AnimatePresence>
      <span className={cn("relative flex items-center gap-1.5 transition-colors duration-150", hovered && theme.hoverText)}>
        {word.tier === "high" && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />}
        <span className="flex flex-col leading-tight">
          <span lang={deva ? lang : undefined} className={cn("font-semibold", deva ? "text-[17px]" : "text-[15px]")}>
            {word.word}
          </span>
          {word.roman && <span className="font-mono text-[10px] opacity-60">{word.roman}</span>}
        </span>
      </span>

      {hasInfo && (
        <WordTooltip open={hovered} rotate={rotate} translateX={translateX} align={align}>
          <div className="flex items-baseline gap-2">
            <span lang={deva ? lang : undefined} className="text-base font-bold text-white">{word.word}</span>
            {word.roman && <span className="font-mono text-xs text-white/50">{word.roman}</span>}
          </div>
          {word.meanings.length > 0 ? (
            <ul className="mt-1.5 space-y-1">
              {word.meanings.slice(0, 3).map((m, i) => (
                <li key={i} className="text-[13px] leading-snug text-white/85">
                  {m.pos && <span className="mr-1.5 font-mono text-[10px] uppercase text-mint">{POS_NAMES[m.pos] || m.pos}</span>}
                  {m.text}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-1 text-xs text-white/50">No meaning on file</div>
          )}
          <div className="mt-2 font-mono text-[10px] uppercase tracking-wider text-butter">
            {isTouchMode ? "Tap again to rhyme with this →" : "Click to rhyme with this →"}
          </div>
        </WordTooltip>
      )}
    </motion.button>
  );
}

function Welcome({ lang, onPick }: { lang: Lang; onPick: (w: string) => void }) {
  const cards = SUGGESTIONS[lang];
  const colors = ["bg-coral text-white", "bg-ink text-paper", "bg-butter text-ink"];
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
      <div className="mb-4 flex items-end justify-between px-1">
        <h2 className="display text-4xl sm:text-5xl">Try one</h2>
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink/55">{cards.length} starters</span>
      </div>
      <div className="relative">
        {cards.map((c, i) => (
          <motion.button
            key={c.word}
            initial={{ opacity: 0, y: 60, rotate: i % 2 ? 3 : -3 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ ...spring, delay: 0.15 + i * 0.1 }}
            whileHover={{ y: -8, rotate: i % 2 ? 1 : -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onPick(c.word)}
            style={{ zIndex: i }}
            className={cn(
              "relative -mt-6 block w-full rounded-[28px] p-6 pb-10 text-left shadow-[0_-12px_30px_-18px_rgba(0,0,0,0.45)] first:mt-0",
              colors[i % colors.length]
            )}
          >
            <div className="flex items-center justify-between">
              <span lang={isDevanagari(c.word) ? lang : undefined} className={cn(isDevanagari(c.word) ? "text-4xl font-bold" : "display text-5xl")}>
                {c.word}
              </span>
              <span className="grid h-11 w-11 place-items-center rounded-full bg-white/90 text-ink">↗</span>
            </div>
            <div className="mt-2 font-mono text-xs uppercase tracking-wider opacity-70">{c.note}</div>
          </motion.button>
        ))}
      </div>
      <div className="mt-6 flex justify-center">
        <HoverBorderGradient
          onClick={() => onPick(cards[Math.floor(Math.random() * cards.length)].word)}
          className="px-5 py-2.5 font-mono text-xs uppercase tracking-[0.18em]"
        >
          Surprise me
        </HoverBorderGradient>
      </div>
    </motion.div>
  );
}

function Skeleton() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
      <div className="h-12 w-64 animate-shimmer rounded-2xl bg-[linear-gradient(90deg,rgba(0,0,0,0.06),rgba(255,255,255,0.5),rgba(0,0,0,0.06))] bg-[length:200%_100%]" />
      {[0, 1].map((i) => (
        <div key={i} className="rounded-[28px] bg-paper/70 p-6">
          <div className="mb-4 h-8 w-40 rounded-xl bg-ink/10" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 14 }).map((_, j) => (
              <div
                key={j}
                className="h-10 animate-shimmer rounded-full bg-[linear-gradient(90deg,rgba(0,0,0,0.05),rgba(255,255,255,0.7),rgba(0,0,0,0.05))] bg-[length:200%_100%]"
                style={{ width: 60 + ((j * 37) % 70) }}
              />
            ))}
          </div>
        </div>
      ))}
    </motion.div>
  );
}

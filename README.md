# RHYMELEX

**Live site:** [https://rekoilchafe.github.io/RHYMELEX/](https://rekoilchafe.github.io/RHYMELEX/)

RHYMELEX is a trilingual rhyming dictionary and word-discovery tool for **English**, **Hindi (हिंदी)**, and **Marathi (मराठी)**. It provides perfect phonic rhymes, grouped near/slant rhymes, synonyms (English), related concepts, syllable grouping, and hover/click dictionary tooltips in a click-to-chain search interface.

---

## Architecture & Data Flow

RHYMELEX is a **React 19 + TypeScript + Vite 8 + Tailwind CSS v4** single-page application.

- **English (`en`)** queries the public [Datamuse API](https://api.datamuse.com/) (`https://api.datamuse.com/words`) for rhymes, near rhymes, synonyms, related concepts, syllable counts, and definitions.
- **Hindi (`hi`) and Marathi (`mr`)** run **100% client-side and offline** via `window.RhymelexIndic` (`public/js/indic.js`), using hand-picked lyric lexicons plus lazy-loaded Wiktionary-derived lexicons.

```mermaid
flowchart LR
  UI["src/App.tsx<br/>(Search, Mode/Lang/Filter, Trail)"] --> Layer["src/lib/rhymes.ts<br/>search(query, lang, mode, filter)"]
  Layer -->|lang === 'en'| DM["Datamuse API<br/>api.datamuse.com/words"]
  Layer -->|lang === 'hi' or 'mr'| Indic["window.RhymelexIndic<br/>(public/js/indic.js)"]
  Indic -->|Eager on load| Core["lexicon-hi.js / lexicon-mr.js<br/>(Hand-picked lyric words)"]
  Indic -->|Lazy-loaded via ensureLoaded| Wikt["lexicon-hi-wikt.js / lexicon-mr-wikt.js<br/>(~19k HI / ~7.8k MR Wiktionary words)"]
```

---

## Project Map

```text
RHYMELEX/
├── .github/
│   └── workflows/
│       └── deploy.yml                  # CI/CD: npm ci -> npm run build -> actions/deploy-pages@v4
├── public/
│   └── js/
│       ├── indic.js                    # Offline Hindi/Marathi phoneme & rhyme engine (exposes window.RhymelexIndic)
│       ├── lexicon-hi.js               # Hand-picked Hindi lyric words (loaded eagerly via index.html)
│       ├── lexicon-mr.js               # Hand-picked Marathi lyric words (loaded eagerly via index.html)
│       ├── lexicon-hi-wikt.js          # ~19,000 Wiktionary Hindi words + verb forms (lazy-loaded)
│       └── lexicon-mr-wikt.js          # ~7,800 Wiktionary Marathi words + verb forms (lazy-loaded)
├── src/
│   ├── components/
│   │   └── ui/
│   │       ├── animated-tabs.tsx       # Spring-animated segmented tab switcher (layoutId pill)
│   │       ├── flip-words.tsx          # Rotating hero headline words
│   │       ├── glowing-effect.tsx      # Pointer-tracking border glow effect
│   │       ├── hover-border-gradient.tsx # Animated gradient border button
│   │       ├── placeholders-and-vanish-input.tsx # Search input with rotating placeholders & vanish animation
│   │       ├── spotlight.tsx           # Ambient SVG spotlight backdrop
│   │       ├── text-generate-effect.tsx # Word-by-word reveal animation
│   │       └── word-tooltip.tsx        # Floating dictionary tooltip (useTooltipMotion + WordTooltip)
│   ├── lib/
│   │   ├── rhymes.ts                   # Unified search layer (Datamuse + RhymelexIndic), types, POS/near-kind maps
│   │   └── utils.ts                    # cn() helper (clsx + tailwind-merge)
│   ├── App.tsx                         # Main application state, search trail, themed result cards
│   ├── index.css                       # Tailwind v4 @import + @theme color/font/animation tokens
│   ├── main.tsx                        # React 19 createRoot entry point
│   └── vite-env.d.ts                   # Vite client type reference
├── tools/
│   └── build_lexicon.py                # Python script to scrape/cache Wiktionary lemmas & FrequencyWords
├── .gitignore                          # Ignores node_modules, dist, .DS_Store
├── index.html                          # HTML shell; loads Google Fonts + public/js/{lexicon-hi,lexicon-mr,indic}.js
├── package.json                        # Scripts (dev, build, preview, typecheck) & dependencies
├── package-lock.json                   # Locked npm dependency tree
├── tsconfig.json                       # Strict ES2022 TypeScript config with @/* -> ./src/* alias
└── vite.config.ts                      # Vite config with base: "./" for GitHub Pages subpath hosting
```

---

## Key Modules & Contracts

### 1. Search Layer (`src/lib/rhymes.ts`)

All UI searches go through `search(query: string, lang: Lang, mode: Mode, filter: Filter): Promise<SearchResult>`:

- **`Lang`**: `"en" | "hi" | "mr"`
- **`Mode`**:
  - `"rel_rhy"` — Perfect rhymes
  - `"rel_nry"` — Near / slant rhymes
  - `"rel_syn"` — Synonyms (English only; falls back to `"rel_rhy"` for Indic)
  - `"ml"` — Related concepts / "means like"
- **`Filter`**: `"all" | "words" | "phrases"` (Indic lexicons contain single words only; `"phrases"` returns empty with a note)
- **`Word`**: `{ word, roman?, pos?, meanings: { pos?, text }[], syl, tier: "high" | "med" | "low", kind? }`
- **`Group`**: `{ key, title, hint?, words: Word[] }`
  - For English and Indic `rel_rhy` / `ml`: grouped by syllable count (`bySyllables`).
  - For Indic `rel_nry`: grouped by `NEAR_KINDS` (`loose`, `cluster`, `slant`, `assonance`, `consonance`).

### 2. Indic Rhyme Engine (`public/js/indic.js`)

Loaded as a plain script in `index.html` and typed in `src/lib/rhymes.ts` via `window.RhymelexIndic`:

- **`ensureLoaded(lang)`**: Dynamically injects `./js/lexicon-${lang}-wikt.js` once when `hi` or `mr` is used.
- **`search(query, lang, mode)`**:
  - Accepts either Devanagari (`दिल`, `गाव`) or Romanized input (`zindagi`, `paani`).
  - Converts words to phoneme arrays (`parseDeva` / `parseRoman`) with **schwa deletion**:
    - Hindi drops final inherent `a` after consonant clusters.
    - Marathi preserves final `a` after consonant clusters (e.g., `युद्ध` → `yuddha`, `मित्र` → `mitra`).
  - Compares phoneme tails from the end (`commonSuffix`) and scores near rhymes into five buckets (`loose`, `cluster`, `slant`, `assonance`, `consonance`).
- **`syllables(ph)`**: Counts vowel phonemes to determine syllable count.

### 3. Lexicon Format (`public/js/lexicon-*.js`)

Hand-picked lexicons (`lexicon-hi.js`, `lexicon-mr.js`) always rank ahead of Wiktionary entries. Each entry is one pipe-delimited line:

```text
देवनागरी|roman|meaning|pos|category
```

- `pos` keys map via `POS_NAMES` in `src/lib/rhymes.ts` (`n`, `v`, `adj`, `adv`, `pron`, `conj`, `intj`, `post`, `num`, `part`, `u`).
- `category` is used by `mode === "ml"` (related concepts) to group thematically similar words.

### 4. Rebuilding Wiktionary Lexicons (`tools/build_lexicon.py`)

```bash
python3 tools/build_lexicon.py <cache_dir>
```

- Fetches `Category:Hindi_lemmas` and `Category:Marathi_lemmas` from English Wiktionary (50 pages per API request, cached locally in `<cache_dir>`).
- Extracts single Devanagari words with usable English definitions and generates common verb inflections (e.g., Hindi `जाता/जाती/जाते`, Marathi `जातो/जाती/जाणारा`).
- Ranks Hindi words using [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (`hi_full.txt`).
- Outputs `lexicon-hi-wikt.js` and `lexicon-mr-wikt.js`. *(Note: verify output directory inside `tools/build_lexicon.py` — `public/js/` is where Vite serves them from.)*

### 5. Styling & UI (`src/index.css` & `src/App.tsx`)

- **Theme tokens** (`@theme` in `src/index.css`): `--color-sage`, `--color-ink`, `--color-paper`, `--color-coral`, `--color-periwinkle`, `--color-butter`, `--color-mint`, `--color-sky`; fonts `Inter`, `Archivo`, `JetBrains Mono`, and `Noto Sans Devanagari`.
- **Card themes** (`CARD_THEMES` in `src/App.tsx`): Cycles through 6 high-contrast palettes across result groups.
- **Animations**: Powered by [`motion/react`](https://motion.dev) (`v15`), with UI primitives adapted from [Aceternity UI](https://ui.aceternity.com/components).

---

## Development

### Prerequisites
- Node.js 22+ (matches `.github/workflows/deploy.yml`)
- npm

### Commands

```bash
npm install         # Install dependencies
npm run dev         # Start Vite dev server
npm run typecheck   # Run TypeScript type checking (tsc -p .)
npm run build       # Build production bundle into dist/
npm run preview     # Preview the dist/ production build locally
```

---

## Deployment (GitHub Pages)

- **Workflow:** `.github/workflows/deploy.yml` triggers on every push to `main` (and via `workflow_dispatch`), builds `dist/`, and deploys using `actions/deploy-pages@v4`.
- **Base path:** `vite.config.ts` sets `base: "./"` so all assets resolve correctly under `/RHYMELEX/`.
- **Repository setting:** GitHub Pages **Source** must be set to **GitHub Actions** (`build_type: "workflow"`), not legacy branch deployment.

---

## Data & Attribution

- **English rhymes & definitions:** [Datamuse API](https://www.datamuse.com/api/)
- **Hindi & Marathi Wiktionary definitions:** [English Wiktionary](https://en.wiktionary.org/) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/))
- **Hindi word frequency ranking:** [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (MIT)

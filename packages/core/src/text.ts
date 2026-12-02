/** Pure text helpers (no Node imports; bundled by Remotion). */

export function normalizeTokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function tokenJaccard(a: string, b: string): number {
  const A = new Set(normalizeTokens(a));
  const B = new Set(normalizeTokens(b));
  if (A.size === 0 && B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

const BASE: Record<string, string> = {
  favour: "favor", favourite: "favorite", behaviour: "behavior", colour: "color", honour: "honor",
  neighbour: "neighbor", humour: "humor", labour: "labor", rumour: "rumor",
  realise: "realize", recognise: "recognize", organise: "organize", apologise: "apologize",
  analyse: "analyze", prioritise: "prioritize", socialise: "socialize", criticise: "criticize",
  emphasise: "emphasize", memorise: "memorize", sympathise: "sympathize", anthropomorphise: "anthropomorphize",
};

function build(): Record<string, string> {
  const m: Record<string, string> = {};
  for (const [uk, us] of Object.entries(BASE)) {
    m[uk] = us;
    if (uk.endsWith("ise")) {
      m[`${uk}s`] = `${us}s`;
      m[`${uk}d`] = `${us}d`;
      m[`${uk.slice(0, -1)}ing`] = `${us.slice(0, -1)}ing`;
      m[`${uk.slice(0, -3)}isation`] = `${us.slice(0, -3)}ization`;
    } else {
      m[`${uk}s`] = `${us}s`;
      if (uk.endsWith("our")) {
        m[`${uk}ed`] = `${us}ed`;
        m[`${uk}ing`] = `${us}ing`;
      }
    }
  }
  Object.assign(m, {
    maths: "math", centre: "center", centres: "centers", theatre: "theater", travelled: "traveled",
    travelling: "traveling", cancelled: "canceled", judgement: "judgment", programme: "program",
    grey: "gray", mum: "mom", practise: "practice", pavement: "sidewalk",
  });
  return m;
}

export const BRITISH_TO_US: Readonly<Record<string, string>> = build();

const WORD_RE = /[A-Za-z]+/g;

function matchCase(src: string, repl: string): string {
  if (src.length > 1 && src === src.toUpperCase()) return repl.toUpperCase();
  if (src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase()) return repl[0].toUpperCase() + repl.slice(1);
  return repl;
}

export function toUsSpelling(s: string): string {
  return s.replace(WORD_RE, (w) => {
    const r = BRITISH_TO_US[w.toLowerCase()];
    return r ? matchCase(w, r) : w;
  });
}

export function findBritishSpellings(s: string): string[] {
  const found = new Set<string>();
  for (const w of s.match(WORD_RE) ?? []) if (BRITISH_TO_US[w.toLowerCase()]) found.add(w.toLowerCase());
  return [...found];
}

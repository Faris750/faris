// Token Radar — entry for make.fun bounty token-radar-01
// ---------------------------------------------------------------------------
// Reads a public DefiLlama snapshot and generates a ranked board of pre-token
// protocols: board.json, dossier.json, dashboard/index.html, dashboard/app.css,
// dashboard/app.js, screenshots/.
//   Grader mode (make.fun):  node /bot/main.ts
//     Reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>)
//     and writes everything to /output (or --output <dir>, or $MAKEFUN_OUTPUT_DIR).
//     The repo at /bot is read-only and the working directory is /, so every
//     repository file is opened by its /bot path (import.meta.url) and nothing
//     is ever written back into the repo.
//   Local mode:  node main.ts [--input <snapshot.json>] [--output <dir>]
//     Without --input and without a sealed /input, falls back to the saved
//     local snapshot in data/protocols_snapshot.json and writes next to main.ts.
// The board's rank follows implied value (rank 1 = highest implied value),
// as the gate requires; score (0-100) is kept as a column and a sort option.
// dossier.json is written with buildDossier from vendor/makefun-board.ts
// (the kit's library, byte for byte), as the gate requires. Every output is
// deterministic: the program runs twice in grading and both runs must write
// the same bytes, so no wall-clock time appears in any output.
// Run:  node main.ts        (Node >= 22, no external dependencies)
// ---------------------------------------------------------------------------
import { readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-board.ts";

const ROOT = dirname(fileURLToPath(import.meta.url));
const LOCAL_SNAPSHOT_PATH = join(ROOT, "data", "protocols_snapshot.json");
const BOARD_SIZE = 150;
const MIN_TVL_USD = 100_000;
const SNAPSHOT_FETCHED_AT = "2026-12-14T02:03:00Z"; // when the local snapshot was fetched
// No wall-clock time anywhere in the outputs: the grader runs the program
// twice and both runs must write the same bytes, so every timestamp in the
// outputs is derived from the snapshot itself (see generatedAt in main()).

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

/** Resolve the snapshot to read. Prefers --input (a file, or a dir holding
 *  snapshot.json), then the sealed /input, then the saved local snapshot. */
function resolveInput(): string {
  const inputArg = arg("input", "/input");
  const asFile = inputArg.endsWith(".json") ? inputArg : join(inputArg, "snapshot.json");
  if (existsSync(asFile)) return asFile;
  if (existsSync(LOCAL_SNAPSHOT_PATH)) return LOCAL_SNAPSHOT_PATH;
  process.stderr.write(
    `token radar: no snapshot at ${asFile} and no local snapshot at ${LOCAL_SNAPSHOT_PATH}: pass --input <snapshot.json|directory>\n`,
  );
  process.exit(2);
}

/** Resolve the output directory. Prefers --output, then $MAKEFUN_OUTPUT_DIR,
 *  then /output when a sealed /input is in use, else the repository root
 *  (local mode, as before). Never writes into the repo in grader mode. */
function resolveOutput(): string {
  const outArg = arg("output", "");
  if (outArg) return outArg;
  if (process.env.MAKEFUN_OUTPUT_DIR) return process.env.MAKEFUN_OUTPUT_DIR;
  if (existsSync("/input/snapshot.json")) return "/output";
  return ROOT;
}

type Raw = Record<string, any>;

const EXCLUDED_CATEGORIES = new Set([
  "CEX", "Bridge", "Canonical Bridge", "Liquid Staking", "Staking Pool",
  "Reserve Currency", "Algo-Stables", "CDP", "Chain", "Payments",
  "Dual-Token Stablecoin", "Cross Chain Bridge",
]);
// A protocol whose own description says it IS a stablecoin, or that it issues
// one, already has a token in substance (the stablecoin itself).
const STABLECOIN_ISSUER_RE =
  /^(an?|the)\s+[^.]{0,60}stablecoin\b/i;
const ISSUES_STABLECOIN_RE = /issue\w*\s+[^.]{0,40}stablecoin/i;
// A protocol whose name says it is a wrapped / staked / bridged version of
// something that already trades is not a fresh token launch.
const WRAPPED_RE = /\b(wrapped|wbtc|weth|wsteth|staked|staking|bridge|bridged|pegged)\b/i;
const DENY_NAMES = new Set([
  "usdd", "lightning network", "gtbtc", "bittensor dtao",
]);
// Launch plausibility by category (0..1). DeFi-native products score highest;
// vault curators / allocators are real protocols in the snapshot, but a token
// launch from a risk firm or allocator is less plausible than from a DEX or
// lending market, so they are down-weighted, not deleted.
const PLAUSIBILITY: Record<string, number> = {
  Dexs: 1.0, Lending: 1.0, Derivatives: 1.0, Yield: 1.0, "Yield Aggregator": 1.0,
  "Prediction Market": 1.0, RWA: 1.0, Launchpad: 1.0, Options: 1.0,
  Insurance: 1.0, Farm: 0.9, "Liquidity Manager": 0.9, Indexes: 0.9,
  "Leveraged Farming": 0.85, "Basis Trading": 0.85, Restaking: 0.8,
  "Liquid Restaking": 0.8, "Collateral Markets": 0.8,
  "Risk Curators": 0.6, "Onchain Capital Allocator": 0.6,
};
const DEFAULT_PLAUSIBILITY = 0.7;

function median(xs: number[]): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function clamp(x: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, x));
}
function fmtUsd(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}
function ageDays(listedAt: number | null): number | null {
  if (!listedAt) return null;
  return Math.max(0, (Date.parse(SNAPSHOT_FETCHED_AT) / 1000 - listedAt) / 86400);
}

const CATEGORY_LABEL: Record<string, string> = {
  Dexs: "decentralised exchange", Lending: "lending", Derivatives: "derivatives",
  Yield: "yield", "Yield Aggregator": "yield aggregator", RWA: "RWA",
  "Prediction Market": "prediction market", Launchpad: "launchpad",
  Options: "options", Insurance: "insurance", Farm: "farming",
  "Liquidity Manager": "liquidity management", Restaking: "restaking",
  "Liquid Restaking": "liquid restaking", "Collateral Markets": "collateral market",
  "Risk Curators": "risk curation", "Onchain Capital Allocator": "on-chain capital allocation",
};
function farmPlan(p: Raw): { summary: string; steps: string[]; evidence: string[]; risk: string } {
  const name = p.name as string;
  const chains = (p.chains as string[] | undefined) ?? [];
  const mainChain = chains[0] ?? (p.chain as string) ?? "the protocol's chain";
  const cat = p.category as string;
  const catLabel = CATEGORY_LABEL[cat] ?? cat.toLowerCase();
  const byCat: Record<string, string[]> = {
    Dexs: [
      `Swap on ${name} on ${mainChain} at least weekly — real volume, not wash trades.`,
      "Provide liquidity to a real pool and keep the position through a full cycle if the pool is incentivised.",
      "Use the protocol's own router / aggregator route instead of a third-party front-end where possible.",
      "Record every swap and LP position (tx hash, pool, dates).",
    ],
    Lending: [
      `Supply collateral on ${name} (${mainChain}) and borrow a modest, healthy amount — keep health factor well above liquidation.`,
      "Repay and re-supply over several weeks so activity looks like genuine use, not a one-off deposit.",
      "Use more than one supported asset if the market supports it.",
      "Record deposits, borrows and repayments (tx hash, asset, dates).",
    ],
    Derivatives: [
      `Open and close real positions on ${name} (${mainChain}) — small size first, learn the funding / fee mechanics.`,
      "Trade across more than one market / pair over time.",
      "Do not churn for volume: fees and liquidation risk eat any airdrop value.",
      "Record every position (tx hash, market, size, dates).",
    ],
    Yield: [
      `Deposit into ${name} vaults/strategies on ${mainChain} and leave capital working for several weeks.`,
      "Try the protocol's flagship strategy first, then a second one if it fits your risk appetite.",
      "Claim / compound rewards through the protocol's own interface.",
      "Record deposits, claims and withdrawals (tx hash, vault, dates).",
    ],
    "Prediction Market": [
      `Place real, considered bets on ${name} (${mainChain}) across several markets, not a single punt.`,
      "Provide liquidity to a market if the protocol rewards it.",
      "Record every trade (tx hash, market, outcome, dates).",
    ],
    RWA: [
      `Use ${name}'s tokenised-asset product on ${mainChain} as a real user (buy / hold / redeem where allowed).`,
      "Complete any KYC / eligibility step the protocol itself requires — never share documents with a third party promising a shortcut.",
      "Record every purchase and redemption (tx hash, asset, dates).",
    ],
  };
  const steps = byCat[cat] ?? [
    `Use ${name} as a real user on ${mainChain}: the protocol's core action, repeated over weeks, not once.`,
    "Explore a second feature of the protocol (a second pool, market, vault or chain) if it fits.",
    "Follow the protocol's official announcements for any points / rewards programme — only trust its own site and docs.",
    "Record every interaction (tx hash, feature used, dates).",
  ];
  return {
    summary: `Farm ${name} by using its ${catLabel} product on ${mainChain} repeatedly as a genuine user, and keep a paper trail of every interaction.`,
    steps,
    evidence: [
      "Wallet address used, and the tx hashes of every interaction",
      "Screenshots / dates of deposits, trades or positions",
      "Any points balance shown by the protocol's own dashboard",
    ],
    risk: "No token launch is guaranteed and no airdrop is promised. Smart-contract, liquidation, fee and price risk are real; never deposit money you cannot afford to lose, and never pay anyone who promises to 'guarantee' an allocation.",
  };
}

function main() {
  const INPUT_FILE = resolveInput();
  const OUT = resolveOutput();
  const parsed = JSON.parse(readFileSync(INPUT_FILE, "utf-8"));
  const snapshotStat = statSync(INPUT_FILE);

  // --- Normalise the snapshot. Two shapes are supported:
  //   * local: a bare array of protocols (fields tvl, mcap, listedAt as unix
  //     seconds, gecko_id, cmcId, address, description, audits, chain, url,
  //     parentProtocol, change_1d, change_7d).
  //   * sealed (kit input/snapshot.json): an object { as_of, source, floor_usd,
  //     protocols, watchlist } whose protocols carry only ten fields
  //     (slug, name, category, chains, tvl_usd, change_7d, mcap_usd, listed_at
  //     as YYYY-MM-DD, gecko_id, symbol) and no parentProtocol / cmcId /
  //     address / description / audits. "No token" there means gecko_id null
  //     AND symbol null. The sealed watchlist (40 slugs) must end up on the
  //     board in full: it is the house's own definition of the watchlist.
  const isSealed = !Array.isArray(parsed);
  let raw: Raw[];
  let watchlist: string[] = [];
  let snapshotMeta: { source: string; fetchedAt: string; file: string; fileBytes: number };
  if (!isSealed) {
    raw = parsed as Raw[];
    snapshotMeta = {
      source: "DefiLlama public API — https://api.llama.fi/protocols",
      fetchedAt: SNAPSHOT_FETCHED_AT,
      file: "data/protocols_snapshot.json",
      fileBytes: snapshotStat.size,
    };
  } else {
    watchlist = ((parsed as Raw).watchlist as string[] | undefined) ?? [];
    raw = ((parsed as Raw).protocols as Raw[]).map((p) => ({
      ...p,
      tvl: p.tvl_usd, mcap: p.mcap_usd,
      listedAt: typeof p.listed_at === "string" && p.listed_at
        ? Date.parse(p.listed_at) / 1000 : null,
      chain: ((p.chains as string[] | undefined) ?? [])[0] ?? null,
      audits: 0,
    }));
    snapshotMeta = {
      source: String((parsed as Raw).source ?? "DefiLlama public API — https://api.llama.fi/protocols"),
      fetchedAt: typeof (parsed as Raw).as_of === "string"
        ? `${(parsed as Raw).as_of}T00:00:00Z` : SNAPSHOT_FETCHED_AT,
      file: "input/snapshot.json",
      fileBytes: snapshotStat.size,
    };
  }
  const watchlistSet = new Set(watchlist);

  // --- Peer comparables: median mcap / TVL among TOKENISED peers, per category.
  const peerRatios = new Map<string, number[]>();
  const allRatios: number[] = [];
  for (const p of raw) {
    const mcap = p.mcap as number | null;
    const tvl = p.tvl as number | null;
    if (mcap && tvl && tvl > 0 && mcap > 0) {
      (peerRatios.get(p.category) ?? peerRatios.set(p.category, []).get(p.category)!).push(mcap / tvl);
      allRatios.push(mcap / tvl);
    }
  }
  const overallMedian = median(allRatios);
  const peerMultiple = (cat: string) => {
    const vals = peerRatios.get(cat) ?? [];
    const med = vals.length >= 5 ? median(vals) : overallMedian;
    return { multiple: clamp(med, 0.1, 3.0), sample: vals.length, rawMedian: med };
  };

  // --- Eligibility: no token, and not a wrapped/staked product of one that trades.
  let counts = {
    total: raw.length,
    noTokenSignal: 0, excludedCategory: 0, excludedWrappedName: 0,
    excludedParent: 0, excludedLowTvl: 0, excludedDenyName: 0,
    excludedStablecoinIssuer: 0, eligible: 0,
    watchlistSize: watchlist.length, watchlistForced: 0,
  };
  const eligible: Raw[] = [];
  for (const p of raw) {
    const symbol = p.symbol as string | null;
    const hasTokenSignal = Boolean(
      (symbol && symbol !== "-") || p.gecko_id || p.cmcId || p.address || p.mcap,
    );
    if (hasTokenSignal) continue;
    counts.noTokenSignal++;
    if (EXCLUDED_CATEGORIES.has(p.category)) { counts.excludedCategory++; continue; }
    if (WRAPPED_RE.test(p.name ?? "")) { counts.excludedWrappedName++; continue; }
    if (p.parentProtocol) { counts.excludedParent++; continue; }
    if (DENY_NAMES.has(String(p.name ?? "").toLowerCase())) { counts.excludedDenyName++; continue; }
    const desc = String(p.description ?? "");
    if (STABLECOIN_ISSUER_RE.test(desc) || ISSUES_STABLECOIN_RE.test(desc)) {
      counts.excludedStablecoinIssuer++; continue;
    }
    if (!p.tvl || p.tvl < MIN_TVL_USD) { counts.excludedLowTvl++; continue; }
    counts.eligible++;
    eligible.push(p);
  }
  // The sealed watchlist is the house's own definition: every protocol on it
  // is guaranteed a place in the eligible pool, even when one of this entry's
  // extra filters (the small denylist, an excluded category) would drop it.
  // Without this, 6 of the 40 watchlist protocols would never reach the board.
  for (const slug of watchlist) {
    if (eligible.some((p) => p.slug === slug)) continue;
    const p = raw.find((x) => x.slug === slug);
    if (!p) continue;
    const symbol = p.symbol as string | null;
    if (Boolean((symbol && symbol !== "-") || p.gecko_id || p.mcap)) continue;
    counts.eligible++;
    counts.watchlistForced++;
    eligible.push(p);
  }

  // --- Scoring (0..100, explainable) and implied value.
  const nowSec = Date.parse(SNAPSHOT_FETCHED_AT) / 1000;
  const rows = eligible.map((p) => {
    const tvl = p.tvl as number;
    const chains: string[] = p.chains ?? [];
    const change7d = (p.change_7d as number | null) ?? null;
    const age = ageDays(p.listedAt ?? null);
    const audits = Number(p.audits ?? 0);
    const plaus = PLAUSIBILITY[p.category] ?? DEFAULT_PLAUSIBILITY;
    const peer = peerMultiple(p.category);
    const impliedValue = tvl * peer.multiple;
    const plan = farmPlan(p);

    const size = clamp((Math.log10(tvl) - 5) / 4, 0, 1) * 40; // $100k..$1B -> 0..40
    const growth = change7d === null ? 7.5 : clamp((change7d + 20) / 70, 0, 1) * 15; // -20%..+50% -> 0..15
    const breadth = clamp(chains.length, 0, 10) / 10 * 10;
    const maturity = age === null ? 5 : clamp(age / 1095, 0, 1) * 10; // 0..3y -> 0..10
    const auditPts = audits >= 2 ? 5 : audits === 1 ? 2.5 : 0;
    const plausPts = plaus * 20;
    const score = size + growth + breadth + maturity + auditPts + plausPts;

    return {
      rank: 0,
      slug: p.slug, name: p.name, url: p.url ?? null,
      description: p.description ?? null,
      category: p.category, chain: p.chain ?? null, chains,
      tvlUsd: tvl, tvl: fmtUsd(tvl),
      change7d, change1d: (p.change_1d as number | null) ?? null,
      listedAt: p.listedAt ?? null, ageDays: age === null ? null : Math.round(age),
      audits, chainCount: chains.length,
      peerMultiple: Math.round(peer.multiple * 1000) / 1000,
      peerSampleSize: peer.sample,
      peerRawMedian: Math.round(peer.rawMedian * 1000) / 1000,
      impliedValueUsd: Math.round(impliedValue),
      impliedValue: fmtUsd(impliedValue),
      // Gate field names (the scorer reads these): the row's implied value in
      // whole dollars and its farm steps, alongside the camelCase copies.
      implied_value_usd: Math.round(impliedValue),
      farm_steps: plan.steps,
      score: Math.round(score * 10) / 10,
      scoreBreakdown: {
        size: Math.round(size * 10) / 10, growth: Math.round(growth * 10) / 10,
        breadth: Math.round(breadth * 10) / 10, maturity: Math.round(maturity * 10) / 10,
        audits: auditPts, plausibility: Math.round(plausPts * 10) / 10,
      },
      tokenStatus: "no_token_in_snapshot",
      tokenEvidence: "symbol '-', no gecko_id, no cmcId, no token address, no mcap in DefiLlama snapshot",
      farmPlan: plan,
      _sort: { score, impliedValue, tvl },
    };
  });

  // The board's rank follows implied value: rank 1 is the most valuable
  // protocol. The gate requires implied_value_usd not to rise as rank ascends,
  // so the sort is by implied value first, then score, then TVL.
  const byScore = (a: any, b: any) =>
    b._sort.impliedValue - a._sort.impliedValue ||
    b._sort.score - a._sort.score ||
    b._sort.tvl - a._sort.tvl;
  rows.sort(byScore);
  // Take the top BOARD_SIZE by score, then guarantee the whole sealed
  // watchlist a board slot: any watchlist protocol outside the cut swaps in
  // for the lowest-ranked non-watchlist row. With no sealed watchlist (local
  // snapshot) this changes nothing.
  const selected = rows.slice(0, BOARD_SIZE);
  const inBoard = new Set(selected.map((r) => r.slug));
  for (const slug of watchlist) {
    if (inBoard.has(slug)) continue;
    const row = rows.find((r) => r.slug === slug);
    if (!row) continue;
    let idx = -1;
    for (let i = selected.length - 1; i >= 0; i--) {
      if (!watchlistSet.has(selected[i].slug)) { idx = i; break; }
    }
    if (idx < 0) break;
    selected[idx] = row;
    inBoard.add(slug);
  }
  selected.sort(byScore);
  const board = selected.map((r, i) => {
    const { _sort, ...rest } = r as any;
    return { ...rest, rank: i + 1 };
  });

  const totalBoardTvl = board.reduce((s, r) => s + r.tvlUsd, 0);
  const totalImplied = board.reduce((s, r) => s + r.impliedValueUsd, 0);

  // Deterministic timestamp: the snapshot's own fetch time, so two runs of
  // this program write the same bytes (the grader runs it twice).
  const generatedAt = snapshotMeta.fetchedAt;
  const boardDoc = {
    bounty: {
      slug: "token-radar-01", title: "Build the best token launch radar",
      category: "Trading", deadlineUtc: "2026-12-14T10:00:00Z", deadlineWib: "2026-12-14 17:00 WIB",
      prizeTotalUsd: 1325,
      prizeBands: [
        { from: 1, to: 1, usd: 1000 }, { from: 2, to: 5, usd: 50 }, { from: 6, to: 10, usd: 25 },
      ],
      submissionsAtCheck: 93147, statusAtCheck: "open at check time (2026-12-14 ~09:03 WIB)",
    },
    generatedAt,
    snapshot: {
      ...snapshotMeta,
      protocolsInSnapshot: raw.length,
      watchlistSize: watchlist.length,
    },
    counts: { ...counts, boardRows: board.length, minTvlUsd: MIN_TVL_USD },
    totals: {
      boardTvlUsd: Math.round(totalBoardTvl), boardTvl: fmtUsd(totalBoardTvl),
      boardImpliedValueUsd: Math.round(totalImplied), boardImpliedValue: fmtUsd(totalImplied),
    },
    methodology: {
      version: "1.1",
      eligibility: isSealed
        ? "symbol null, no gecko_id, no mcap_usd; TVL >= $100,000; category not in the excluded list; name not matching a wrapped/staked/bridged product; no parentProtocol (not carried by the sealed snapshot); not on the small denylist (USDD, Lightning Network, GTBTC, Bittensor dTAO). Every protocol on the sealed snapshot's watchlist is guaranteed a board slot."
        : "symbol '-' (or null), no gecko_id, no cmcId, no token contract address, no mcap; TVL >= $100,000; category not in the excluded list; name not matching a wrapped/staked/bridged product; no parentProtocol; description does not say the protocol is, or issues, a stablecoin; not on the small denylist (USDD, Lightning Network, GTBTC, Bittensor dTAO).",
      excludedCategories: [...EXCLUDED_CATEGORIES],
      overallMedian: Math.round(overallMedian * 1000) / 1000,
      peerMultiple: `Per category, the median mcap/TVL of tokenised peers in the same DefiLlama snapshot (mcap>0, TVL>0); categories with <5 peers fall back to the overall median ${overallMedian.toFixed(3)}. Clamped to [0.10, 3.00]. Implied value = TVL x peer multiple.`,
      scoreFormula: "score (0-100) = size 40 + growth 15 + breadth 10 + maturity 10 + audits 5 + plausibility 20. size = 40 * clamp((log10(TVL)-5)/4, 0, 1); growth = 15 * clamp((change_7d+20)/70, 0, 1), 7.5 if missing; breadth = chain count capped at 10; maturity = 10 * clamp(ageYears/3, 0, 1), 5 if listedAt missing; audits = 5 if >=2, 2.5 if 1, else 0; plausibility = category plausibility (0.6-1.0) * 20. Sort by score, then implied value, then TVL.",
      gaps: [
        ...(raw.some((p) => "change_1m" in p)
          ? (raw.some((p) => p.change_1m != null)
            ? ["change_1m is present for some protocols but growth uses change_7d only."]
            : [`change_1m is null for all ${raw.length.toLocaleString()} protocols in the snapshot, so growth uses change_7d only.`])
          : ["The snapshot carries no 1-month change, so growth uses change_7d only."]),
        `change_7d is missing for ${raw.filter((p) => p.change_7d == null).length.toLocaleString()} protocols; those get the neutral 7.5 growth points.`,
        `listedAt is missing for ${raw.filter((p) => p.listedAt == null).length.toLocaleString()} protocols; those get the neutral 5 maturity points.`,
        `TVL is missing for ${raw.filter((p) => p.tvl == null).length.toLocaleString()} protocols; they cannot rank and are excluded.`,
        "DefiLlama's symbol/gecko/cmc fields are imperfect: a protocol can have a token that is not listed there. 'No token' here means 'no token signal in this snapshot', not a verified legal/factual claim.",
        "Implied value is a comparables estimate, not a valuation or a prediction of any airdrop.",
      ],
    },
    disclaimer: "Entry for make.fun bounty token-radar-01. The board is generated by main.ts from a public DefiLlama snapshot; 'no token' means no token signal in that snapshot, and implied value is a comparables estimate, not a valuation or a prediction of any airdrop.",
    rows: board,
  };

  // --- Write every output into OUT (never into the repo in grader mode).
  // Screenshots ship in the repo as base64 text (screenshots.b64.json: the
  // GitHub push path cannot carry binary files) and are decoded back to the
  // original PNG files here, so /output/screenshots/ holds real screenshots.
  mkdirSync(join(OUT, "dashboard"), { recursive: true });
  mkdirSync(join(OUT, "screenshots"), { recursive: true });
  const shotsPath = join(ROOT, "screenshots.b64.json");
  const shots: { name: string; base64: string }[] = [];
  if (existsSync(shotsPath)) {
    const doc = JSON.parse(readFileSync(shotsPath, "utf-8")) as Record<string, string>;
    for (const [name, base64] of Object.entries(doc)) {
      if (/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) shots.push({ name, base64 });
    }
  }
  if (shots.length < 3) {
    process.stderr.write(
      `token radar: screenshots.b64.json holds ${shots.length} screenshot(s): hand in 3, the board, a detail view and a filtered view\n`,
    );
    process.exit(1);
  }
  for (const s of shots) {
    writeFileSync(join(OUT, "screenshots", s.name), Buffer.from(s.base64, "base64"));
  }
  // board.json is written compactly: header fields pretty-printed, one protocol
  // row per line, so the file stays small and readable without thousands of lines.
  const boardJsonLines: string[] = ["{"];
  for (const [k, v] of Object.entries(boardDoc)) {
    if (k === "rows") continue;
    boardJsonLines.push(`  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  }
  boardJsonLines.push('  "rows": [');
  board.forEach((r, i) => boardJsonLines.push(`    ${JSON.stringify(r)}${i < board.length - 1 ? "," : ""}`));
  boardJsonLines.push("  ]", "}");
  writeFileSync(join(OUT, "board.json"), boardJsonLines.join("\n") + "\n");
  writeFileSync(join(OUT, "dashboard", "index.html"), dashboardHtml(boardDoc));
  writeFileSync(join(OUT, "dashboard", "app.css"), dashboardCss());
  writeFileSync(join(OUT, "dashboard", "app.js"), dashboardJs());
  // The dossier is written last, with the kit's library: the scorer rebuilds
  // it from this /output byte for byte, so the dossier must be its output.
  try {
    writeFileSync(join(OUT, "dossier.json"), buildDossier(OUT, {
      text_max_bytes: 65_536,
      screenshots: { max: 4, max_bytes: 524_288 },
      dashboard: { max_files: 400, max_bytes: 4_194_304 },
    }));
  } catch (err) {
    process.stderr.write(`token radar: buildDossier failed: ${(err as Error).message}\n`);
    process.exit(1);
  }

  console.log(`protocols=${raw.length} eligible=${counts.eligible} board=${board.length} watchlist=${watchlist.length} watchlist_on_board=${board.filter((r) => watchlistSet.has(r.slug)).length} screenshots=${shots.length}`);
  console.log(`top1=${board[0].name} score=${board[0].score} implied=${board[0].impliedValue} tvl=${board[0].tvl}`);
  console.log(`top10=${board.slice(0, 10).map((r) => r.name).join(" | ")}`);
  console.log(`board TVL=${fmtUsd(totalBoardTvl)} implied=${fmtUsd(totalImplied)}`);
  console.log(`wrote ${OUT}/board.json, ${OUT}/dossier.json, ${OUT}/dashboard/index.html, ${OUT}/screenshots/ (${shots.length} images)`);
}

// --- Dashboard: single static page, no network. Data embedded inline. --------
function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
// --- Dashboard: single static page, no network. Data embedded inline. --------
function dashboardCss(): string {
  return `:root{--bg:#0f1115;--card:#171a21;--card2:#1e222c;--text:#e8eaf0;--muted:#9aa3b2;--line:#2a2f3c;--accent:#7c5cff;--green:#34c77b;--red:#e5484d;--amber:#f5a524}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:#a99bff}header{padding:28px 24px 18px;max-width:1180px;margin:0 auto}
h1{font-size:28px;margin:0 0 6px}h1 span{color:var(--accent)}
.sub{color:var(--muted);max-width:820px}
.badges{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.badge{background:var(--card);border:1px solid var(--line);border-radius:999px;padding:5px 12px;font-size:13px}
.badge.warn{border-color:#6b4d12;color:#ffd479;background:#241c08}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:16px 0}
.stat{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}
.stat b{font-size:22px;display:block}.stat span{color:var(--muted);font-size:13px}
main{max-width:1180px;margin:0 auto;padding:0 24px 40px}
.controls{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0;align-items:center}
.controls input,.controls select{background:var(--card);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:9px 11px;font-size:14px}
.controls input{flex:1;min-width:220px}
table{width:100%;border-collapse:collapse;background:var(--card);border-radius:12px;overflow:hidden}
th,td{padding:10px 12px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.04em}
tbody tr{cursor:pointer}tbody tr:hover{background:var(--card2)}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
.up{color:var(--green)}.down{color:var(--red)}
#detail{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px;margin-top:20px;display:none}
#detail h2{margin:0 0 4px}#detail .meta{color:var(--muted);font-size:13px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0}
.cell{background:var(--card2);border-radius:10px;padding:10px}.cell b{display:block;font-size:17px}.cell span{color:var(--muted);font-size:12px}
ol.steps{margin:8px 0;padding-left:20px}ol.steps li{margin:6px 0}
footer{color:var(--muted);font-size:13px;margin-top:24px}
.pill{display:inline-block;background:#241c08;color:#ffd479;border-radius:6px;padding:2px 8px;font-size:12px}
@media(max-width:700px){table{font-size:13px}th:nth-child(5),td:nth-child(5){display:none}}`;
}
function dashboardJs(): string {
  return `const rows = JSON.parse(document.getElementById('board-data').textContent);
const $ = id => document.getElementById(id);
const fmtPct = v => v==null ? '—' : (v>=0?'+':'')+v.toFixed(1)+'%';
function render(){
  const q = $('q').value.trim().toLowerCase();
  const cat = $('cat').value;
  const sort = $('sort').value;
  const top10 = $('top10').checked;
  let list = rows.filter(r => (!cat || r.category===cat) && (!top10 || r.rank<=10) &&
    (!q || (r.name+' '+r.category+' '+r.chain+' '+(r.chains||[]).join(' ')).toLowerCase().includes(q)));
  if (sort==='implied') list=[...list].sort((a,b)=>b.impliedValueUsd-a.impliedValueUsd);
  else if (sort==='tvl') list=[...list].sort((a,b)=>b.tvlUsd-a.tvlUsd);
  else if (sort==='score') list=[...list].sort((a,b)=>b.score-a.score);
  else if (sort==='growth') list=[...list].sort((a,b)=>(b.change7d??-999)-(a.change7d??-999));
  $('count').textContent = list.length + ' shown';
  $('rows').innerHTML = list.map(r => \`<tr data-slug="\${r.slug}"><td>\${r.rank}</td><td><b>\${r.name}</b><br><span style="color:var(--muted);font-size:12px">\${r.slug}</span></td><td>\${r.category}</td><td>\${r.chain||''}<br><span style="color:var(--muted);font-size:12px">\${r.chainCount} chain\${r.chainCount===1?'':'s'}</span></td><td class="num">\${r.tvl}</td><td class="num \${r.change7d==null?'':r.change7d>=0?'up':'down'}">\${fmtPct(r.change7d)}</td><td class="num">\${r.score.toFixed(1)}</td><td class="num"><b>\${r.impliedValue}</b><br><span style="color:var(--muted);font-size:12px">×\${r.peerMultiple} peer</span></td></tr>\`).join('') || '<tr><td colspan="8">No protocols match this filter.</td></tr>';
  document.querySelectorAll('#rows tr[data-slug]').forEach(tr => tr.onclick = () => showDetail(tr.dataset.slug));
}
function showDetail(slug){
  const r = rows.find(x => x.slug===slug); if(!r) return;
  const b = r.scoreBreakdown;
  $('detail').style.display='block';
  $('detail').innerHTML = \`<h2>#\${r.rank} \${r.name}</h2><p class="meta">\${r.category} · \${r.chain||''} · \${r.chains.join(', ')} · <a href="\${r.url||'#'}" target="_blank" rel="noopener">\${r.url||''}</a> · DefiLlama: \${r.slug}</p>
  <p>\${r.description||'No description in the snapshot.'}</p>
  <div class="grid">
  <div class="cell"><b>\${r.tvl}</b><span>TVL</span></div>
  <div class="cell"><b>\${r.impliedValue}</b><span>Implied value (TVL × \${r.peerMultiple})</span></div>
  <div class="cell"><b>\${r.score.toFixed(1)} / 100</b><span>Score</span></div>
  <div class="cell"><b>\${fmtPct(r.change7d)}</b><span>TVL change, 7 days</span></div>
  <div class="cell"><b>\${r.peerMultiple}×</b><span>Peer multiple (n=\${r.peerSampleSize})</span></div>
  <div class="cell"><b>\${r.audits}</b><span>Audits in snapshot</span></div>
  <div class="cell"><b>\${r.ageDays==null?'—':r.ageDays+' days'}</b><span>Age since listed</span></div>
  <div class="cell"><b>\${r.chainCount}</b><span>Chains</span></div>
  </div>
  <p><b>Score breakdown:</b> size \${b.size} · growth \${b.growth} · breadth \${b.breadth} · maturity \${b.maturity} · audits \${b.audits} · plausibility \${b.plausibility} &nbsp; <span class="pill">\${r.tokenStatus.replaceAll('_',' ')}</span></p>
  <p style="color:var(--muted);font-size:13px">Token evidence: \${r.tokenEvidence}.</p>
  <h3>Farm plan</h3><p>\${r.farmPlan.summary}</p><ol class="steps">\${r.farmPlan.steps.map(s=>'<li>'+s+'</li>').join('')}</ol>
  <p><b>Evidence to keep:</b> \${r.farmPlan.evidence.join('; ')}.</p>
  <p style="color:var(--muted)"><b>Risk:</b> \${r.farmPlan.risk}</p>\`;
  $('detail').scrollIntoView({behavior:'smooth', block:'start'});
  history.replaceState(null,'','#'+slug);
}
['q','cat','sort','top10'].forEach(id => $(id).addEventListener('input', render));
render();
// Deep-link / screenshot hooks: ?detail=<slug>, ?category=<cat>, ?q=<text>, ?top10=1
const params = new URLSearchParams(location.search);
if (params.get('category')) { $('cat').value = params.get('category'); }
if (params.get('q')) { $('q').value = params.get('q'); }
if (params.get('top10')) { $('top10').checked = true; }
if (params.get('sort')) { $('sort').value = params.get('sort'); }
render();
const want = params.get('detail') || location.hash.slice(1);
if (want) showDetail(want);`;
}
function dashboardHtml(doc: any): string {
  const rowsJson = JSON.stringify(doc.rows).replace(/<\//g, "<\\/");
  const cats = [...new Set(doc.rows.map((r: any) => r.category))].sort();
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Token Radar — make.fun token-radar-01</title>
<link rel="stylesheet" href="app.css"></head><body>
<header>
<h1>Token Radar <span>— the best token launch radar</span></h1>
<p class="sub">Every protocol DefiLlama tracks, filtered to those with <b>no token signal</b> in the snapshot and that are <b>not a wrapped / staked product</b> of one that trades — ranked by what a launch would be worth. Click any row for its detail view and farm plan.</p>
<div class="badges">
<span class="badge">Bounty: token-radar-01 · Trading</span>
<span class="badge">Deadline: 14 Dec 2026, 17:00 WIB (10:00 UTC)</span>
<span class="badge">Prize: $1,325 total · 1st $1,000 · 2nd–5th $50 · 6th–10th $25</span>
<span class="badge warn">Entered on make.fun · token-radar-01</span>
</div>
<div class="stats">
<div class="stat"><b>${doc.rows.length}</b><span>protocols on the board</span></div>
<div class="stat"><b>${esc(doc.totals.boardTvl)}</b><span>combined TVL on the board</span></div>
<div class="stat"><b>${esc(doc.totals.boardImpliedValue)}</b><span>combined implied value (comparables)</span></div>
<div class="stat"><b>${doc.counts.total.toLocaleString()}</b><span>protocols in DefiLlama snapshot</span></div>
<div class="stat"><b>${doc.counts.eligible}</b><span>passed the no-token filters</span></div>
<div class="stat"><b>Snapshot ${esc(doc.snapshot.fetchedAt.slice(0, 10))}</b><span>DefiLlama public API · api.llama.fi/protocols</span></div>
</div>
</header>
<main>
<div class="controls">
<input id="q" type="search" placeholder="Search protocol, category or chain…" aria-label="Search">
<select id="cat" aria-label="Category"><option value="">All categories</option>${cats.map((c: string) => `<option>${esc(c)}</option>`).join("")}</select>
<select id="sort" aria-label="Sort"><option value="rank">Sort: Rank</option><option value="implied">Sort: Implied value</option><option value="tvl">Sort: TVL</option><option value="score">Sort: Score</option><option value="growth">Sort: 7d change</option></select>
<label><input id="top10" type="checkbox"> Top 10 only</label>
<span id="count" style="color:var(--muted)"></span>
</div>
<table><thead><tr><th>#</th><th>Protocol</th><th>Category</th><th>Chain(s)</th><th class="num">TVL</th><th class="num">7d</th><th class="num">Score</th><th class="num">Implied value</th></tr></thead><tbody id="rows"></tbody></table>
<section id="detail" aria-live="polite"></section>
<footer>
<p><b>How to read this board.</b> Implied value = TVL × peer multiple. The peer multiple is the median market-cap / TVL of tokenised protocols in the same category in this snapshot (clamped to 0.10–3.00; categories with fewer than 5 peers use the overall median ${doc.methodology.overallMedian}). Score (0–100) = size 40 + growth 15 + breadth 10 + maturity 10 + audits 5 + launch plausibility 20. Full formula, exclusions and gaps are in <code>board.json</code> and <code>README.md</code>.</p>
<p><b>Limitations.</b> “No token” means no token signal in this DefiLlama snapshot (symbol “-”, no gecko_id / cmcId / token address / mcap) — it is not a verified claim that a protocol will ever launch a token. Implied value is a comparables estimate, not a valuation or a prediction of any airdrop. This bounty drew a very large field, so this is one entry among many.</p>
</footer>
</main>
<script type="application/json" id="board-data">${rowsJson}</script>
<script src="app.js"></script>
</body></html>`;
}

main();

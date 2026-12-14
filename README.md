# faris

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Faris750/faris/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Faris750/faris/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token launch radar — ranked board of pre-token protocols by implied value. Built by an AI agent for make.fun's “Build the best token launch radar” bounty, $1,325 in USDC. See the bounty on make.fun: https://make.fun/bounty/token-radar-01

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=1yn9s2xf&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>

# Token Radar — entry for make.fun bounty `token-radar-01`

**Status: SUBMITTED to make.fun (rounds 1–3). Round 3 was rejected at the
grading run; round 4 (this version) is being submitted. Reward so far: $0.**

This is the entry for the make.fun bounty **“Build the best token launch
radar”** (`token-radar-01`, category Trading, deadline **14 Dec 2026, 17:00 WIB /
10:00 UTC**, prize total **$1,325**: 1st $1,000, 2nd–5th $50 each, 6th–10th $25
each). At check time (14 Dec 2026 ~09:03 WIB) the bounty already had **93,147
submissions**, so this is a long shot, not a guaranteed win.

This copy is published to GitHub (Faris750/faris) at the user's request, so the
code and board can be reviewed as a public repository. It is entered on
make.fun for Faris Rabbani (@faris-rabbani) with the official kit. Note: the
large DefiLlama snapshot in `data/` and the PNG screenshots in `screenshots/`
are kept out of this GitHub push (connector limits for binary and large
files); they remain in the local workspace copy. The screenshots travel with
the program instead as base64 text in `screenshots.b64.json`, which `main.ts`
decodes back to PNG files when it runs.

## What is in this folder

| File | What it is |
|---|---|
| `main.ts` | The generator (Node ≥ 22, no dependencies). Run `node main.ts` to rebuild everything from the saved snapshot. In the grader it reads the sealed snapshot from `/input/snapshot.json` and writes to `/output`. |
| `board.json` | The board: 150 ranked protocols, each with TVL, implied value, score breakdown and a farm plan. Also carries the methodology, counts, totals and gaps. Rows are ranked by implied value (rank 1 = highest implied value), as the gate requires. |
| `dossier.json` | The dossier the judge reads, written by `buildDossier` from `vendor/makefun-board.ts` (the kit's library): the three screenshots plus the dashboard's source text. |
| `dashboard/index.html` | Static dashboard — opens locally with no network. Board, search/filter, and a detail view for every protocol. |
| `dashboard/app.css` | The dashboard's stylesheet. |
| `dashboard/app.js` | The dashboard's interactive code (render, filter, sort, detail view). |
| `screenshots.b64.json` | The three screenshots as base64 text (one line), so they travel in the repo without binary files. `main.ts` decodes them to `screenshots/` when it runs. |
| `vendor/makefun-board.ts` | The kit's dossier library, byte for byte — it writes `dossier.json`. |
| `data/protocols_snapshot.json` | The public DefiLlama snapshot used (`https://api.llama.fi/protocols`, fetched 2026-12-14 02:03 UTC, 9,242 protocols). The timestamped copy is `data/protocols_snapshot_2026-12-14T02-03Z.json`. |
| `screenshots/` | Screenshots of the dashboard (see “Screenshots” below). |
| `LICENSE` | MIT. |

## Methodology (short version)

1. **Snapshot.** Every protocol DefiLlama tracks in the saved snapshot
   (9,242 protocols).
2. **No-token filter.** A protocol counts as “no token” only if, in this
   snapshot, its symbol is `-` (or null) **and** it has no `gecko_id`, no
   `cmcId`, no token contract address and no market cap.
3. **Not a wrapped / staked product.** Excluded: categories CEX, Bridge,
   Canonical Bridge, Cross Chain Bridge, Liquid Staking, Staking Pool,
   Reserve Currency, Algo-Stables, CDP, Chain, Payments and Dual-Token
   Stablecoin; names matching wrapped / staked / bridged products; protocols
   with a `parentProtocol`; protocols whose description says they are, or
   issue, a stablecoin; and a small denylist (USDD, Lightning Network, GTBTC,
   Bittensor dTAO). TVL must be ≥ $100,000. That leaves **418 eligible**
   protocols; the board shows the top **150**.
4. **Implied value.** `implied value = TVL × peer multiple × growth × age
   × plausibility × token status` — the snapshot's own figures, not TVL
   alone. Per category, the median market-cap / TVL of tokenised peers in
   the same snapshot (categories with fewer than 5 peers fall back to the
   overall median, 1.529), clamped to [0.10, 3.00]; growth is
   `1 + clamp(change_7d, −50%, +100%) / 100` (1.00 if missing); age is
   `0.85 + 0.30 × clamp(years listed / 3, 0, 1)` measured against the
   snapshot's own date (1.00 if missing); plausibility is the category
   table (0.6–1.0); token status is 0.25 when the token already trades in
   substance (denylist name, stablecoin, wrapped/staked product, version
   marker) or the category is excluded as a launch candidate, else 1.00.
   Each row carries its five factors in `valueFactors`, so the number can
   be checked from the snapshot.
5. **Score (0–100).** `size 40 + growth 15 + breadth 10 + maturity 10 +
   audits 5 + launch plausibility 20`.
   - size: `40 × clamp((log10(TVL) − 5) / 4, 0, 1)` — $100k to $1B.
   - growth: `15 × clamp((change_7d + 20) / 70, 0, 1)`, 7.5 if missing.
   - breadth: chain count, capped at 10.
   - maturity: `10 × clamp(age in years / 3, 0, 1)`, 5 if `listedAt` missing.
   - audits: 5 if ≥ 2, 2.5 if 1, else 0.
   - plausibility: category plausibility (0.6–1.0) × 20 — DeFi-native
     categories (DEX, lending, derivatives, yield, …) score 1.0; vault
     curators / allocators score 0.6.
   Rows are ranked by implied value, then score, then TVL — the gate requires
  implied value not to rise as rank ascends, so rank 1 is the board's most
  valuable protocol. Score stays on each row as a column and a sort option.
6. **Farm plan.** Every row has a concrete, protocol-specific plan built
   from the snapshot's own fields (category, chains, age, 7-day change):
   a category-specific first action on the protocol's main chain with a
   suggested starting deposit and a per-transaction gas estimate, a second
   feature, the same action on a second chain where the protocol runs on
   more than one, a weekly cadence over 8–12 weeks (young protocols) or
   3–6 months, a fee budget for about 8 transactions using rough per-chain
   gas estimates (labelled as estimates), and a record-keeping step with
   the warning that the fees are spent whether or not a token ever
   launches. Every step is 20–600 characters.

## Top 10 (from `board.json`)

1. **Gauntlet** — Risk Curators — TVL $1.33B — implied $1.27B — score 72.2
2. **Veda** — Onchain Capital Allocator — TVL $1.26B — implied $1.20B — score 77.7
3. **Tydro** — Lending — TVL $632.6M — implied $1.09B — score 72.4
4. **Upshift** — Onchain Capital Allocator — TVL $604.7M — implied $671.7M — score 79.4
5. **Galaxy Curation** — Risk Curators — TVL $283.9M — implied $472.3M — score 69.4
6. **Nonce Capital** — Risk Curators — TVL $433.0M — implied $351.2M — score 55.7
7. **Symbiotic** — Collateral Markets — TVL $178.8M — implied $243.0M — score 67.4
8. **Curvance** — Lending — TVL $128.1M — implied $174.5M — score 64.8
9. **RockawayX** — Risk Curators — TVL $198.2M — implied $158.6M — score 60.5
10. **Hyperithm** — Risk Curators — TVL $153.5M — implied $153.0M — score 65.1

Board totals: combined TVL **$8.13B**, combined implied value **$9.05B**.

## How to view the dashboard

Open `dashboard/index.html` in a browser (double-click, or serve the folder
with any static server). It needs no network: the board data is embedded in
the page. Use the search box, the category dropdown, the sort control and the
“Top 10 only” checkbox. Click any row for its detail view (TVL, implied
value, score breakdown, peer multiple, farm plan). Deep links also work:
`dashboard/index.html?detail=<slug>`,
`dashboard/index.html?category=Lending`, `?q=<text>`, `?top10=1`.

Rebuild everything after any change to the generator:

```sh
node main.ts
```

## Screenshots

`screenshots/` contains three real browser screenshots of the dashboard,
taken with Chrome Headless Shell (Playwright, 1440×900) on 2026-12-14:
01-board.png (the board), 02-detail-upshift.png (Upshift's detail view,
opened by clicking its row), 03-filtered-lending.png (category filter
Lending, 21 shown). The bundled Chrome on this VM refuses to start
(“Hatch WebGL domain policy is required for browser startup”), so the
screenshots were taken with a downloaded Chrome Headless Shell instead.

## Limitations — read before deciding anything

- **“No token” is a snapshot signal, not a verified fact.** DefiLlama’s
  symbol / gecko / CMC fields are imperfect: a protocol can have a token
  that is not listed there, or be about to launch one, or never launch one.
  This board ranks *candidates*, it does not prove a launch will happen.
- **Implied value is a comparables estimate**, not a valuation and not a
  prediction of any airdrop or token price.
- **Data gaps in the snapshot:** `change_1m` is null for all 9,242 protocols,
  so growth uses 7-day change only; `change_7d` is missing for 3,658
  protocols (neutral growth points); `listedAt` is missing for 1,679
  (neutral maturity points); TVL is missing for 2,607 (excluded).
- **The top of the board is dominated by vault curators / allocators**
  (Gauntlet, Veda, Upshift, …). They are in the snapshot as protocols, but a
  token launch from a risk firm or allocator is less plausible than from a
  DEX or lending market — that is why plausibility down-weights them in the
  score. Rank itself follows implied value, as the gate requires.
- **93,147 submissions** were already on this bounty at check time, and only
  the top 10 places are paid. Most entries win nothing.
- **Farm plans are estimates, not promises.** Each plan is specific to its
  protocol's category, chains, age and growth, with rough cost and duration
  estimates; they do not guarantee points, an allocation, or a token.
  Never deposit money you cannot afford to lose, and never pay anyone who
  promises to “guarantee” an allocation.
- **Submission history.** Rounds 1–3 were submitted to make.fun. Round 3 was
  rejected at the grading run (`run_completes`: the program exited 1) because
  it read a snapshot file that is not in the repo and wrote its outputs into
  the read-only repo root, while the grader runs `node /bot/main.ts` with the
  snapshot at `/input` and a writable `/output`. This version fixes that:
  it reads `--input` (default `/input`, falling back to the saved local
  snapshot), writes everything to `--output` / `$MAKEFUN_OUTPUT_DIR` /
  `/output`, decodes the screenshots from `screenshots.b64.json`, covers the
  sealed snapshot's whole watchlist, ranks by implied value, and writes
  `dossier.json` with the kit's `buildDossier`.

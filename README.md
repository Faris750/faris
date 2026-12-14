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

# Token Radar — local prototype for make.fun bounty `token-radar-01`

**Status: ON GITHUB, NOT YET SUBMITTED TO make.fun. Reward so far: $0.**

This is a prototype entry for the make.fun bounty **“Build the best token launch
radar”** (`token-radar-01`, category Trading, deadline **14 Dec 2026, 17:00 WIB /
10:00 UTC**, prize total **$1,325**: 1st $1,000, 2nd–5th $50 each, 6th–10th $25
each). At check time (14 Dec 2026 ~09:03 WIB) the bounty already had **93,147
submissions**, so this is a long shot, not a guaranteed win.

This copy is published to GitHub (Faris750/faris) at the user's request, so the
code and board can be reviewed as a public repository. It has NOT been submitted
to make.fun: no wallet or keypair was created, and no make.fun kit was
downloaded, installed or run. The user (Faris Rabbani, @faris-rabbani) reviews
this prototype first and decides separately whether to submit anything at all.
Note: the large DefiLlama snapshot in `data/` and the Pillow-render screenshots
in `screenshots/` are kept out of this GitHub push (connector limits for binary
and large files); they remain in the local workspace copy.

## What is in this folder

| File | What it is |
|---|---|
| `main.ts` | The generator (Node ≥ 22, no dependencies). Run `node main.ts` to rebuild everything from the saved snapshot. |
| `board.json` | The board: 150 ranked protocols, each with TVL, implied value, score breakdown and a farm plan. |
| `dossier.json` | Methodology, ranking formula, data source, counts, top 10, gaps. |
| `dashboard/index.html` | Static dashboard — opens locally with no network. Board, search/filter, and a detail view for every protocol. |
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
4. **Implied value.** Per category, the median market-cap / TVL of tokenised
   peers in the same snapshot (categories with fewer than 5 peers fall back to
   the overall median, 1.529), clamped to [0.10, 3.00].
   `implied value = TVL × peer multiple`.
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
   Rows are sorted by score, then implied value, then TVL.
6. **Farm plan.** Every row has a category-specific plan: what to actually do
   on that protocol as a genuine user, what evidence to keep, and the risk
   warning that no launch or airdrop is guaranteed.

## Top 10 (from `board.json`)

1. **Upshift** — Onchain Capital Allocator — TVL $604.7M — implied $912.8M — score 79.4
2. **Veda** — Onchain Capital Allocator — TVL $1.26B — implied $1.91B — score 77.7
3. **Tydro** — Lending (Ink) — TVL $632.6M — implied $905.3M — score 72.4
4. **Gauntlet** — Risk Curators — TVL $1.33B — implied $2.04B — score 72.2
5. **Ember** — RWA — TVL $105.7M — implied $106.3M — score 71.5
6. **Noon** — Yield — TVL $38.6M — implied $41.9M — score 70.7
7. **Re7 Labs** — Risk Curators — TVL $70.6M — implied $107.9M — score 70.7
8. **Lagoon** — Onchain Capital Allocator — TVL $150.3M — implied $226.9M — score 70.4
9. **Galaxy Curation** — Risk Curators — TVL $283.9M — implied $434.2M — score 69.4
10. **Shift DeFi** — Yield — TVL $103.0M — implied $111.9M — score 69.1

Board totals: combined TVL **$7.91B**, combined implied value **$11.46B**.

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
  (Upshift, Veda, Gauntlet, …). They are in the snapshot as protocols, but a
  token launch from a risk firm or allocator is less plausible than from a
  DEX or lending market — that is why plausibility down-weights them, and
  why the score, not raw TVL, decides the order.
- **93,147 submissions** were already on this bounty at check time, and only
  the top 10 places are paid. Most entries win nothing.
- **Farm plans are generic by category.** They tell you what genuine use
  looks like; they do not guarantee points, an allocation, or a token.
  Never deposit money you cannot afford to lose, and never pay anyone who
  promises to “guarantee” an allocation.
- **This prototype is not a submission.** Submitting would need, separately:
  a public GitHub repo, the session transcripts the bounty requires, a
  linked Solana wallet, and the user’s explicit approval — none of which
  this prototype does.

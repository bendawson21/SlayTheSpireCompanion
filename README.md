# Slay the Spire: The Board Game — Companion App

A hybrid **card-aware + mid-combat drop-in** tabletop companion web app (PWA) designed for a single shared **iPad** running 2-player **Ironclad + Silent** games of *Slay the Spire: The Board Game* (Contention Games).

Strictly implements the **board game** rules (**Rules v2.27** — never video-game rules).

## Key Features
- **Strict Board Game Math & Tokens:**
  - Energy resets to `3` (max `6`), Player Block max `20`, Strength max `8`, Weak/Vulnerable max `3`, Global Poison pool max `30` (triggers at End of Player Turn, bypasses Block, never ticks down), Shivs max `5` (persistent tokens, separate `1⚔` attacks).
  - Strength added **before** Vulnerable 2× doubling; **Weak vs. Vulnerable cancel out completely** (both consume 1 token).
  - Distinct handling for **Hit (`⚔`)** vs. blockable non-Hit damage (*Burn*, *Enraged*, *Sharp Hide*) vs. Block-bypassing **Lose X HP** (*Poison*, *Offering*).
- **1d6 Die Roll Hub:** Tap the rolled die face (or roll digitally) to highlight matching **Die Relics** and calculate all **Die-Enemy** intents automatically.
- **Hybrid Card-Aware + Quick Controls:** Play cards directly from each player's deck with live calculated damage previews, OR use Quick Hit / Quick Block / direct `+/-` stat overrides at any time.
- **Mid-Combat Drop-In:** Start a fight physically on the table and transfer the state mid-combat (Round #, HP, Block, Tokens, Enemy Cube Track slot) whenever it gets complex.
- **Transparent End-of-Turn & Enemy-Turn Math Preview:** Review exact Poison ticks (including lethal kills before Enemy Turn), enemy row order (highest row → lowest row, `acts last`, Boss last), and *The Guardian* Mode Shift before applying.
- **Full Undo / Redo + Auto-Save:** Every action is undoable and auto-saved to `localStorage`.

## Local Development

```bash
npm install
npm test        # Runs pure TypeScript rules engine & catalog unit tests
npm run dev     # Starts local Vite dev server
npm run build   # Type-checks and builds static bundle in dist/
```

## Deploying to iPad via GitHub Pages (Free, No App Store)

1. Push this repository to GitHub (`main` branch).
2. Go to **Repository Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The included [deploy.yml](.github/workflows/deploy.yml) workflow automatically tests, builds, and publishes the app.
4. Open the GitHub Pages URL in **iPad Safari**, tap **Share → Add to Home Screen** to launch full-screen offline as a PWA.

## Documentation
- [Rules Specification (Rules v2.27)](docs/rules-specification.md)
- [Architecture & MVP Plan](docs/architecture-and-catalog-plan.md)
- Official Rulebook PDF (Contention Games): https://contentiongames.com/_images/STS_KS_Rulebook.pdf

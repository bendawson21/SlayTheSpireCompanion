# Architecture, Data Model & MVP Plan

## 1. Platform & Hosting Strategy
- **Target Device:** Single shared **iPad** (landscape layout, operated by one tracker).
- **Tech Stack:** TypeScript + React + Vite + Tailwind CSS + Vitest (unit testing for the rules engine).
- **Deployment:** **GitHub Pages** as an installable **Progressive Web App (PWA)** — 100% static (no backend needed), works offline once cached, persists active run & combat state automatically in `localStorage`, and installs via Safari *"Add to Home Screen"* for a full-screen app experience.

---

## 2. Clean 3-Layer Architecture

```text
src/
├── engine/          # Pure TypeScript rules engine (ZERO React/DOM imports)
│   ├── types.ts     # CombatState, PlayerState, EnemyInstance, CardDef, RelicDef, EventLog
│   ├── math.ts      # Hit vs. Damage vs. Lose HP, Strength, Weak/Vuln cancellation, Block
│   ├── turn.ts      # Turn sequence state machine (Start -> Play -> End -> Enemy -> Next)
│   ├── effects.ts   # Card/Relic/Potion/Enemy action resolver + trigger hooks
│   ├── history.ts   # Immutable command log for instant Undo / Redo
│   └── __tests__/   # Exhaustive unit tests against official rulebook Rules v2.27
├── data/            # Board-game-accurate entity catalogs (strictly non-video-game)
│   ├── ironclad.ts  # Starter + Reward + Rare cards (base + upgraded)
│   ├── silent.ts    # Starter + Reward + Rare cards (base + upgraded)
│   ├── enemies/
│   │   └── act1.ts  # 1st Encounters, Act 1 Encounters, Summons, Elites, Bosses
│   ├── relics.ts    # Relics & Boss Relics (especially Die-triggered & passive triggers)
│   └── potions.ts   # Potions
└── ui/              # iPad-first touch interface
    ├── CombatBoard  # 2-row battlefield + Boss area + Die Roll Hub
    ├── CardDrawer   # Fast card-aware play panel (filtered to player's deck) + Shiv bar
    ├── QuickActions # Hybrid fast manual Attack / Block / Token controls
    ├── DropInSetup  # "Mid-Combat Drop-In" state transfer wizard
    └── TurnResolver # Transparent End-of-Turn & Enemy Turn step-by-step math preview
```

---

## 3. Hybrid Gameplay Modes (Addressing Table Friction)

To keep simple turns fast and complex turns effortless:

1. **Card-Aware Play (Low Friction)**
   - Each player (Ironclad & Silent) has their current deck list configured (starts with Starter Deck; easy "+ Add / Upgrade / Remove Card" between fights).
   - Tap a card (e.g., **Bash**, **Twin Strike**, **Deadly Poison**, **Blade Dance**) → tap target enemy or row → the app automatically deducts Energy, calculates all Strength/Weak/Vulnerable/Block math, applies tokens, and fires active Power/Relic triggers (*Enraged*, *Sharp Hide*, *Feel No Pain*, *Accuracy*, *Noxious Fumes*, etc.).
   - Persistent **Shiv Tray** for Silent (tap a Shiv → tap target → handles Strength/Accuracy/Weak/Vulnerable per Shiv, plus overflow prompt when at 5).

2. **Mid-Combat Drop-In Mode**
   - Started a fight physically on the table and suddenly hit Turn 3 with 4 enemies, Poison, Vulnerable, Weak, and Powers everywhere?
   - Tap **"Drop In Mid-Combat"**:
     1. Pick the active enemies (or Elite/Boss + Summons) into Row 1 / Row 2.
     2. Dial in current HP, Block, Tokens, Enemy Cube Track slot, and active Powers/Relics.
     3. Tap **"Resume Here"** — the engine picks up mid-combat immediately with full automation from that exact turn forward.

3. **Quick Action & Direct Override Always Available**
   - Every HP, Energy, Block, Strength, Weak, Vulnerable, Poison, and Shiv counter can be tapped directly to `+1 / -1` if a weird Event, Colorless card, or edge case happens.
   - Quick manual **"Deal X⚔ × N"** / **"Gain X🛡"** buttons for when you just want the combat math without selecting a card.
   - **Full Undo / Redo Stack** so accidental taps or *"wait, let me play Neutralize first"* take one tap to rewind.

---

## 4. MVP Content Scope (Ironclad + Silent + Act 1)

From the board game card compendium, our initial catalog targets:

- **Ironclad:** 3 starter card types (`Strike`, `Defend`, `Bash`) + 43 common/uncommon reward cards + 15 rare cards (both base & upgraded sides).
- **Silent:** 4 starter card types (`Strike`, `Defend`, `Neutralize`, `Survivor`) + 44 common/uncommon reward cards + 15 rare cards (both base & upgraded sides).
- **Act 1 Combat Encounters:**
  - 4× **1st Encounters**
  - 12× **Act 1 Encounters** + Act 1 **Summons** (e.g., Jaw Worm, Cultist, Red/Green Louse, Acid/Spike/Small/Large Slimes, Fungi Beast, Looter, Slavers, Gremlins)
  - 3× **Act 1 Elites** (*Gremlin Nob*, *Lagavulin*, *Sentries*)
  - 3× **Act 1 Bosses** (*The Guardian*, *Hexaghost*, *Slime Boss*)
- **Relics & Potions:** High-impact combat relics (especially **Die-triggered relics**, Start-of-Combat/Turn, End-of-Turn, and Attack/Block modifiers) + 21 Potions.

---

## 5. Implementation Sequence

1. **Step 1 (Done):** Official Rulebook (`v2.27`) Rules Specification & Architecture Blueprint.
2. **Step 2 (Next):** Scaffold TypeScript + Vite + Vitest project and build + thoroughly unit-test the **Core Rules Engine** (`math.ts`, `turn.ts`, `effects.ts`, `history.ts`).
3. **Step 3:** Transcribe & verify the **Board Game Card / Relic / Act 1 Enemy Data** (starting with Starter Decks + Core Act 1 Encounters/Elites/Bosses, then expanding the full Ironclad & Silent reward pools).
4. **Step 4:** Build the **iPad-First Landscape UI** (Combat Board, Die Roll Hub, Card Drawer + Quick Actions, End-Turn & Enemy-Turn Math Preview, and Mid-Combat Drop-In).
5. **Step 5:** Add PWA manifest/offline caching + GitHub Pages deployment workflow so you can open it directly on your iPad and playtest at the table!

# Slay the Spire: The Board Game — Combat & Rules Specification

> **Primary Reference:** Official Contention Games Rulebook (**Rules v2.27**)  
> Direct PDF for manual cross-reference: https://contentiongames.com/_images/STS_KS_Rulebook.pdf  
> Official Companion App page: https://contentiongames.com/sts-app/  
> Board Game Card Compendium (for visual verification): https://rustywolf.github.io/sts/

This document codifies the **board game** rules strictly (never video-game rules) as the source of truth for our hard-coded TypeScript rules engine.

---

## 1. Critical Differences: Board Game vs. Video Game

To prevent video-game assumptions from leaking into the engine, every rule below is enforced strictly per the board game rulebook:

| Mechanic | Video Game (DO NOT USE) | Board Game (ENFORCE THIS) |
|---|---|---|
| **Scale** | ~70–80 HP, Strike = 6 | Ironclad **10 HP**, Silent **9 HP**, Strike = **1** |
| **Energy Cap** | Effectively unbounded | **Max 6 Energy** (resets to **3** at Start of Turn) |
| **Block Cap** | 999 | **Max 20** for players; enemies use tokens |
| **Strength** | Unbounded | **Max 8** for players; +1 per Hit (`⚔`) |
| **Vulnerable** | +50% damage, ticks down 1/turn | **Double damage (2×)** per Hit (`⚔`); **max 3**; does **NOT** expire at end of round; consumes **1 token** after an attack resolves |
| **Weak** | -25% damage, ticks down 1/turn | **-1 damage** per Hit (`⚔`); **max 3**; does **NOT** expire at end of round; consumes **1 token** after an attack resolves |
| **Weak vs. Vulnerable** | Both multiply (0.75 × 1.5) | **Cancel each other out completely** (unaffected by both); remove 1 Weak from attacker and 1 Vulnerable from affected target(s) |
| **Poison** | Start of enemy turn, decreases by 1 | **End of Player Turn** (in player-chosen order); **NEVER decreases** until enemy dies; **max 30 global pool** across all enemies |
| **Shivs** | 0-cost Exhaust Attack cards | **Tokens (max 5)**, NOT cards! Persist across turns until used or end of combat; each Shiv is a separate `1⚔` Attack |
| **Summons on Summoner Death** | Minions flee | **Summons do NOT flee** — must be defeated |
| **Daze** | Goes to discard pile | Placed on **top of draw pile**; Unplayable, **Ethereal** (returns to Daze deck when Exhausted) |
| **Burn / Slimed** | Separate status cards (Burn = 2 dmg) | Shared dual-mode **Status** card placed on **top of discard pile**; **Burn** = End of turn take **1** blockable damage; **Slimed** = Cost 1 Energy, **Exhaust** |

---

## 2. Combat Round State Machine

Combat consists of repeating **Combat Rounds** (**Player Turn** → **Enemy Turn**) until all enemies are dead/left (Victory) or any player reaches 0 HP (Defeat).

### Phase A: Player Turn (Shared & Simultaneous)

1. **Start of Turn**
   1. **Reset:** Each player sets **Energy = 3** and **Block = 0** (unless modified by a Power/Relic such as *Barricade*, *Calipers*, or *Ice Cream*).
   2. **Draw:** Each player draws **5 cards** (no maximum hand size).
      - *Empty Draw Pile:* Shuffle discard pile into new draw pile. If a card currently being played caused the draw, that card stays set aside during the shuffle and enters the new discard pile on cleanup.
   3. **Roll the Die:** Roll **1d6 once** for the entire round.
      - Any die-altering abilities (e.g., *Gambling Chip*, *Toolbox*/*The Abacus* if applicable) **must be used now** before resolving other Start-of-Turn abilities.
      - This single die result governs **all** Die Relic triggers and **all** Enemy Die Actions for the entire round.
   4. **Start-of-Turn Abilities** *(resolved in any order the players choose)*:
      - Abilities with **"Start of turn"** or **"Start of round"** text.
      - Abilities with **"Start of combat"** text *(Round 1 only)*.
      - **Die Relic abilities** matching the rolled die face.
      - *(Also "Start of next round" triggers from Bosses, e.g., The Guardian mode transitions.)*

2. **Play Phase**
   - Players may act in **any order**, interleaving cards, potions, Shivs, and once-per-combat abilities freely.
   - **Card Play Lifecycle:**
     1. **Pay:** Pay printed Energy cost (for `X`-cost cards, spend any amount of Energy including `0`).
     2. **Choose:** Choose targets and decisions.
     3. **Being Played:** Card is temporarily neither in hand nor in discard pile.
     4. **Resolve:** Execute printed effects **top to bottom**. Any triggered abilities caused by playing the card wait until **after** the card finishes resolving all of its text.
     5. **Cleanup:**
        - Normal Attack/Skill → Discard pile.
        - Power → Stays face-up in Power Area until end of combat.
        - Exhaust → Exhaust pile (except **Daze** and **Status** cards return to their supply decks).
   - **Playing Copies** *(e.g., Double Tap, Burst, Attack/Skill Potion, Necronomicon)*:
     - Copies resolve **first** (before the original), cost **0 Energy**, and use the **same value of X** as the original.
     - Each copy is treated as a separate card (can pick different targets, triggers Weak/Vulnerable/single-use bonuses separately).
     - Copies **cannot** be copied.
     - A card can only be copied by **one** copy-effect; additional stacked copy-effects wait for the next valid card.
     - While copies resolve, the original is neither in hand nor in discard pile; after the original resolves, it goes to cleanup.

3. **End of Turn** *(Strictly refers to the end of the Player Turn — never the Enemy Turn)*
   1. **End-of-Turn Abilities** *(resolved in any order the players choose)*:
      - **Poison:** Each enemy with Poison tokens **loses 1 HP per Poison token** (ignores Block). If this kills an enemy, it dies immediately and will NOT act during the Enemy Turn!
      - **Burn:** If in hand, player takes **1 damage** (can be blocked).
      - **Ethereal:** If in hand, card Exhausts. *(FAQ: If exhausting an Ethereal card triggers Dark Embrace and draws a card, ignore that drawn card's End-of-Turn and Ethereal abilities this turn, and do NOT discard it during the Discard step.)*
      - **Powers / Relics** with "End of turn" triggers (e.g., *Metallicize*, *Combust*, *Orichalcum*, *Stone Calendar*).
   2. **Discard:** Discard all remaining non-Retained cards in hand in any order.

---

### Phase B: Enemy Turn

1. **Remove Enemy Block:** All enemies lose all leftover Block tokens.
2. **Enemy Actions:**
   - Order: **Highest row down to lowest row**, **left to right** within each row.
   - Enemies with **"acts last"** act after other enemies.
   - **Bosses always act last** (unless specified otherwise).
   - Each living enemy executes **one action** per its behavior pattern (see Section 5).
   - Enemies target the player in their row; actions with `💥` target **all players** (note: enemy Block `🛡` and Strength `💪` icons ALWAYS apply to the enemy, never to players).
3. **Move Cube Actions:**
   - For each enemy using a Cube Action track, slide its cube down 1 slot.
   - When sliding past the bottom slot, wrap to the **topmost RED cube slot** (Gray slots are never repeated).
4. **Next Round:** Return to Phase A (Player Turn).

---

### Phase C: End of Combat

Triggers **immediately** the moment all enemies are dead or have left combat (unless an enemy's **"On death"** ability summons another enemy).

1. **End of Combat Abilities** trigger (e.g., Ironclad's *Burning Blood*: Heal 1 HP; *Meat on the Bone*).
2. **Rewards:** In normal encounters, each player gains rewards from the enemy in the row they ended combat in; in Elite/Boss fights, all players gain the Elite/Boss rewards.
3. **Reset Deck:** Return Powers, discard pile, and exhaust pile to deck; remove all **Status** (`🟢`/`🔥`) and **Daze** (`🌀`) cards back to supply decks.
4. **Reset Player Board:** Reset Block and Energy; clear all combat tokens (Vulnerable, Weak, Strength, Shivs, etc.) except Gold.
5. **Clear Enemies:** Return Encounter/Elite cards to bottom of decks, Summons to Summons deck.
6. **Switch Rows:** Players may freely swap rows before the next combat room.

---

## 3. Damage Types, Combat Math & Token Rules

### Three Distinct Ways HP Changes

| Type | Affected by Strength / Weak / Vulnerable? | Blocked by Block (`🛡`)? | Examples |
|---|---|---|---|
| **Hit (`⚔`)** | **YES** | **YES** | Strike, Bash, Twin Strike, Shiv, Enemy attacks |
| **"Damage" (no `⚔`)** | **NO** | **YES** | Burn (`Take 1 damage`), Flame Barrier, Thorns, Gremlin Nob *Enraged*, Guardian *Sharp Hide*, Combust enemy damage |
| **"Lose X HP"** | **NO** | **NO** (bypasses Block!) | **Poison**, Offering, Bloodletting, Combust self HP loss |

### Exact Hit (`⚔`) Damage Formula

For a single Attack card / Shiv / Enemy action dealing $N$ hits of base damage $B$ each (e.g., Twin Strike: $N = 2, B = 1$):

1. **Per-hit flat bonuses** (applied **before** doubling):
   - $\text{Modified} = B + (\text{Attacker Strength} \times \text{StrengthMultiplier}) + \text{FlatPerHitBonuses}$
   - *(Standard `StrengthMultiplier = 1`; e.g., Heavy Blade overrides this to `+3` per Strength.)*
2. **Weak vs. Vulnerable Check** *(evaluated per target)*:
   - **Case 1 — Attacker has Weak AND Target has Vulnerable:**
     - **They cancel out!** $\text{FinalHit} = \max(0, \text{Modified})$.
     - Flag `consumeAttackerWeak = true` and `consumeTargetVuln = true`.
   - **Case 2 — Attacker has Weak ONLY:**
     - $\text{FinalHit} = \max(0, \text{Modified} - 1)$ per hit.
     - Flag `consumeAttackerWeak = true`.
   - **Case 3 — Target has Vulnerable ONLY:**
     - $\text{FinalHit} = \max(0, \text{Modified} \times 2)$ per hit.
     - Flag `consumeTargetVuln = true`.
   - **Case 4 — Neither:**
     - $\text{FinalHit} = \max(0, \text{Modified})$.
3. **Apply Hits:**
   - Apply all $N$ hits to the target (each hit subtracts from Target Block first, remainder reduces Target HP).
   - *(Note: For multi-hit attacks against *Buffer*, each hit causing HP loss triggers Buffer separately.)*
4. **Consume Tokens AFTER the entire Attack / Multi-hit / AoE action completes:**
   - If `consumeAttackerWeak`, remove **1 Weak** token from the attacker (only **1** total even for multi-hit or AoE attacks!).
   - For each affected target where `consumeTargetVuln`, remove **1 Vulnerable** token from that target (only **1** per target even for multi-hit attacks!).

> **AoE + Weak + Mixed Vulnerable Edge Case:**  
> Suppose a Weak Ironclad plays *Cleave* (`💥 2⚔`) on a row with Enemy A (Vulnerable) and Enemy B (not Vulnerable):
> - Enemy A: Weak & Vulnerable cancel → takes `2` damage, loses 1 Vulnerable.
> - Enemy B: Weak applies → takes `2 - 1 = 1` damage.
> - After Cleave finishes: Ironclad loses **1 Weak** total.

### Token Limits & Supply Rules

| Token | Limit | Persistence | Notes |
|---|---|---|---|
| **Energy** | Max **6** per player | Resets to **3** at Start of Player Turn | X-cost can spend 0–6 |
| **Block (`🛡`)** | Max **20** per player | Cleared at Start of Owner's Turn | Enemy Block cleared at Start of Enemy Turn |
| **Strength (`💪`)** | Max **8** per player | Persists until end of combat | Enemies can also gain Strength |
| **Vulnerable (`💔`)** | Max **3** per unit | Persists until consumed by an attack | Removed 1 per Attack / Enemy action |
| **Weak (`🍃`)** | Max **3** per unit | Persists until consumed by attacking | Removed 1 per Attack / Enemy action |
| **Poison (`☠`)** | Max **30** **combined** across all enemies | Persists until enemy dies | End of Player Turn: enemy loses 1 HP per Poison |
| **Shivs (`🗡`)** | Max **5** (shared if cross-class) | Persists until used or end of combat | Each Shiv is a separate `1⚔` Attack. If at cap (5) when gaining a Shiv, player may deal Shiv damage immediately or skip. |

- **Running Out of Tokens (FAQ):** If a token cap or supply is reached, any excess token gain is ignored (except Shivs' immediate-attack overflow rule).

---

## 4. Targeting & Row Rules

- **Player Rows:** In 2-player co-op, there are **2 rows** (Row 1 and Row 2).
- **Normal Encounters:** 1 Encounter card per player's row. Any Summons are placed in the same row to the right of the summoner.
- **Elites:** Placed in the **bottom row**. If the Elite has Summons, Summons go in each player's row with the Elite to their right.
- **Bosses:** Treated as being in **ALL rows simultaneously**. Placed to the right of the board, with any Summons in player rows closer to the board.
- **Player Targeting:**
  - Single-target effects: Can target **any enemy in any row** (or the Boss).
  - **Area of Effect (`💥`) / "any row":** Targets **all enemies in one chosen row**, AND **always affects the Boss** (if present).
  - **"ALL Enemies":** Targets **every enemy in every row** AND the Boss.
- **Enemy Targeting:**
  - Standard enemy action: Targets the **player in that enemy's row**.
  - Enemy **`💥` action**: Targets **all players** (except enemy Block/Strength always go to the enemy).

---

## 5. Enemy Behavior Patterns & Modes

1. **Single Action:** Performs the same listed action every Enemy Turn (e.g., *Cultist*: `1⚔ 1💪`).
2. **Die Action:** Performs the action matching the single **1d6** rolled at the Start of the Player Turn (e.g., *Fungi Beast*: `1–2: 2⚔`, `3–4: 1⚔ 1💪`, `5–6: 2💪`).
3. **Cube Action:**
   - Starts with cube on the **top slot**.
   - Performs the action next to the cube during Enemy Actions.
   - Slides down 1 slot during Move Cube Actions.
   - Wraps from bottom slot to the **topmost RED slot** (skipping **Gray** one-time slots).
4. **Modes** *(e.g., The Guardian)*:
   - Enemy only uses actions & special abilities of its active Mode.
   - When switching Modes, move the cube to the **first slot** of the new Mode.
5. **Special Abilities (Yellow Text):** Always active unless conditional/triggered (e.g., *Spore Cloud: On death*, *Enraged: active starting Turn 2*, *Curl Up: first time Louse takes damage, gains Block*, *Mode Shift*, *Sharp Hide*).

---

## 6. Focus Characters (MVP)

### The Ironclad
- **Max / Starting HP:** **10**
- **Starting Ability (*Burning Blood*):** `End of combat: Heal 1 HP.`
- **Starter Deck (10 cards):**
  - 5× **Strike** (1 Energy, Attack: `1⚔`)
  - 4× **Defend** (1 Energy, Skill: `1🛡`)
  - 1× **Bash** (2 Energy, Attack: `2⚔`, apply `1💔` Vulnerable)
- **Core Mechanics:** Strength scaling (max 8), Exhaust synergies (*Feel No Pain*, *Dark Embrace*, *True Grit*, *Fiend Fire*, etc.), Self-damage / HP loss (*Offering*, *Combust*, *Rupture*), Block retention (*Barricade*, *Entrench*).

### The Silent
- **Max / Starting HP:** **9**
- **Starting Ability (*Ring of the Snake*):** `Start of combat: Draw 2 cards.`
- **Starter Deck (12 cards):**
  - 5× **Strike** (1 Energy, Attack: `1⚔`)
  - 5× **Defend** (1 Energy, Skill: `1🛡`)
  - 1× **Neutralize** (0 Energy, Attack: `1⚔`, apply `1🍃` Weak) *(to verify upgraded values against compendium)*
  - 1× **Survivor** (1 Energy, Skill: `2🛡`, Discard 1 card) *(to verify upgraded values against compendium)*
- **Core Mechanics:** Poison stacking (max 30 global, End-of-Turn HP loss, never ticks down), Shiv tokens (max 5, persistent, separate `1⚔` attacks), Discard synergies, Weak control.

---

## 7. Key Edge Cases & Rulings (FAQ)

- **Golden Rule:** Whenever a card's text contradicts the general rules, the card text takes precedence.
- **No Card Memory:** Once a card leaves your hand, it forgets temporary cost changes or Retain status (though static self-cost modifiers like *Streamline* still evaluate in discard).
- **"Starter Strike" vs. "Containing Strike":** *Starter Strike* = Strike from starter deck only; *contains Strike* = any card with "Strike" in its name (e.g., *Pommel Strike*, *Twin Strike*, *Wild Strike*, *Perfected Strike*, *Sneaky Strike*, *Swift Strike*).
- **Corpse Explosion:** Playing *Corpse Explosion* twice on the same enemy still triggers its on-death effect only **once**.
- **Unplayable cards played by effects** (*Havoc*, *Mayhem*, *Distilled Chaos*): Unplayable cards (or restricted cards like *Clash*) have no effect and are discarded (note: *Slimed* played by *Havoc*/*Mayhem*/*Distilled Chaos* IS Exhausted!).
- **Trigger Timing:** Abilities triggered by playing a card (e.g., *Enraged*, *Sharp Hide*, *Feel No Pain*, *After Image*, *Juggernaut*) take effect **after** the card finishes resolving all of its text.

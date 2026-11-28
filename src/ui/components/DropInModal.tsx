import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Crown,
  Dices,
  Search,
  Skull,
  SlidersHorizontal,
  Swords,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { ACT1_ENCOUNTER_PRESETS, ACT1_ENEMIES, FULL_CATALOG } from '../../data/index.ts';
import { createCombat, type EnemySpawnInput } from '../../engine/combat.ts';
import type { CombatState, DieFace, EnemyDefinition, EnemyLocation, PlayerState } from '../../engine/types.ts';
import { getEnemyArt } from '../art.ts';

interface DropInModalProps {
  currentAct?: 1 | 2 | 3;
  currentPlayers: PlayerState[];
  onClose: () => void;
  onStartCombat: (newState: CombatState, label: string) => void;
}

interface PlacedEnemyCard {
  uid: string;
  defId: string;
  location: EnemyLocation;
  hp: number;
  block: number;
  poison: number;
  vulnerable: number;
  weak: number;
  strength: number;
  cubeIndex: number;
}

type RoomMode = 'encounter' | 'elite' | 'boss';
type FilterCategory = 'all' | 'first_encounter' | 'encounter' | 'summon' | 'elite' | 'boss';

const ACT1_BOSS_IDS = ['the_guardian', 'hexaghost', 'slime_boss'] as const;

function getEnemyHpForCount(def: EnemyDefinition, playerCount: number): number {
  return typeof def.hp === 'number' ? def.hp : def.hp[Math.min(3, Math.max(0, playerCount - 1))]!;
}

function getBehaviorBadge(def: EnemyDefinition): string {
  switch (def.behavior.kind) {
    case 'die':
      return '🎲 Die';
    case 'cube':
      return '🟥 Cube';
    case 'modes':
      return '⇄ Modes';
    case 'single':
      return '1× Fixed';
  }
}

export function DropInModal({ currentAct = 1, currentPlayers, onClose, onStartCombat }: DropInModalProps) {
  const [tab, setTab] = useState<'builder' | 'presets'>('builder');
  const [roomMode, setRoomMode] = useState<RoomMode>('encounter');
  const [midCombatMode, setMidCombatMode] = useState(false);
  const [keepPlayerHp, setKeepPlayerHp] = useState(true);
  const [round, setRound] = useState(2);
  const [dieRoll, setDieRoll] = useState<DieFace | null>(null);

  const [category, setCategory] = useState<FilterCategory>('all');
  const [search, setSearch] = useState('');

  // Editable player row order & optional mid-combat stats
  const [playerDrafts, setPlayerDrafts] = useState(() =>
    currentPlayers
      .slice()
      .sort((a, b) => a.row - b.row)
      .map((p) => ({
        ...p,
        hp: Math.max(1, p.hp),
        block: 0,
        energy: 3,
        strength: 0,
        weak: 0,
        vulnerable: 0,
        shivs: 0,
      })),
  );

  // Start with an empty board so the player places the exact cards they drew!
  const [placedEnemies, setPlacedEnemies] = useState<PlacedEnemyCard[]>([]);

  const switchRoomMode = (nextMode: RoomMode) => {
    setRoomMode(nextMode);
    setCategory('all');
    // Remove any Boss cards if switching away from Boss Room
    if (nextMode !== 'boss') {
      setPlacedEnemies((prev) => prev.filter((e) => e.location !== 'boss'));
    }
  };

  const swapPlayerRows = () => {
    setPlayerDrafts((prev) => {
      if (prev.length < 2) return prev;
      const swapped = [...prev];
      const first = { ...swapped[0]!, row: 1 };
      const second = { ...swapped[1]!, row: 0 };
      swapped[0] = second;
      swapped[1] = first;
      return swapped;
    });
  };

  const addEnemyToLocation = (defId: string, location: EnemyLocation) => {
    const def = ACT1_ENEMIES[defId];
    if (!def) return;
    const hp = getEnemyHpForCount(def, playerDrafts.length);
    setPlacedEnemies((prev) => {
      // Only 1 Boss in Boss Area at a time (replace previous if swapping)
      const base = location === 'boss' ? prev.filter((e) => e.location !== 'boss') : prev;
      return [
        ...base,
        {
          uid: `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          defId,
          location,
          hp,
          block: 0,
          poison: 0,
          vulnerable: 0,
          weak: 0,
          strength: 0,
          cubeIndex: 0,
        },
      ];
    });
  };

  const revealRandomBoss = () => {
    const randomId = ACT1_BOSS_IDS[Math.floor(Math.random() * ACT1_BOSS_IDS.length)]!;
    addEnemyToLocation(randomId, 'boss');
  };

  const removePlacedEnemy = (uid: string) => {
    setPlacedEnemies((prev) => prev.filter((e) => e.uid !== uid));
  };

  const moveEnemyInRow = (uid: string, direction: -1 | 1) => {
    setPlacedEnemies((prev) => {
      const target = prev.find((e) => e.uid === uid);
      if (!target) return prev;
      const sameLocIndices = prev
        .map((e, i) => ({ e, i }))
        .filter(({ e }) => e.location === target.location)
        .map(({ i }) => i);
      const posInLoc = sameLocIndices.findIndex((idx) => prev[idx]?.uid === uid);
      const swapPos = posInLoc + direction;
      if (swapPos < 0 || swapPos >= sameLocIndices.length) return prev;

      const idxA = sameLocIndices[posInLoc]!;
      const idxB = sameLocIndices[swapPos]!;
      const copy = [...prev];
      const tmp = copy[idxA]!;
      copy[idxA] = copy[idxB]!;
      copy[idxB] = tmp;
      return copy;
    });
  };

  const updatePlacedField = (
    uid: string,
    field: 'hp' | 'block' | 'poison' | 'vulnerable' | 'weak' | 'strength' | 'cubeIndex',
    val: number,
  ) => {
    setPlacedEnemies((prev) =>
      prev.map((e) => (e.uid === uid ? { ...e, [field]: Math.max(0, val) } : e)),
    );
  };

  const loadPresetIntoBuilder = (presetId: string) => {
    const preset = ACT1_ENCOUNTER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const hasBoss = preset.enemies.some((e) => e.location === 'boss');
    const isElite = preset.category === 'Act 1 Elite';
    setRoomMode(hasBoss ? 'boss' : isElite ? 'elite' : 'encounter');
    setCategory('all');

    const cards: PlacedEnemyCard[] = preset.enemies
      .map((spawn, i) => {
        const def = ACT1_ENEMIES[spawn.defId];
        if (!def) return null;
        return {
          uid: `preset_${Date.now()}_${i}`,
          defId: spawn.defId,
          location: spawn.location,
          hp: getEnemyHpForCount(def, playerDrafts.length),
          block: 0,
          poison: 0,
          vulnerable: 0,
          weak: 0,
          strength: 0,
          cubeIndex: 0,
        };
      })
      .filter((x): x is PlacedEnemyCard => x !== null);
    setPlacedEnemies(cards);
    setTab('builder');
  };

  const startPresetImmediately = (presetId: string) => {
    const preset = ACT1_ENCOUNTER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const state = createCombat({
      act: currentAct,
      players: playerDrafts.map((p) => ({
        id: p.id,
        name: p.name,
        character: p.character,
        row: p.row,
        hp: keepPlayerHp ? Math.max(1, p.hp) : p.maxHp,
        maxHp: p.maxHp,
        relicIds: p.relicIds,
        potionIds: p.potionIds,
        deck: p.deck,
      })),
      enemies: preset.enemies,
      catalog: FULL_CATALOG,
    });
    onStartCombat(state, `Started: ${preset.label}`);
    onClose();
  };

  const launchManualEncounter = () => {
    if (placedEnemies.length === 0) return;

    const rowPosCounts: Record<string, number> = {};
    const spawns: EnemySpawnInput[] = placedEnemies.map((card) => {
      const key = String(card.location);
      const pos = rowPosCounts[key] ?? 0;
      rowPosCounts[key] = pos + 1;

      if (!midCombatMode) {
        return {
          defId: card.defId,
          location: card.location,
          positionInRow: pos,
        };
      }
      return {
        defId: card.defId,
        location: card.location,
        positionInRow: pos,
        hp: card.hp,
        block: card.block,
        poison: card.poison,
        vulnerable: card.vulnerable,
        weak: card.weak,
        strength: card.strength,
        cubeIndex: card.cubeIndex,
        enragedActive: card.defId === 'gremlin_nob' && card.cubeIndex >= 1,
      };
    });

    const state = createCombat({
      act: currentAct,
      players: playerDrafts.map((p) => ({
        id: p.id,
        name: p.name,
        character: p.character,
        row: p.row,
        hp: midCombatMode ? p.hp : keepPlayerHp ? Math.max(1, p.hp) : p.maxHp,
        maxHp: p.maxHp,
        block: midCombatMode ? p.block : 0,
        energy: midCombatMode ? p.energy : 3,
        strength: midCombatMode ? p.strength : 0,
        weak: midCombatMode ? p.weak : 0,
        vulnerable: midCombatMode ? p.vulnerable : 0,
        shivs: midCombatMode ? p.shivs : 0,
        relicIds: p.relicIds,
        potionIds: p.potionIds,
        deck: p.deck,
      })),
      enemies: spawns,
      catalog: FULL_CATALOG,
      startingRound: midCombatMode ? round : 1,
      startingPhase: midCombatMode && dieRoll ? 'PLAYER_PLAY' : 'AWAIT_DIE_ROLL',
      initialDieRoll: midCombatMode ? dieRoll : null,
      spawnStartSummons: false,
    });

    const enemyNames = placedEnemies.map((c) => ACT1_ENEMIES[c.defId]?.name ?? c.defId).join(', ');
    onStartCombat(
      state,
      midCombatMode ? `Mid-combat drop-in (R${round}): ${enemyNames}` : `Encounter: ${enemyNames}`,
    );
    onClose();
  };

  // Scope available enemy cards to the selected Room Mode (Bosses ONLY appear in Boss Room!)
  const roomScopedEnemies = Object.values(ACT1_ENEMIES).filter((e) => {
    if (roomMode === 'encounter') return e.tier !== 'boss' && e.tier !== 'elite';
    if (roomMode === 'elite') return e.tier === 'elite' || e.tier === 'summon';
    return e.tier === 'boss' || e.tier === 'summon';
  });

  const filteredCatalog = roomScopedEnemies.filter((e) => {
    const matchCat = category === 'all' || e.tier === category;
    const matchSearch = e.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const filterButtons: { cat: FilterCategory; label: string }[] =
    roomMode === 'encounter'
      ? [
          { cat: 'all', label: 'All Encounter Cards' },
          { cat: 'first_encounter', label: '1st Enc.' },
          { cat: 'encounter', label: 'Encounters' },
          { cat: 'summon', label: 'Summons' },
        ]
      : roomMode === 'elite'
        ? [
            { cat: 'all', label: 'Elites & Summons' },
            { cat: 'elite', label: 'Elites' },
            { cat: 'summon', label: 'Summons' },
          ]
        : [
            { cat: 'all', label: 'Bosses & Summons' },
            { cat: 'boss', label: 'Act 1 Bosses' },
            { cat: 'summon', label: 'Summons' },
          ];

  const row0Cards = placedEnemies.filter((e) => e.location === 0);
  const row1Cards = placedEnemies.filter((e) => e.location === 1);
  const bossCards = placedEnemies.filter((e) => e.location === 'boss');

  const row0Player = playerDrafts.find((p) => p.row === 0);
  const row1Player = playerDrafts.find((p) => p.row === 1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-5xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="font-extrabold text-base text-white flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-amber-400" />
              Setup Fight
            </h2>
            <div className="flex rounded-xl bg-slate-900 p-0.5 border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setTab('builder')}
                className={`px-3 py-1 rounded-lg font-bold ${
                  tab === 'builder' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Manual Row Setup
              </button>
              <button
                type="button"
                onClick={() => setTab('presets')}
                className={`px-3 py-1 rounded-lg font-bold ${
                  tab === 'presets' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Quick Presets
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {tab === 'builder' && (
              <button
                type="button"
                onClick={() => setMidCombatMode((m) => !m)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  midCombatMode
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {midCombatMode ? 'Mid-Combat Drop-In: ON' : 'Mid-Combat Drop-In'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {tab === 'builder' ? (
            <>
              {/* Room Type Selector (Encounter / Elite / Boss Room) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => switchRoomMode('encounter')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                      roomMode === 'encounter'
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Swords className="w-3.5 h-3.5" /> Encounter Room
                  </button>
                  <button
                    type="button"
                    onClick={() => switchRoomMode('elite')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                      roomMode === 'elite'
                        ? 'bg-rose-500/20 text-rose-200 border-rose-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Skull className="w-3.5 h-3.5" /> Elite Room
                  </button>
                  <button
                    type="button"
                    onClick={() => switchRoomMode('boss')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                      roomMode === 'boss'
                        ? 'bg-purple-500/25 text-purple-200 border-purple-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5 text-amber-400" /> Boss Room (Reveal)
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={swapPlayerRows}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200"
                    title="Rules v2.27 p. 13: Players may switch rows between combats"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-amber-400" />
                    Swap Rows ({row0Player?.name} ↔ {row1Player?.name})
                  </button>
                  {!midCombatMode && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-lg cursor-pointer">
                      <input
                        type="checkbox"
                        checked={keepPlayerHp}
                        onChange={(e) => setKeepPlayerHp(e.target.checked)}
                        className="accent-amber-500"
                      />
                      Keep current HP
                    </label>
                  )}
                </div>
              </div>

              {/* Visual Tabletop Board Lanes */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    {roomMode === 'boss'
                      ? 'Boss Room — Flip your face-down Act Boss card & select it below'
                      : roomMode === 'elite'
                        ? 'Elite Room — Place Elite in Row 2 (Bottom) & any Summons into rows'
                        : 'Encounter Room — Place the enemy cards drawn for each row (left → right)'}
                  </div>
                  <div className="flex items-center gap-2">
                    {roomMode === 'boss' && (
                      <button
                        type="button"
                        onClick={revealRandomBoss}
                        className="inline-flex items-center gap-1 rounded-lg bg-purple-600/40 hover:bg-purple-600/60 border border-purple-400/50 px-2.5 py-1 text-[11px] font-bold text-purple-100"
                      >
                        <Dices className="w-3.5 h-3.5" /> Reveal Random Act 1 Boss
                      </button>
                    )}
                    {placedEnemies.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPlacedEnemies([])}
                        className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 px-2 py-1"
                      >
                        Clear Board
                      </button>
                    )}
                  </div>
                </div>

                {/* Row 1, Row 2, and (ONLY in Boss Room) Boss Lane */}
                <div className={roomMode === 'boss' ? 'grid grid-cols-1 lg:grid-cols-12 gap-2.5' : 'space-y-2'}>
                  <div className={roomMode === 'boss' ? 'lg:col-span-8 space-y-2' : 'space-y-2'}>
                    <RowLane
                      title={`Row 1 (Top) • ${row0Player?.name ?? 'Player 1'}`}
                      emptyHint={roomMode === 'boss' ? 'Optional — Row 1 Boss Summons' : 'Empty — tap + R1 on cards below'}
                      accent="border-rose-500/30 bg-rose-950/15"
                      cards={row0Cards}
                      playerCount={playerDrafts.length}
                      midCombatMode={midCombatMode}
                      onMove={moveEnemyInRow}
                      onRemove={removePlacedEnemy}
                      onUpdateField={updatePlacedField}
                    />
                    <RowLane
                      title={`Row 2 (Bottom${roomMode === 'elite' ? ' • Elites go here' : ''}) • ${row1Player?.name ?? 'Player 2'}`}
                      emptyHint={roomMode === 'boss' ? 'Optional — Row 2 Boss Summons' : 'Empty — tap + R2 on cards below'}
                      accent="border-emerald-500/30 bg-emerald-950/15"
                      cards={row1Cards}
                      playerCount={playerDrafts.length}
                      midCombatMode={midCombatMode}
                      onMove={moveEnemyInRow}
                      onRemove={removePlacedEnemy}
                      onUpdateField={updatePlacedField}
                    />
                  </div>

                  {roomMode === 'boss' && (
                    <div className="lg:col-span-4">
                      <RowLane
                        title="Revealed Act Boss (All Rows)"
                        emptyHint="Face down until revealed — select Boss below or roll random"
                        accent="border-purple-500/40 bg-purple-950/25 h-full"
                        icon={<Crown className="w-3.5 h-3.5 text-amber-400" />}
                        cards={bossCards}
                        playerCount={playerDrafts.length}
                        midCombatMode={midCombatMode}
                        onMove={moveEnemyInRow}
                        onRemove={removePlacedEnemy}
                        onUpdateField={updatePlacedField}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Mid-Combat Round / Die / Player State Section */}
              {midCombatMode && (
                <div className="rounded-2xl border border-amber-500/35 bg-amber-950/15 p-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-amber-200">Current Round:</span>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={round}
                        onChange={(e) => setRound(Math.max(1, Number(e.target.value) || 1))}
                        className="w-16 rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-center font-bold text-white"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-amber-200">Round Die:</span>
                      <button
                        type="button"
                        onClick={() => setDieRoll(null)}
                        className={`px-2 py-1 rounded-lg border font-bold ${
                          dieRoll === null ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        Not rolled
                      </button>
                      {([1, 2, 3, 4, 5, 6] as const).map((face) => (
                        <button
                          key={face}
                          type="button"
                          onClick={() => setDieRoll(face)}
                          className={`w-7 h-7 rounded-lg border font-bold ${
                            dieRoll === face ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-900 text-slate-300 border-slate-700'
                          }`}
                        >
                          {face}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {playerDrafts.map((p, idx) => (
                      <div key={p.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                        <div className="font-bold text-xs text-white mb-1.5">
                          {p.name} (Row {p.row + 1})
                        </div>
                        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 text-xs">
                          {(
                            [
                              ['hp', 'HP', p.maxHp],
                              ['block', 'Block', 20],
                              ['energy', 'Energy', 6],
                              ['strength', 'STR', 8],
                              ['vulnerable', 'Vuln', 3],
                              ['weak', 'Weak', 3],
                              ...(p.character === 'silent' ? ([['shivs', 'Shivs', 5]] as const) : []),
                            ] as const
                          ).map(([field, label, max]) => (
                            <label key={field} className="flex flex-col gap-0.5">
                              <span className="text-[10px] text-slate-400">{label}</span>
                              <input
                                type="number"
                                min={0}
                                max={max}
                                value={p[field]}
                                onChange={(e) => {
                                  const val = Math.max(0, Math.min(max, Number(e.target.value) || 0));
                                  setPlayerDrafts((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item)),
                                  );
                                }}
                                className="rounded bg-slate-900 border border-slate-700 px-1.5 py-1 font-bold text-white"
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Enemy Card Picker */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 flex-wrap">
                    {filterButtons.map(({ cat, label }) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                          category === cat
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter enemy cards..."
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {filteredCatalog.map((enemy) => {
                    const hp = getEnemyHpForCount(enemy, playerDrafts.length);
                    const isBoss = enemy.tier === 'boss';
                    return (
                      <div
                        key={enemy.id}
                        className="rounded-xl border border-slate-800 bg-slate-950/70 p-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {getEnemyArt(enemy.id) && (
                            <img
                              src={getEnemyArt(enemy.id)}
                              alt={enemy.name}
                              className="h-10 w-10 shrink-0 rounded-lg object-cover border border-slate-700"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {isBoss && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                              <span className="font-bold text-xs text-white truncate">{enemy.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400">
                              <span className="font-bold text-rose-300">{hp} HP</span>
                              <span>•</span>
                              <span>{getBehaviorBadge(enemy)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isBoss ? (
                            <button
                              type="button"
                              onClick={() => addEnemyToLocation(enemy.id, 'boss')}
                              className="px-2.5 py-1.5 rounded-lg bg-purple-600/35 hover:bg-purple-600/55 border border-purple-400/50 text-[11px] font-extrabold text-purple-100 active:scale-95"
                            >
                              Select Boss
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => addEnemyToLocation(enemy.id, 0)}
                                className="px-2 py-1.5 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 border border-rose-500/40 text-[11px] font-extrabold text-rose-100 active:scale-95"
                              >
                                + R1
                              </button>
                              <button
                                type="button"
                                onClick={() => addEnemyToLocation(enemy.id, 1)}
                                className="px-2 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 text-[11px] font-extrabold text-emerald-100 active:scale-95"
                              >
                                + R2
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            /* Quick Presets Tab */
            <div className="space-y-4">
              <p className="text-xs text-slate-400">
                Start a preset immediately, or tap <strong>Edit</strong> to load its cards into Manual Row Setup so you can tweak summons or rows.
              </p>
              {(['1st Encounter', 'Act 1 Encounter', 'Act 1 Elite', 'Act 1 Boss'] as const).map((cat) => (
                <div key={cat}>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-400 mb-2">
                    {cat}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ACT1_ENCOUNTER_PRESETS.filter((p) => p.category === cat).map((preset) => (
                      <div
                        key={preset.id}
                        className="rounded-xl border border-slate-700/80 bg-slate-950/70 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-xs sm:text-sm text-white">{preset.label}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {preset.enemies.length} enemy card(s)
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => loadPresetIntoBuilder(preset.id)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-slate-200"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => startPresetImmediately(preset.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[11px] font-extrabold text-slate-950"
                          >
                            Start
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {tab === 'builder' && (
          <div className="px-4 py-3 border-t border-slate-800 bg-slate-950 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-400">
              {placedEnemies.length === 0
                ? roomMode === 'boss'
                  ? 'Select the Act 1 Boss card you flipped over (or roll random).'
                  : 'Tap + R1 or + R2 on the enemy cards you drew onto the table.'
                : `${row0Cards.length} in Row 1 • ${row1Cards.length} in Row 2${roomMode === 'boss' ? ` • ${bossCards.length} Boss` : ''}`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={placedEnemies.length === 0}
                onClick={launchManualEncounter}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 disabled:opacity-40 text-xs sm:text-sm font-black text-slate-950"
              >
                {midCombatMode
                  ? `Drop In & Resume at Round ${round} →`
                  : roomMode === 'boss'
                    ? 'Start Boss Fight (Round 1) →'
                    : 'Start Encounter (Round 1) →'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface RowLaneProps {
  title: string;
  emptyHint: string;
  accent: string;
  icon?: React.ReactNode;
  cards: PlacedEnemyCard[];
  playerCount: number;
  midCombatMode: boolean;
  onMove: (uid: string, dir: -1 | 1) => void;
  onRemove: (uid: string) => void;
  onUpdateField: (
    uid: string,
    field: 'hp' | 'block' | 'poison' | 'vulnerable' | 'weak' | 'strength' | 'cubeIndex',
    val: number,
  ) => void;
}

function RowLane({
  title,
  emptyHint,
  accent,
  icon,
  cards,
  playerCount,
  midCombatMode,
  onMove,
  onRemove,
  onUpdateField,
}: RowLaneProps) {
  return (
    <div className={`rounded-xl border p-2.5 ${accent}`}>
      <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5 mb-2">
        {icon}
        <span>{title}</span>
      </div>

      {cards.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-700/80 py-3 text-center text-[11px] text-slate-500">
          {emptyHint}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {cards.map((card, idx) => {
            const def = ACT1_ENEMIES[card.defId];
            const maxHp = def ? getEnemyHpForCount(def, playerCount) : card.hp;
            return (
              <div
                key={card.uid}
                className="rounded-xl border border-slate-700 bg-slate-900/95 px-2.5 py-2 min-w-40 flex-1 max-w-xs"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    {getEnemyArt(card.defId) && (
                      <img
                        src={getEnemyArt(card.defId)}
                        alt={def?.name ?? card.defId}
                        className="h-8 w-8 shrink-0 rounded-lg object-cover border border-slate-700"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="font-bold text-xs text-white truncate block">
                        {idx + 1}. {def?.name ?? card.defId}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        {maxHp} HP • {def ? getBehaviorBadge(def) : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {cards.length > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMove(card.uid, -1)}
                          className="p-0.5 rounded text-slate-400 hover:text-white disabled:opacity-25"
                          title="Move left"
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === cards.length - 1}
                          onClick={() => onMove(card.uid, 1)}
                          className="p-0.5 rounded text-slate-400 hover:text-white disabled:opacity-25"
                          title="Move right"
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemove(card.uid)}
                      className="p-0.5 rounded text-slate-400 hover:text-rose-400"
                      title="Remove card"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {midCombatMode && (
                  <div className="grid grid-cols-4 gap-1 mt-2 pt-2 border-t border-slate-800 text-[10px]">
                    {(
                      [
                        ['hp', 'HP'],
                        ['block', 'Blk'],
                        ['poison', 'Psn'],
                        ['vulnerable', 'Vln'],
                        ['weak', 'Wk'],
                        ['strength', 'STR'],
                        ['cubeIndex', 'Cube'],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className="flex flex-col gap-0.5">
                        <span className="text-slate-400">{label}</span>
                        <input
                          type="number"
                          min={0}
                          value={card[field]}
                          onChange={(e) => onUpdateField(card.uid, field, Number(e.target.value) || 0)}
                          className="rounded bg-slate-950 border border-slate-700 px-1 py-0.5 text-white font-bold w-full"
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import {
  BookOpen,
  Dices,
  History,
  Home,
  Redo2,
  Sparkles,
  Trophy,
  Undo2,
  Wand2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { FULL_CATALOG, POTIONS } from './data/index.ts';
import {
  adjustEnemyStat,
  adjustPlayerStat,
  createCombat,
  enterEndOfTurnPhase,
  getNextUnresolvedEnemy,
  playCard,
  quickAttack,
  quickBlock,
  resolveEndOfCombat,
  resolveEndOfPlayerTurn,
  resolveEnemyTurn,
  resolveNextEnemyAction,
  resolveStartOfTurnTriggers,
  returnToPlayerPlay,
  setDieRoll,
  usePotion,
  useShiv,
} from './engine/combat.ts';
import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryState,
} from './engine/history.ts';
import type { ActivePowerId, CardDefinition, CombatState, DieFace } from './engine/types.ts';
import { DropInModal } from './ui/components/DropInModal.tsx';
import { EnemyCard } from './ui/components/EnemyCard.tsx';
import { PhasePanel } from './ui/components/PhasePanel.tsx';
import { PlayerCard } from './ui/components/PlayerCard.tsx';
import { RelicsPotionsModal } from './ui/components/RelicsPotionsModal.tsx';
import { StartScreen, type StartRunConfig } from './ui/components/StartScreen.tsx';
import { TurnPopout } from './ui/components/TurnPopout.tsx';
import { TurnStepperBar } from './ui/components/TurnStepperBar.tsx';
import { loadSavedHistoryOrNull, saveHistory } from './ui/storage.ts';

export default function App() {
  const [history, setHistory] = useState<HistoryState<CombatState> | null>(() => loadSavedHistoryOrNull());
  const [screen, setScreen] = useState<'start' | 'combat'>('start');

  const state = history?.present.state ?? null;

  const [activePlayerId, setActivePlayerId] = useState<string>(() => state?.players[0]?.id ?? 'ironclad_0');
  const [selectedEnemyId, setSelectedEnemyId] = useState<string | null>(
    () => state?.enemies.find((e) => !e.dead)?.instanceId ?? null,
  );
  const [selectedRow, setSelectedRow] = useState<number>(0);

  const [showDropInModal, setShowDropInModal] = useState(false);
  const [showItemsModal, setShowItemsModal] = useState(false);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [peekingBoard, setPeekingBoard] = useState(false);

  // Persist active run to localStorage automatically
  useEffect(() => {
    if (history) {
      saveHistory(history);
    }
  }, [history]);

  // Automatically re-open blocking popout whenever phase changes (e.g. entering Roll Die / Triggers / End of Turn)
  const currentPhase = state?.phase ?? null;
  const currentRound = state?.round ?? 0;
  useEffect(() => {
    setPeekingBoard(false);
  }, [currentPhase, currentRound]);

  const handleStartNewOrLoadedRun = (config: StartRunConfig) => {
    const fresh = createCombat({
      act: config.act,
      players: config.players.map((p) => ({
        id: p.id,
        name: p.name,
        character: p.character,
        row: p.row,
        hp: p.hp,
        maxHp: p.maxHp,
        relicIds: [],
        potionIds: [],
        deck: [],
      })),
      enemies: [],
      catalog: FULL_CATALOG,
    });
    const newHist = createHistory(fresh, `Started Act ${config.act}`);
    setHistory(newHist);
    setActivePlayerId(config.players[0]?.id ?? 'ironclad_0');
    setSelectedRow(0);
    setSelectedEnemyId(null);
    setScreen('combat');
    if (config.openSetupImmediately) {
      setShowDropInModal(true);
    }
  };

  if (screen === 'start' || !state || !history) {
    return (
      <StartScreen
        savedState={state}
        onResumeSaved={() => setScreen('combat')}
        onStartRun={handleStartNewOrLoadedRun}
      />
    );
  }

  // Keep selected enemy pointing to a living enemy
  const livingEnemies = state.enemies.filter((e) => !e.dead);
  const selectedEnemy =
    livingEnemies.find((e) => e.instanceId === selectedEnemyId) ?? livingEnemies[0] ?? null;

  const activePlayer =
    state.players.find((p) => p.id === activePlayerId) ?? state.players[0]!;

  const canPlayActions = state.phase === 'PLAYER_PLAY';
  const nextActingEnemy = state.phase === 'ENEMY_TURN' ? getNextUnresolvedEnemy(state) : null;
  const resolvedEnemySet = new Set(state.resolvedEnemyIds ?? []);

  const commit = (nextState: CombatState, label: string) => {
    setHistory((prev) => (prev ? pushHistory(prev, nextState, label) : createHistory(nextState, label)));
  };

  // Step 1 -> Step 2
  const handleRollDie = (face: DieFace) => {
    const next = setDieRoll(state, face, FULL_CATALOG);
    commit(next, `Rolled die: ${face}`);
  };

  const handleRandomDie = () => {
    const face = (Math.floor(Math.random() * 6) + 1) as DieFace;
    handleRollDie(face);
  };

  // Step 2 -> Step 3
  const handleApplyStartTriggers = () => {
    const next = resolveStartOfTurnTriggers(state, FULL_CATALOG, {
      targetEnemyId: selectedEnemy?.instanceId,
      targetRow: selectedRow,
    });
    commit(next, `Applied Round ${state.round} start triggers`);
  };

  // Step 3 actions
  const handlePlayCard = (
    card: CardDefinition,
    upgraded: boolean,
    xValue?: number,
    ignoreCost?: boolean,
  ) => {
    try {
      const next = playCard(
        state,
        activePlayer.id,
        card,
        {
          upgraded,
          targetEnemyId: selectedEnemy?.instanceId,
          targetRow: selectedRow,
          targetPlayerId: activePlayer.id,
          xValue,
          ignoreEnergyCost: ignoreCost,
        },
        FULL_CATALOG,
      );
      commit(next, `${activePlayer.name}: ${card.name}${upgraded ? '+' : ''}`);
    } catch (err) {
      console.warn(err);
    }
  };

  const handleTogglePower = (powerId: ActivePowerId) => {
    const cloned = structuredClone(state);
    const target = cloned.players.find((p) => p.id === activePlayer.id);
    if (!target) return;
    const current = target.powers[powerId] ?? 0;
    if (current > 0) {
      delete target.powers[powerId];
    } else {
      target.powers[powerId] = 1;
    }
    commit(cloned, `${target.name} ${current > 0 ? 'removed' : 'activated'} ${powerId.replace(/_/g, ' ')}`);
  };

  const handleUseShiv = (playerId: string) => {
    if (!selectedEnemy || !canPlayActions) return;
    const next = useShiv(state, playerId, selectedEnemy.instanceId, {}, FULL_CATALOG);
    commit(next, `Shiv → ${selectedEnemy.name}`);
  };

  const handleUsePotion = (playerId: string, slotIndex: number) => {
    if (!canPlayActions) return;
    const player = state.players.find((p) => p.id === playerId);
    const potId = player?.potionIds[slotIndex];
    const pot = potId ? POTIONS[potId] : null;
    if (!player || !pot) return;
    const next = usePotion(
      state,
      playerId,
      slotIndex,
      pot,
      {
        targetEnemyId: selectedEnemy?.instanceId,
        targetRow: selectedRow,
        targetPlayerId: playerId,
      },
      FULL_CATALOG,
    );
    commit(next, `${player.name} used ${pot.name}`);
  };

  const handleUpdateItems = (
    playerId: string,
    updates: { relicIds?: string[]; potionIds?: string[] },
  ) => {
    const cloned = structuredClone(state);
    const target = cloned.players.find((p) => p.id === playerId);
    if (!target) return;
    if (updates.relicIds) target.relicIds = updates.relicIds;
    if (updates.potionIds) target.potionIds = updates.potionIds;
    commit(cloned, `Updated ${target.name} relics/potions`);
  };

  // Step 3 -> Step 4
  const handleEnterEndOfTurn = () => {
    commit(enterEndOfTurnPhase(state), 'Entered End of Turn');
  };

  // Step 4 -> Step 3
  const handleBackToPlay = () => {
    commit(returnToPlayerPlay(state), 'Returned to Play Cards');
  };

  // Step 4 -> Step 5
  const handleResolveEndOfTurn = () => {
    const next = resolveEndOfPlayerTurn(state, FULL_CATALOG);
    commit(next, `Resolved End of Turn (Round ${state.round})`);
  };

  // Step 5: one-by-one OR all remaining
  const handleResolveNextEnemy = () => {
    const enemyName = nextActingEnemy?.name ?? 'Enemy';
    const next = resolveNextEnemyAction(state, FULL_CATALOG);
    commit(next, `Resolved ${enemyName}`);
  };

  const handleResolveAllEnemies = () => {
    const next = resolveEnemyTurn(state, FULL_CATALOG);
    commit(next, `Resolved Monster Attacks → Round ${next.round}`);
  };

  const handleEndOfCombatCleanup = () => {
    const next = resolveEndOfCombat(state);
    commit(next, 'End of combat cleanup (Burning Blood + clear tokens)');
    setShowDropInModal(true);
  };

  const bossEnemies = state.enemies.filter((e) => e.location === 'boss');
  const hasAnyEnemies = state.enemies.length > 0;

  return (
    <div className="h-full flex flex-col bg-[#0b0f17] text-slate-100 overflow-hidden">
      {/* Slim Top Utility Header */}
      <header className="shrink-0 border-b border-slate-800 bg-slate-950/95 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setScreen('start')}
            className="inline-flex items-center gap-2 rounded-xl hover:bg-slate-900 pr-2 py-0.5 transition text-left"
            title="Return to Start Screen (run stays auto-saved)"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-slate-950 font-black text-sm shadow">
              StS
            </div>
            <div>
              <h1 className="font-extrabold text-sm leading-tight text-white flex items-center gap-1.5">
                Spire Companion
                <Home className="w-3 h-3 text-slate-400" />
              </h1>
              <p className="text-[11px] text-slate-400">
                Sequential Tracker • Rules v2.27
              </p>
            </div>
          </button>

          {state.dieRoll !== null && (
            <span className="ml-1 inline-flex items-center gap-1 rounded-xl bg-amber-500/15 border border-amber-400/40 px-2.5 py-1 text-xs font-extrabold text-amber-300">
              <Dices className="w-3.5 h-3.5" /> Die: {state.dieRoll}
            </span>
          )}
        </div>

        {/* Utility Toolbar */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canUndo(history)}
            onClick={() => setHistory((h) => (h ? undoHistory(h) : h))}
            title={canUndo(history) ? `Undo: ${history.present.label}` : 'Nothing to undo'}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-35 px-2.5 py-1.5 text-xs font-bold text-slate-200 active:scale-95"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button
            type="button"
            disabled={!canRedo(history)}
            onClick={() => setHistory((h) => (h ? redoHistory(h) : h))}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-35 px-2.5 py-1.5 text-xs font-bold text-slate-200 active:scale-95"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowDropInModal(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1.5 text-xs font-bold text-amber-200 active:scale-95"
          >
            <Wand2 className="w-3.5 h-3.5" /> Setup Fight
          </button>
          <button
            type="button"
            onClick={() => setShowItemsModal(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-200 active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Relics &amp; Potions
          </button>
          <button
            type="button"
            onClick={() => setShowLogDrawer((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold active:scale-95 ${
              showLogDrawer
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Log
          </button>
        </div>
      </header>

      {/* 5-Step Sequential Turn Stepper */}
      <TurnStepperBar act={state.act} round={state.round} phase={state.phase} />

      {/* Victory / Defeat Banner */}
      {(state.phase === 'VICTORY' || state.phase === 'DEFEAT') && (
        <div
          className={`shrink-0 px-4 py-2.5 border-b flex items-center justify-between gap-3 ${
            state.phase === 'VICTORY'
              ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-100'
              : 'bg-rose-950/80 border-rose-500/50 text-rose-100'
          }`}
        >
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Trophy className="w-5 h-5 text-amber-400" />
            {state.phase === 'VICTORY'
              ? 'Victory! All enemies defeated.'
              : 'Defeat — a player reached 0 HP (tap Undo if accidental).'}
          </div>
          {state.phase === 'VICTORY' && (
            <button
              type="button"
              onClick={handleEndOfCombatCleanup}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950"
            >
              End Combat (Burning Blood + Clear Tokens) &amp; Next Fight →
            </button>
          )}
        </div>
      )}

      {/* Main Battlefield */}
      <main className="flex-1 min-h-0 flex overflow-hidden">
        <div className="flex-1 overflow-y-auto p-3 flex flex-col lg:flex-row gap-3">
          {/* Player Rows */}
          <div className="flex-1 flex flex-col gap-3 justify-center">
            {state.players.map((player) => {
              const rowEnemies = state.enemies
                .filter((e) => e.location === player.row)
                .sort((a, b) => a.positionInRow - b.positionInRow);
              const isAoeRow = selectedRow === player.row;

              return (
                <section
                  key={player.id}
                  className={`rounded-2xl border p-2.5 transition ${
                    isAoeRow
                      ? 'border-amber-500/35 bg-slate-900/50'
                      : 'border-slate-800/80 bg-slate-950/40'
                  }`}
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                    {/* Player Board */}
                    <div className="md:col-span-5 xl:col-span-4">
                      <PlayerCard
                        player={player}
                        isSelected={player.id === activePlayer.id}
                        canPlayActions={canPlayActions}
                        dieRoll={state.dieRoll}
                        selectedEnemy={selectedEnemy}
                        onSelect={() => {
                          setActivePlayerId(player.id);
                          setSelectedRow(player.row);
                        }}
                        onAdjustStat={(stat, delta) =>
                          commit(
                            adjustPlayerStat(state, player.id, stat, delta),
                            `${player.name} ${stat} ${delta >= 0 ? `+${delta}` : delta}`,
                          )
                        }
                        onUseShiv={() => handleUseShiv(player.id)}
                        onUsePotion={(slotIndex) => handleUsePotion(player.id, slotIndex)}
                      />
                    </div>

                    {/* Row Enemies */}
                    <div className="md:col-span-7 xl:col-span-8">
                      <div className="flex items-center justify-between mb-1.5 px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Row {player.row + 1} Enemies {isAoeRow ? '• AoE Target Row' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedRow(player.row)}
                          className="text-[11px] text-amber-400/80 hover:text-amber-300 font-semibold"
                        >
                          {isAoeRow ? 'Selected for AoE' : 'Set AoE Row'}
                        </button>
                      </div>
                      {rowEnemies.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-500">
                          {!hasAnyEnemies ? (
                            <button
                              type="button"
                              onClick={() => setShowDropInModal(true)}
                              className="text-amber-400 hover:text-amber-300 font-bold"
                            >
                              + Tap Setup Fight to place enemy cards
                            </button>
                          ) : bossEnemies.length > 0 ? (
                            'No minions in this row — Boss occupies all rows →'
                          ) : (
                            'Row clear!'
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                          {rowEnemies.map((enemy) => (
                            <EnemyCard
                              key={enemy.instanceId}
                              enemy={enemy}
                              isSelected={selectedEnemy?.instanceId === enemy.instanceId}
                              isActingNow={nextActingEnemy?.instanceId === enemy.instanceId}
                              hasActedThisTurn={
                                state.phase === 'ENEMY_TURN' && resolvedEnemySet.has(enemy.instanceId)
                              }
                              dieRoll={state.dieRoll}
                              rowPlayer={player}
                              playerCount={state.players.length}
                              onSelect={() => {
                                setSelectedEnemyId(enemy.instanceId);
                                setSelectedRow(player.row);
                              }}
                              onAdjustStat={(stat, delta) =>
                                commit(
                                  adjustEnemyStat(state, enemy.instanceId, stat, delta),
                                  `${enemy.name} ${stat} ${delta >= 0 ? `+${delta}` : delta}`,
                                )
                              }
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          {/* Boss Column (ONLY appears in a Boss Room fight!) */}
          {bossEnemies.length > 0 && (
            <aside className="lg:w-80 shrink-0 flex flex-col justify-center gap-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-purple-300 px-1">
                Act Boss (In All Rows)
              </div>
              {bossEnemies.map((boss) => (
                <EnemyCard
                  key={boss.instanceId}
                  enemy={boss}
                  isSelected={selectedEnemy?.instanceId === boss.instanceId}
                  isActingNow={nextActingEnemy?.instanceId === boss.instanceId}
                  hasActedThisTurn={
                    state.phase === 'ENEMY_TURN' && resolvedEnemySet.has(boss.instanceId)
                  }
                  dieRoll={state.dieRoll}
                  rowPlayer={null}
                  playerCount={state.players.length}
                  onSelect={() => setSelectedEnemyId(boss.instanceId)}
                  onAdjustStat={(stat, delta) =>
                    commit(
                      adjustEnemyStat(state, boss.instanceId, stat, delta),
                      `${boss.name} ${stat} ${delta >= 0 ? `+${delta}` : delta}`,
                    )
                  }
                />
              ))}
            </aside>
          )}
        </div>

        {/* Collapsible Combat Math Log */}
        {showLogDrawer && (
          <aside className="w-80 shrink-0 border-l border-slate-800 bg-slate-950/95 flex flex-col">
            <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> Combat Math Log
              </span>
              <span className="text-[11px] text-slate-500">{state.log.length} entries</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs">
              {[...state.log].reverse().map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg bg-slate-900/90 border border-slate-800/80 px-2.5 py-1.5"
                >
                  <div className="text-[10px] font-bold text-slate-500 mb-0.5">
                    R{entry.round} • {entry.phase.replace(/_/g, ' ')}
                  </div>
                  <div className="text-slate-200 leading-snug">{entry.message}</div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </main>

      {/* Sequential Phase-Driven Bottom Conductor (or Re-open Popout bar when peeking!) */}
      {hasAnyEnemies &&
        (state.phase === 'AWAIT_DIE_ROLL' ||
        state.phase === 'START_OF_TURN_TRIGGERS' ||
        state.phase === 'END_OF_TURN' ? (
          peekingBoard && !showDropInModal && !showItemsModal ? (
            <div className="shrink-0 border-t border-amber-400/50 bg-slate-950/95 px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-amber-200">
                Peeking at board — complete{' '}
                {state.phase === 'AWAIT_DIE_ROLL'
                  ? 'Step 1: Roll Die'
                  : state.phase === 'START_OF_TURN_TRIGGERS'
                    ? 'Step 2: Die & Start Effects'
                    : 'Step 4: End of Turn'}{' '}
                to continue.
              </span>
              <button
                type="button"
                onClick={() => setPeekingBoard(false)}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-black text-slate-950"
              >
                Reopen Step Popout
              </button>
            </div>
          ) : null
        ) : (
          <PhasePanel
            state={state}
            activePlayer={activePlayer}
            selectedEnemy={selectedEnemy}
            selectedRow={selectedRow}
            onRollDie={handleRollDie}
            onRollRandomDie={handleRandomDie}
            onApplyStartTriggers={handleApplyStartTriggers}
            onSelectPlayer={(id) => {
              setActivePlayerId(id);
              const p = state.players.find((x) => x.id === id);
              if (p) setSelectedRow(p.row);
            }}
            onSelectRow={setSelectedRow}
            onPlayCard={handlePlayCard}
            onQuickAttack={(dmg, hits, isAoe, strengthMultiplier) => {
              const next = quickAttack(
                state,
                activePlayer.id,
                {
                  baseDamage: dmg,
                  hits,
                  target: isAoe ? 'row_aoe' : 'single_enemy',
                  targetEnemyId: selectedEnemy?.instanceId,
                  targetRow: selectedRow,
                  strengthMultiplier,
                },
                FULL_CATALOG,
              );
              commit(next, `${activePlayer.name} Attack ${dmg}×${hits}${isAoe ? ' AoE' : ''}`);
            }}
            onQuickBlock={(amount) =>
              commit(quickBlock(state, activePlayer.id, amount), `${activePlayer.name} +${amount} Block`)
            }
            onQuickEnemyToken={(stat, delta) => {
              if (!selectedEnemy) return;
              commit(
                adjustEnemyStat(state, selectedEnemy.instanceId, stat, delta),
                `${selectedEnemy.name} +${delta} ${stat}`,
              );
            }}
            onQuickPlayerToken={(stat, delta) =>
              commit(
                adjustPlayerStat(state, activePlayer.id, stat, delta),
                `${activePlayer.name} ${delta >= 0 ? `+${delta}` : delta} ${stat}`,
              )
            }
            onTogglePower={handleTogglePower}
            onAdjustPlayerBurns={(playerId, delta) =>
              commit(adjustPlayerStat(state, playerId, 'burnsInHand', delta), `Adjusted Burns in hand`)
            }
            onEnterEndOfTurn={handleEnterEndOfTurn}
            onBackToPlay={handleBackToPlay}
            onResolveEndOfTurn={handleResolveEndOfTurn}
            onResolveNextEnemy={handleResolveNextEnemy}
            onResolveAllEnemies={handleResolveAllEnemies}
          />
        ))}

      {/* Blocking Sequential Turn Popout (Steps 1, 2, 4) */}
      {hasAnyEnemies && !peekingBoard && !showDropInModal && !showItemsModal && (
        <TurnPopout
          state={state}
          selectedEnemy={selectedEnemy}
          onSelectEnemy={setSelectedEnemyId}
          onRollDie={handleRollDie}
          onRollRandomDie={handleRandomDie}
          onApplyStartTriggers={handleApplyStartTriggers}
          onAdjustPlayerBurns={(playerId, delta) =>
            commit(adjustPlayerStat(state, playerId, 'burnsInHand', delta), `Adjusted Burns in hand`)
          }
          onBackToPlay={handleBackToPlay}
          onResolveEndOfTurn={handleResolveEndOfTurn}
          onPeekBoard={() => setPeekingBoard(true)}
        />
      )}

      {/* Modals */}
      {showDropInModal && (
        <DropInModal
          currentAct={state.act}
          currentPlayers={state.players}
          onClose={() => setShowDropInModal(false)}
          onStartCombat={(newState, label) => {
            setHistory(createHistory(newState, label));
            setSelectedEnemyId(newState.enemies.find((e) => !e.dead)?.instanceId ?? null);
          }}
        />
      )}

      {showItemsModal && (
        <RelicsPotionsModal
          players={state.players}
          initialPlayerId={activePlayer.id}
          onClose={() => setShowItemsModal(false)}
          onUpdatePlayerItems={handleUpdateItems}
        />
      )}
    </div>
  );
}

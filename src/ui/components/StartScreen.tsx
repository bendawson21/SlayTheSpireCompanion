import {
  ArrowRight,
  ArrowUpDown,
  Flame,
  FolderOpen,
  Heart,
  Play,
  PlusCircle,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import { useState } from 'react';
import { CHARACTER_BASE_MAX_HP } from '../../engine/constants.ts';
import type { CharacterId, CombatState } from '../../engine/types.ts';
import { getCharacterArt } from '../art.ts';

export interface StartRunConfig {
  act: 1 | 2 | 3;
  players: {
    id: string;
    name: string;
    character: CharacterId;
    row: number;
    hp: number;
    maxHp: number;
  }[];
  openSetupImmediately: boolean;
}

interface StartScreenProps {
  savedState: CombatState | null;
  onResumeSaved: () => void;
  onStartRun: (config: StartRunConfig) => void;
}

const AVAILABLE_CHARACTERS: {
  id: CharacterId;
  name: string;
  hp: number;
  ability: string;
  color: string;
  badge: string;
}[] = [
  {
    id: 'ironclad',
    name: 'Ironclad',
    hp: CHARACTER_BASE_MAX_HP.ironclad,
    ability: 'End of combat: Heal 1 HP',
    color: 'from-rose-950/80 to-slate-900 border-rose-500/50',
    badge: 'bg-rose-600/30 text-rose-200 border-rose-500/40',
  },
  {
    id: 'silent',
    name: 'Silent',
    hp: CHARACTER_BASE_MAX_HP.silent,
    ability: 'Start of combat: Draw 2 cards',
    color: 'from-emerald-950/80 to-slate-900 border-emerald-500/50',
    badge: 'bg-emerald-600/30 text-emerald-200 border-emerald-500/40',
  },
];

const ACTS: { act: 1 | 2 | 3; title: string; subtitle: string; accent: string }[] = [
  {
    act: 1,
    title: 'Act I — The Exordium',
    subtitle: 'First encounters, Gremlin Nob, Lagavulin, Sentries, Act I Bosses',
    accent: 'border-emerald-500/40 hover:border-emerald-400 bg-emerald-950/20',
  },
  {
    act: 2,
    title: 'Act II — The City',
    subtitle: 'Full HP heal at start of Act • Use Manual / Quick Tracking',
    accent: 'border-amber-500/40 hover:border-amber-400 bg-amber-950/20',
  },
  {
    act: 3,
    title: 'Act III — The Beyond',
    subtitle: 'Full HP heal at start of Act • Final ascent to the Act III Boss',
    accent: 'border-purple-500/40 hover:border-purple-400 bg-purple-950/20',
  },
];

export function StartScreen({ savedState, onResumeSaved, onStartRun }: StartScreenProps) {
  const [mode, setMode] = useState<'home' | 'new' | 'load'>('home');
  const [selectedAct, setSelectedAct] = useState<1 | 2 | 3>(1);
  const [playerCount, setPlayerCount] = useState<1 | 2>(2);
  const [lanes, setLanes] = useState<CharacterId[]>(['ironclad', 'silent']);

  const activeLanes = lanes.slice(0, playerCount);

  const setLaneCharacter = (rowIndex: number, charId: CharacterId) => {
    setLanes((prev) => {
      const next = [...prev];
      const otherIndex = rowIndex === 0 ? 1 : 0;
      if (playerCount === 2 && next[otherIndex] === charId) {
        // Auto-swap so both players have distinct characters
        next[otherIndex] = next[rowIndex]!;
      }
      next[rowIndex] = charId;
      return next;
    });
  };

  const swapLanes = () => {
    setLanes((prev) => [prev[1] ?? 'silent', prev[0] ?? 'ironclad']);
  };

  const launch = (act: 1 | 2 | 3) => {
    const players = activeLanes.map((charId, row) => {
      const meta = AVAILABLE_CHARACTERS.find((c) => c.id === charId)!;
      return {
        id: `${charId}_${row}`,
        name: meta.name,
        character: charId,
        row,
        hp: meta.hp,
        maxHp: meta.hp,
      };
    });
    onStartRun({
      act,
      players,
      openSetupImmediately: true,
    });
  };

  return (
    <div className="min-h-full bg-[#080c14] text-slate-100 flex flex-col items-center justify-center p-4 sm:p-8 relative overflow-hidden">
      {/* Subtle atmospheric Spire glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[700px] h-[340px] rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 rounded-full bg-rose-600/10 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full bg-emerald-600/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-3xl space-y-6">
        {/* Title Emblem */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/35 bg-amber-500/10 px-3.5 py-1 text-xs font-bold text-amber-300">
            <Flame className="w-3.5 h-3.5" /> Board Game Companion • Rules v2.27
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            Slay the Spire
            <span className="block text-lg sm:text-xl font-bold text-amber-400 mt-1">
              Tabletop Combat &amp; Token Tracker
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
            Keep your cards on the table. Let the app guide each turn step, roll the die, light up relics, and crunch Strength, Weak, Vulnerable, Block, and Poison math.
          </p>
        </div>

        {/* HOME MODE: Resume + New Game + Load Game */}
        {mode === 'home' && (
          <div className="space-y-3">
            {savedState && (
              <button
                type="button"
                onClick={onResumeSaved}
                className="w-full text-left rounded-2xl border border-amber-400/60 bg-gradient-to-r from-amber-500/15 via-slate-900 to-slate-900 hover:border-amber-300 p-4 transition active:scale-[0.99] shadow-lg shadow-amber-950/30 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Play className="w-3.5 h-3.5 fill-amber-300" /> Continue Current Session
                  </div>
                  <div className="font-bold text-base text-white">
                    Act {savedState.act ?? 1} • Round {savedState.round} ({savedState.phase.replace(/_/g, ' ')})
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    {savedState.players.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1 bg-slate-950/80 border border-slate-700 px-2 py-0.5 rounded-lg"
                      >
                        <Heart className="w-3 h-3 text-rose-400 fill-rose-500" />
                        {p.name}: {p.hp}/{p.maxHp}
                      </span>
                    ))}
                    <span className="text-slate-400">
                      • {savedState.enemies.filter((e) => !e.dead).length} active enemies
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-amber-300 shrink-0" />
              </button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedAct(1);
                  setMode('new');
                }}
                className="group text-left rounded-2xl border border-slate-700/80 bg-slate-900/90 hover:border-rose-400/70 hover:bg-slate-900 p-5 transition active:scale-[0.99] flex flex-col justify-between gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-300 group-hover:scale-105 transition">
                  <PlusCircle className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white flex items-center justify-between">
                    New Game
                    <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-rose-300 transition" />
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Start fresh at Act I. Choose your characters (Ironclad / Silent) and assign Row 1 &amp; Row 2 lanes.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedAct(2);
                  setMode('load');
                }}
                className="group text-left rounded-2xl border border-slate-700/80 bg-slate-900/90 hover:border-emerald-400/70 hover:bg-slate-900 p-5 transition active:scale-[0.99] flex flex-col justify-between gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 group-hover:scale-105 transition">
                  <FolderOpen className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white flex items-center justify-between">
                    Load Game (Select Act)
                    <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-300 transition" />
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Resuming a saved physical run? Pick Act I, II, or III, set your characters &amp; lanes, and jump straight into combat.
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* NEW GAME or LOAD GAME CONFIGURATION */}
        {(mode === 'new' || mode === 'load') && (
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/95 p-5 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                  {mode === 'new' ? (
                    <>
                      <Swords className="w-5 h-5 text-rose-400" /> New Game — Characters &amp; Lanes
                    </>
                  ) : (
                    <>
                      <FolderOpen className="w-5 h-5 text-emerald-400" /> Load Game — Select Act &amp; Lanes
                    </>
                  )}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  No deck entry needed — just pick who is sitting in Row 1 (Top) and Row 2 (Bottom).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode('home')}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
              >
                ← Back
              </button>
            </div>

            {/* Act Selection (shown prominently in Load Game, locked to Act I or switchable) */}
            {mode === 'load' && (
              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                  1. Which Act are you loading?
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ACTS.map((item) => {
                    const active = selectedAct === item.act;
                    return (
                      <button
                        key={item.act}
                        type="button"
                        onClick={() => setSelectedAct(item.act)}
                        className={`text-left rounded-xl border p-3 transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/50'
                            : item.accent
                        }`}
                      >
                        <div className="font-extrabold text-sm text-white">{item.title}</div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-snug">{item.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Player Count & Lane Selection */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  {mode === 'load' ? '2. Characters & Lanes' : 'Characters & Lanes'}
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex rounded-xl bg-slate-950 border border-slate-800 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setPlayerCount(2)}
                      className={`px-3 py-1 rounded-lg font-bold ${
                        playerCount === 2 ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                      }`}
                    >
                      2 Players (Co-op)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlayerCount(1)}
                      className={`px-3 py-1 rounded-lg font-bold ${
                        playerCount === 1 ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                      }`}
                    >
                      1 Player (Solo)
                    </button>
                  </div>
                  {playerCount === 2 && (
                    <button
                      type="button"
                      onClick={swapLanes}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5 text-amber-400" /> Swap Lanes
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                {activeLanes.map((charId, rowIdx) => {
                  const chosen = AVAILABLE_CHARACTERS.find((c) => c.id === charId)!;
                  return (
                    <div
                      key={rowIdx}
                      className={`rounded-2xl border bg-gradient-to-r p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${chosen.color}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          {getCharacterArt(chosen.id) ? (
                            <img
                              src={getCharacterArt(chosen.id)}
                              alt={chosen.name}
                              className="h-14 w-14 rounded-xl object-cover border-2 border-slate-700 shadow-md"
                            />
                          ) : (
                            <span className="inline-flex h-14 w-14 items-center justify-center rounded-xl bg-slate-950/80 border border-slate-700 font-black text-sm text-amber-300">
                              R{rowIdx + 1}
                            </span>
                          )}
                          <span className="absolute -bottom-1 -right-1 rounded-md bg-slate-950 border border-amber-500/50 px-1.5 text-[10px] font-black text-amber-300">
                            R{rowIdx + 1}
                          </span>
                        </div>
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            {rowIdx === 0
                              ? 'Row 1 (Top Lane — Enemies act 1st)'
                              : 'Row 2 (Bottom Lane — Elites spawn here)'}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="font-extrabold text-base text-white">{chosen.name}</span>
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-300">
                              <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" /> {chosen.hp} HP
                            </span>
                            <span className="text-xs text-slate-400 hidden sm:inline">• {chosen.ability}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {AVAILABLE_CHARACTERS.map((char) => (
                          <button
                            key={char.id}
                            type="button"
                            onClick={() => setLaneCharacter(rowIdx, char.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                              char.id === charId
                                ? char.badge
                                : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-white'
                            }`}
                          >
                            {char.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-sky-400" /> Block cap 20
                </span>
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Zero deck admin
                </span>
              </div>
              <button
                type="button"
                onClick={() => launch(mode === 'new' ? 1 : selectedAct)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 px-5 py-2.5 text-sm font-black text-slate-950 shadow-lg active:scale-95"
              >
                {mode === 'new'
                  ? 'Start Act I & Setup Encounter →'
                  : `Load Act ${selectedAct} & Setup Encounter →`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

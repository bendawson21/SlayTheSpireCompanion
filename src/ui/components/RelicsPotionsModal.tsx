import { Check, FlaskConical, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { POTIONS, RELICS } from '../../data/index.ts';
import type { PlayerState } from '../../engine/types.ts';

interface RelicsPotionsModalProps {
  players: PlayerState[];
  initialPlayerId: string;
  onClose: () => void;
  onUpdatePlayerItems: (
    playerId: string,
    updates: { relicIds?: string[]; potionIds?: string[] },
  ) => void;
}

export function RelicsPotionsModal({
  players,
  initialPlayerId,
  onClose,
  onUpdatePlayerItems,
}: RelicsPotionsModalProps) {
  const [selectedPlayerId, setSelectedPlayerId] = useState(initialPlayerId);
  const [section, setSection] = useState<'relics' | 'potions'>('relics');

  const player = players.find((p) => p.id === selectedPlayerId) ?? players[0]!;

  const toggleRelic = (relicId: string) => {
    const has = player.relicIds.includes(relicId);
    const nextRelics = has
      ? player.relicIds.filter((id) => id !== relicId)
      : [...player.relicIds, relicId];
    onUpdatePlayerItems(player.id, { relicIds: nextRelics });
  };

  const addPotion = (potionId: string) => {
    if (player.potionIds.length >= 3) return;
    onUpdatePlayerItems(player.id, { potionIds: [...player.potionIds, potionId] });
  };

  const removePotionAt = (index: number) => {
    onUpdatePlayerItems(player.id, {
      potionIds: player.potionIds.filter((_, i) => i !== index),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2">
            {players.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPlayerId(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  p.id === player.id
                    ? p.character === 'ironclad'
                      ? 'bg-rose-600 text-white border-rose-400'
                      : 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-slate-900 text-slate-400 border-slate-700'
                }`}
              >
                {p.name}
              </button>
            ))}

            <div className="h-5 w-px bg-slate-800 mx-1" />

            <button
              type="button"
              onClick={() => setSection('relics')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                section === 'relics'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              Relics ({player.relicIds.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('potions')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                section === 'potions'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              Potions ({player.potionIds.length}/3)
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {section === 'relics' ? (
            <>
              <p className="text-xs text-slate-400">
                Toggle the Relics {player.name} owns. Any <strong>Die Relics</strong> will automatically light up and apply in Step 2 whenever their number is rolled!
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {Object.values(RELICS).map((relic) => {
                  const owned = player.relicIds.includes(relic.id);
                  return (
                    <button
                      key={relic.id}
                      type="button"
                      onClick={() => toggleRelic(relic.id)}
                      className={`text-left rounded-xl border p-3 transition ${
                        owned
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-white flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                          {relic.name}
                        </span>
                        {owned && <Check className="w-4 h-4 text-amber-300" />}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1">{relic.text}</p>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {relic.trigger === 'die' && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            🎲 Die: {relic.dieFaces?.join(', ')}
                          </span>
                        )}
                        {relic.isBossRelic && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                            Boss Relic
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <h3 className="text-xs font-bold uppercase text-slate-400 mb-2">
                  Held Potions ({player.potionIds.length} / 3 max)
                </h3>
                {player.potionIds.length === 0 ? (
                  <p className="text-xs text-slate-500">No potions held. Tap any potion below to add.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {player.potionIds.map((pid, idx) => (
                      <div
                        key={`${pid}_${idx}`}
                        className="inline-flex items-center gap-2 rounded-lg bg-violet-500/20 border border-violet-400/40 px-2.5 py-1 text-xs font-bold text-violet-200"
                      >
                        <FlaskConical className="w-3.5 h-3.5" />
                        {POTIONS[pid]?.name ?? pid}
                        <button
                          type="button"
                          onClick={() => removePotionAt(idx)}
                          className="text-violet-300 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {Object.values(POTIONS).map((pot) => (
                  <button
                    key={pot.id}
                    type="button"
                    disabled={player.potionIds.length >= 3}
                    onClick={() => addPotion(pot.id)}
                    className="text-left rounded-xl border border-slate-800 bg-slate-950/60 hover:border-violet-400 disabled:opacity-40 p-2.5 transition"
                  >
                    <div className="font-bold text-xs text-violet-200 flex items-center gap-1.5">
                      <FlaskConical className="w-3.5 h-3.5 text-violet-400" />
                      {pot.name}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">{pot.text}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

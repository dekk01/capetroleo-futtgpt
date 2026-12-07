import { ArrowLeft, Coins, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { getUpgradePrice, UPGRADE_DEFS } from '../data/catalog';
import { evaluateAchievements } from '../storage/saveManager';
import { SaveData, UpgradeKey } from '../types/game';

interface UpgradesViewProps {
  save: SaveData;
  onUpdateSave: (next: SaveData) => void;
  onBack: () => void;
}

export function UpgradesView({ save, onUpdateSave, onBack }: UpgradesViewProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleUpgrade = (key: UpgradeKey, basePrice: number, maxLevel: number, name: string) => {
    const current = save.upgrades[key];
    if (current >= maxLevel) return;

    const price = getUpgradePrice(basePrice, current);
    if (save.coins < price) {
      soundEngine.playError();
      setFeedback(`Monedas insuficientes para mejorar ${name}.`);
      setTimeout(() => setFeedback(null), 2200);
      return;
    }

    soundEngine.playPurchase();
    let updated: SaveData = {
      ...save,
      coins: save.coins - price,
      upgrades: {
        ...save.upgrades,
        [key]: current + 1,
      },
    };
    updated = evaluateAchievements(updated).updated;
    onUpdateSave(updated);
    setFeedback(`${name} mejorado al nivel ${current + 1}.`);
    setTimeout(() => setFeedback(null), 2200);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen w-full max-w-5xl mx-auto px-6 py-6 md:px-10 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              soundEngine.playClick();
              onBack();
            }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 border border-white/10 hover:border-white/25 text-slate-200 text-sm font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menú</span>
          </button>
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-wide text-white">
              MEJORAS DEL JUGADOR
            </h2>
            <p className="text-xs text-slate-400">
              Cada mejora tiene impacto físico real dentro de todos los partidos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 bg-slate-900/90 border border-amber-500/30 rounded-xl px-4 py-2">
          <Coins className="w-5 h-5 text-amber-400" />
          <span className="font-mono-num text-lg font-bold text-amber-300">
            {save.coins.toLocaleString('es-AR')}
          </span>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-xl bg-slate-900 border border-emerald-500/40 text-sm text-emerald-300 font-medium">
          {feedback}
        </div>
      )}

      <div className="space-y-4">
        {UPGRADE_DEFS.map((u) => {
          const level = save.upgrades[u.key];
          const isMax = level >= u.maxLevel;
          const price = getUpgradePrice(u.basePrice, level);
          const canAfford = save.coins >= price;

          return (
            <div
              key={u.key}
              className="bg-slate-900/80 border border-white/10 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-5"
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                  <h3 className="font-display text-2xl font-bold text-white">{u.name}</h3>
                  <span className="font-mono-num text-xs text-emerald-400 font-semibold">
                    Nivel {level}/{u.maxLevel} · {u.effectText(level)}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{u.description}</p>

                {/* 10-step level bar */}
                <div className="grid grid-cols-10 gap-1.5 pt-1 max-w-md">
                  {Array.from({ length: u.maxLevel }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-2.5 rounded-sm transition-colors ${
                        idx < level ? 'bg-emerald-400' : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                {!isMax && (
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">Siguiente nivel</div>
                    <div className="font-mono-num text-base font-bold text-amber-300">{price} monedas</div>
                  </div>
                )}

                <button
                  onClick={() => handleUpgrade(u.key, u.basePrice, u.maxLevel, u.name)}
                  disabled={isMax}
                  className={`px-6 py-3 rounded-xl font-display text-lg font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isMax
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                      : canAfford
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 text-slate-400 border border-white/10 hover:bg-slate-700'
                  }`}
                >
                  {isMax ? 'NIVEL MÁXIMO' : 'MEJORAR'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

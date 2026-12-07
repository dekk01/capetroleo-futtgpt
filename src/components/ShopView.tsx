import { ArrowLeft, Check, Coins, Lock, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { SHOP_ITEMS, STADIUMS } from '../data/catalog';
import { evaluateAchievements } from '../storage/saveManager';
import { SaveData, ShopItem } from '../types/game';
import { ClubBadgePreview } from './ClubBadgePreview';

interface ShopViewProps {
  save: SaveData;
  onUpdateSave: (next: SaveData) => void;
  onBack: () => void;
}

type CategoryTab = 'all' | ShopItem['category'];

const TABS: { id: CategoryTab; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'shapes', label: 'Formas' },
  { id: 'patterns', label: 'Uniformes' },
  { id: 'colors', label: 'Colores' },
  { id: 'balls', label: 'Pelotas' },
  { id: 'stadiums', label: 'Estadios' },
  { id: 'effects', label: 'Estelas' },
  { id: 'exclusives', label: 'Exclusivos' },
];

export function ShopView({ save, onUpdateSave, onBack }: ShopViewProps) {
  const [tab, setTab] = useState<CategoryTab>('all');
  const [toast, setToast] = useState<string | null>(null);

  const items = tab === 'all' ? SHOP_ITEMS : SHOP_ITEMS.filter((i) => i.category === tab);

  const isUnlocked = (item: ShopItem) => save.unlockedItems.includes(item.id);

  const isEquipped = (item: ShopItem): boolean => {
    const p = item.payload;
    if (p.shape) return save.club.shape === p.shape;
    if (p.pattern) return save.club.pattern === p.pattern;
    if (p.colorHex) {
      return (
        save.club.primaryColor.toLowerCase() === p.colorHex.toLowerCase() &&
        save.club.secondaryColor.toLowerCase() === (p.colorSecondary || '').toLowerCase()
      );
    }
    if (p.ballId) return save.club.ballId === p.ballId;
    if (p.stadiumId) return save.club.stadiumId === p.stadiumId;
    if (p.trailId) return save.club.trailId === p.trailId;
    if (p.celebrationId) return save.club.celebrationId === p.celebrationId;
    return false;
  };

  const applyEquip = (current: SaveData, item: ShopItem): SaveData => {
    const p = item.payload;
    const nextClub = { ...current.club };
    if (p.shape) nextClub.shape = p.shape;
    if (p.pattern) nextClub.pattern = p.pattern;
    if (p.colorHex) {
      nextClub.primaryColor = p.colorHex;
      if (p.colorSecondary) nextClub.secondaryColor = p.colorSecondary;
    }
    if (p.ballId) nextClub.ballId = p.ballId;
    if (p.stadiumId) nextClub.stadiumId = p.stadiumId;
    if (p.trailId) nextClub.trailId = p.trailId;
    if (p.celebrationId) nextClub.celebrationId = p.celebrationId;
    return { ...current, club: nextClub };
  };

  const handleAction = (item: ShopItem) => {
    if (isUnlocked(item)) {
      soundEngine.playClick();
      const updated = applyEquip(save, item);
      onUpdateSave(updated);
      setToast(`${item.name} equipado en tu club.`);
      setTimeout(() => setToast(null), 2200);
      return;
    }

    if (save.coins < item.price) {
      soundEngine.playError();
      setToast(`Necesitas ${item.price - save.coins} monedas más para comprar ${item.name}.`);
      setTimeout(() => setToast(null), 2400);
      return;
    }

    soundEngine.playPurchase();
    let updated: SaveData = {
      ...save,
      coins: save.coins - item.price,
      unlockedItems: [...save.unlockedItems, item.id],
    };
    updated = applyEquip(updated, item);
    const ach = evaluateAchievements(updated);
    updated = ach.updated;

    onUpdateSave(updated);
    setToast(`¡Compraste y equipaste ${item.name}!`);
    setTimeout(() => setToast(null), 2500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen w-full max-w-6xl mx-auto px-6 py-6 md:px-10 space-y-6"
    >
      {/* Header */}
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
            <h2 className="font-display text-3xl font-extrabold tracking-wide text-white">TIENDA DEL CLUB</h2>
            <p className="text-xs text-slate-400">Desbloquea formas, uniformes, estadios, pelotas y celebraciones</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 bg-slate-900/90 border border-amber-500/30 rounded-xl px-4 py-2">
          <Coins className="w-5 h-5 text-amber-400" />
          <span className="font-mono-num text-lg font-bold text-amber-300">
            {save.coins.toLocaleString('es-AR')}
          </span>
        </div>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div className="px-4 py-3 rounded-xl bg-slate-900 border border-emerald-500/40 text-sm text-emerald-300 font-medium">
          {toast}
        </div>
      )}

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-900/75 p-1.5 rounded-xl border border-white/10">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              soundEngine.playClick();
              setTab(t.id);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Items Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const unlocked = isUnlocked(item);
          const equipped = isEquipped(item);
          const affordable = save.coins >= item.price;

          return (
            <div
              key={item.id}
              className={`flex flex-col justify-between p-4 rounded-2xl border transition-colors ${
                equipped
                  ? 'bg-emerald-950/35 border-emerald-500/50'
                  : 'bg-slate-900/80 border-white/10'
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-xl bg-slate-950/90 border border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
                  {item.payload.ballId ? (
                    <ClubBadgePreview
                      shape={save.club.shape}
                      primaryColor={save.club.primaryColor}
                      secondaryColor={save.club.secondaryColor}
                      pattern={save.club.pattern}
                      ballId={item.payload.ballId}
                      size={56}
                    />
                  ) : item.payload.stadiumId ? (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${
                          STADIUMS.find((s) => s.id === item.payload.stadiumId)?.turfDark || '#166534'
                        } 50%, ${
                          STADIUMS.find((s) => s.id === item.payload.stadiumId)?.turfLight || '#15803D'
                        } 50%)`,
                      }}
                    >
                      <div className="w-6 h-6 rounded-full border-2 border-white/80" />
                    </div>
                  ) : (
                    <ClubBadgePreview
                      shape={item.payload.shape || save.club.shape}
                      primaryColor={item.payload.colorHex || save.club.primaryColor}
                      secondaryColor={item.payload.colorSecondary || save.club.secondaryColor}
                      pattern={item.payload.pattern || save.club.pattern}
                      size={56}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-xl font-bold text-white leading-tight truncate">
                      {item.name}
                    </h3>
                    {item.exclusive && (
                      <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.description}</p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="font-mono-num text-sm font-bold text-amber-300">
                  {unlocked ? 'Desbloqueado' : `${item.price} monedas`}
                </div>

                <button
                  onClick={() => handleAction(item)}
                  disabled={equipped}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    equipped
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                      : unlocked
                      ? 'bg-slate-800 hover:bg-slate-700 text-white border border-white/15'
                      : affordable
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-slate-800/80 text-slate-400 border border-white/10 hover:bg-slate-800'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Equipado</span>
                    </>
                  ) : unlocked ? (
                    <span>Equipar</span>
                  ) : (
                    <>
                      {!affordable && <Lock className="w-3.5 h-3.5" />}
                      <span>Comprar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

import {
  Award,
  BarChart3,
  Coins,
  Play,
  Settings,
  ShoppingBag,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { xpForNextLevel } from '../storage/saveManager';
import { SaveData, ScreenId } from '../types/game';
import { ClubBadgePreview } from './ClubBadgePreview';

interface MainMenuProps {
  save: SaveData;
  onNavigate: (screen: ScreenId) => void;
  onToggleMusic: () => void;
}

export function MainMenu({ save, onNavigate, onToggleMusic }: MainMenuProps) {
  const nextXp = xpForNextLevel(save.level);
  const xpPct = Math.min(100, Math.round((save.xp / nextXp) * 100));
  const claimableMissions = save.dailyMissions.filter((m) => !m.claimed && m.progress >= m.target).length;

  const nav = (target: ScreenId) => {
    soundEngine.unlockAudio();
    soundEngine.playClick();
    onNavigate(target);
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between px-6 py-6 md:px-12 md:py-8 max-w-6xl mx-auto">
      {/* Top Bar: Club Identity, Level & Coins, Music Control */}
      <motion.header
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5"
      >
        <div className="flex items-center gap-4">
          <div className="bg-slate-900/80 border border-white/10 rounded-xl p-1.5">
            <ClubBadgePreview
              shape={save.club.shape}
              primaryColor={save.club.primaryColor}
              secondaryColor={save.club.secondaryColor}
              pattern={save.club.pattern}
              size={52}
            />
          </div>
          <div>
            <div className="text-lg font-bold text-white tracking-tight">{save.club.name}</div>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="font-mono-num text-emerald-400 font-semibold">Nivel {save.level}</span>
              <span aria-hidden="true">·</span>
              <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${xpPct}%` }} />
              </div>
              <span className="font-mono-num">{save.xp}/{nextXp} XP</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5 bg-slate-900/85 border border-amber-500/30 rounded-xl px-4 py-2.5">
            <Coins className="w-5 h-5 text-amber-400" />
            <div className="text-right">
              <div className="text-[11px] text-slate-400 leading-none">Saldo</div>
              <div className="font-mono-num text-lg font-bold text-amber-300 leading-tight">
                {save.coins.toLocaleString('es-AR')}
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.unlockAudio();
              soundEngine.playClick();
              onToggleMusic();
            }}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-900/85 border border-white/10 hover:border-emerald-400/50 text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title={save.settings.musicEnabled ? 'Silenciar música' : 'Activar música'}
          >
            {save.settings.musicEnabled ? (
              <Volume2 className="w-5 h-5 text-emerald-400" />
            ) : (
              <VolumeX className="w-5 h-5 text-slate-500" />
            )}
            <span className="text-xs font-medium hidden sm:inline">
              {save.settings.musicEnabled ? 'Música Activa' : 'Música Silenciada'}
            </span>
          </button>
        </div>
      </motion.header>

      {/* Center Hero Logo & Main Menu Navigation */}
      <main className="my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left: Spectacular FUTTGPT 3.0 Logo & Career Summary */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="space-y-3">
            <div className="text-sm font-medium text-emerald-400 tracking-wide">
              Fútbol Arcade 2D · Temporada Oficial
            </div>
            <h1 className="font-display text-6xl sm:text-7xl md:text-8xl font-extrabold italic tracking-tight text-white leading-[0.92]">
              FUTT<span className="text-emerald-400">GPT</span>{' '}
              <span className="text-amber-400">3.0</span>
            </h1>
            <p className="text-slate-300 text-base sm:text-lg max-w-xl leading-relaxed">
              Dirige tu club en la cancha, domina la física del balón, conquista torneos y campeonatos y mejora tus atributos para convertirte en leyenda.
            </p>
          </div>

          {/* Primary Play Action */}
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              onClick={() => nav('SETUP')}
              onMouseEnter={() => soundEngine.playHover()}
              className="group relative flex items-center gap-3 px-8 py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-2xl font-extrabold tracking-wide transition-all duration-150 active:scale-[0.98] shadow-lg shadow-emerald-500/25 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-6 h-6 fill-slate-950 transition-transform group-hover:translate-x-0.5" />
              <span>JUGAR</span>
            </button>

            <button
              onClick={() => nav('SHOP')}
              onMouseEnter={() => soundEngine.playHover()}
              className="flex items-center gap-2.5 px-6 py-4 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 hover:border-amber-400/50 text-white font-display text-xl font-bold tracking-wide transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-5 h-5 text-amber-400" />
              <span>TIENDA</span>
            </button>
          </div>

          {/* Career Snapshot Strip */}
          <div className="pt-4 grid grid-cols-3 sm:grid-cols-4 gap-4 border-t border-white/10 max-w-xl">
            <div>
              <div className="text-xs text-slate-400">Partidos</div>
              <div className="font-mono-num text-2xl font-bold text-white">{save.stats.matchesPlayed}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Victorias</div>
              <div className="font-mono-num text-2xl font-bold text-emerald-400">{save.stats.wins}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Goles</div>
              <div className="font-mono-num text-2xl font-bold text-white">{save.stats.goalsScored}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Mejor Racha</div>
              <div className="font-mono-num text-2xl font-bold text-amber-400">{save.stats.bestWinStreak}</div>
            </div>
          </div>
        </motion.div>

        {/* Right: Commercial Menu Action Stack */}
        <motion.nav
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.15 }}
          className="lg:col-span-5 flex flex-col gap-3"
        >
          <MenuCardButton
            icon={<TrendingUp className="w-5 h-5 text-emerald-400" />}
            title="MEJORAS"
            subtitle="Velocidad, potencia de tiro, control y recuperación"
            onClick={() => nav('UPGRADES')}
          />
          <MenuCardButton
            icon={<BarChart3 className="w-5 h-5 text-sky-400" />}
            title="ESTADÍSTICAS"
            subtitle={
              claimableMissions > 0
                ? `${claimableMissions} misión(es) lista(s) para reclamar · Récords y logros`
                : 'Historial de carrera, misiones diarias y logros'
            }
            highlight={claimableMissions > 0}
            onClick={() => nav('STATS')}
          />
          <MenuCardButton
            icon={<Settings className="w-5 h-5 text-slate-300" />}
            title="CONFIGURACIÓN"
            subtitle="Audio, pantalla completa, calidad gráfica y controles"
            onClick={() => nav('SETTINGS')}
          />
          <MenuCardButton
            icon={<Award className="w-5 h-5 text-amber-400" />}
            title="CRÉDITOS"
            subtitle="Información del proyecto y características de FUTTGPT 3.0"
            onClick={() => nav('CREDITS')}
          />
        </motion.nav>
      </main>

      {/* Clean Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4 text-xs text-slate-400">
        <div>Controles: WASD o Flechas para mover · ESPACIO para patear · SHIFT para sprint</div>
        <div>Guardado automático en navegador</div>
      </footer>
    </div>
  );
}

function MenuCardButton({
  icon,
  title,
  subtitle,
  highlight,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => soundEngine.playHover()}
      className={`w-full text-left flex items-center gap-4 px-5 py-4 rounded-xl border transition-all duration-150 hover:translate-x-1 cursor-pointer ${
        highlight
          ? 'bg-emerald-950/50 border-emerald-500/45 hover:bg-emerald-900/50'
          : 'bg-slate-900/80 border-white/10 hover:border-white/25 hover:bg-slate-800/85'
      }`}
    >
      <div className="p-2.5 rounded-lg bg-slate-950/80 border border-white/10 shrink-0">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="font-display text-xl font-bold tracking-wide text-white leading-tight">{title}</div>
        <div className="text-xs text-slate-400 truncate mt-0.5">{subtitle}</div>
      </div>
    </button>
  );
}

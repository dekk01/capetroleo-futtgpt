import { ArrowLeft, Award, CheckCircle2, Coins, Flame, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { ACHIEVEMENTS } from '../data/catalog';
import { addXpAndCheckLevel, xpForNextLevel } from '../storage/saveManager';
import { SaveData } from '../types/game';

interface StatsViewProps {
  save: SaveData;
  onUpdateSave: (next: SaveData) => void;
  onBack: () => void;
}

export function StatsView({ save, onUpdateSave, onBack }: StatsViewProps) {
  const nextXp = xpForNextLevel(save.level);
  const winRate =
    save.stats.matchesPlayed > 0
      ? Math.round((save.stats.wins / save.stats.matchesPlayed) * 100)
      : 0;

  const claimMission = (missionId: string) => {
    const mission = save.dailyMissions.find((m) => m.id === missionId);
    if (!mission || mission.claimed || mission.progress < mission.target) return;

    soundEngine.playPurchase();
    let next: SaveData = {
      ...save,
      coins: save.coins + mission.rewardCoins,
      stats: {
        ...save.stats,
        coinsEarned: save.stats.coinsEarned + mission.rewardCoins,
      },
      dailyMissions: save.dailyMissions.map((m) =>
        m.id === missionId ? { ...m, claimed: true } : m
      ),
    };
    next = addXpAndCheckLevel(next, mission.rewardXp).updated;
    onUpdateSave(next);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen w-full max-w-6xl mx-auto px-6 py-6 md:px-10 space-y-8"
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
            <h2 className="font-display text-3xl font-extrabold tracking-wide text-white">
              ESTADÍSTICAS, MISIONES Y LOGROS
            </h2>
            <p className="text-xs text-slate-400">
              Historial completo de {save.club.name} · Nivel {save.level}
            </p>
          </div>
        </div>

        <div className="font-mono-num text-sm text-emerald-400">
          XP: {save.xp} / {nextXp}
        </div>
      </div>

      {/* Career Stats Grid */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-300">Resumen de Carrera</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatTile label="Partidos Jugados" value={save.stats.matchesPlayed} />
          <StatTile label="Victorias" value={save.stats.wins} accent="text-emerald-400" />
          <StatTile label="Empates" value={save.stats.draws} />
          <StatTile label="Derrotas" value={save.stats.losses} accent="text-rose-400" />
          <StatTile label="% de Victorias" value={`${winRate}%`} accent="text-amber-400" />
          <StatTile label="Goles Marcados" value={save.stats.goalsScored} accent="text-emerald-400" />
          <StatTile label="Goles Recibidos" value={save.stats.goalsConceded} />
          <StatTile label="Monedas Obtenidas" value={save.stats.coinsEarned} accent="text-amber-300" />
          <StatTile label="Mejor Racha" value={save.stats.bestWinStreak} accent="text-amber-400" />
          <StatTile label="Nivel del Jugador" value={save.level} accent="text-sky-400" />
        </div>
      </section>

      {/* Records & Special Modes */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-amber-400">
            <Flame className="w-5 h-5" />
            <h3 className="font-display text-2xl font-bold text-white">RÉCORDS PERSONALES</h3>
          </div>
          <div className="divide-y divide-white/10 text-sm">
            <RecordRow
              label="Gol más rápido"
              value={
                save.records.fastestGoalSeconds !== null
                  ? `${save.records.fastestGoalSeconds} seg`
                  : 'Sin registro'
              }
            />
            <RecordRow
              label="Disparo más potente"
              value={
                save.records.maxShotSpeedKmh > 0
                  ? `${save.records.maxShotSpeedKmh} km/h`
                  : 'Sin registro'
              }
            />
            <RecordRow
              label="Mayor diferencia de gol"
              value={`+${save.records.biggestWinMargin}`}
            />
            <RecordRow
              label="Más goles en un partido"
              value={`${save.records.mostGoalsInMatch}`}
            />
            <RecordRow
              label="Torneos ganados"
              value={`${save.stats.tournamentsWon}`}
            />
            <RecordRow
              label="Campeonatos ganados"
              value={`${save.stats.championshipsWon}`}
            />
            <RecordRow
              label="Mejor oleada Supervivencia"
              value={`Oleada ${save.stats.survivalBestWave}`}
            />
          </div>
        </div>

        {/* Daily Missions */}
        <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-400">
              <Trophy className="w-5 h-5" />
              <h3 className="font-display text-2xl font-bold text-white">MISIONES DIARIAS</h3>
            </div>
            <span className="text-xs text-slate-400">Renovación diaria</span>
          </div>

          <div className="space-y-3">
            {save.dailyMissions.map((m) => {
              const ready = !m.claimed && m.progress >= m.target;
              const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
              return (
                <div
                  key={m.id}
                  className="bg-slate-950/75 border border-white/10 rounded-xl p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">{m.title}</div>
                      <div className="text-xs text-slate-400">{m.description}</div>
                    </div>
                    <button
                      onClick={() => claimMission(m.id)}
                      disabled={!ready}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 cursor-pointer ${
                        m.claimed
                          ? 'bg-slate-800 text-slate-500 cursor-default'
                          : ready
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          : 'bg-slate-900 text-amber-300 border border-white/10 cursor-default'
                      }`}
                    >
                      {m.claimed ? 'Reclamada' : ready ? `Reclamar +${m.rewardCoins}` : `+${m.rewardCoins} mon.`}
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="font-mono-num text-xs text-slate-300">
                      {Math.min(m.progress, m.target)}/{m.target}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Achievements */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <h3 className="font-display text-2xl font-bold text-white">LOGROS DESBLOQUEABLES</h3>
          </div>
          <span className="font-mono-num text-xs text-slate-400">
            {save.unlockedAchievements.length} / {ACHIEVEMENTS.length} completados
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ACHIEVEMENTS.map((a) => {
            const unlocked = save.unlockedAchievements.includes(a.id);
            return (
              <div
                key={a.id}
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  unlocked
                    ? 'bg-emerald-950/30 border-emerald-500/40'
                    : 'bg-slate-900/60 border-white/10 opacity-75'
                }`}
              >
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    unlocked ? 'text-emerald-400' : 'text-slate-600'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-white">{a.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{a.description}</div>
                  <div className="flex items-center gap-1 text-xs font-mono-num text-amber-300 mt-2">
                    <Coins className="w-3.5 h-3.5" />
                    <span>+{a.rewardCoins} monedas</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </motion.div>
  );
}

function StatTile({
  label,
  value,
  accent = 'text-white',
}: {
  label: string;
  value: string | number;
  accent?: string;
}) {
  return (
    <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`font-mono-num text-2xl font-bold mt-1 ${accent}`}>{value}</div>
    </div>
  );
}

function RecordRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-2.5 flex items-center justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono-num font-semibold text-white">{value}</span>
    </div>
  );
}

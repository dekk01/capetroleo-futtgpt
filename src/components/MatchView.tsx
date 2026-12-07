import {
  ArrowRight,
  Coins,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Video,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { ACHIEVEMENTS, RIVAL_TEAMS } from '../data/catalog';
import { HudSnapshot, MatchEngine } from '../engine/matchEngine';
import { ARENA_H, ARENA_W } from '../engine/renderer';
import { MatchConfig, MatchResultSummary, SaveData } from '../types/game';
import { ClubBadgePreview } from './ClubBadgePreview';

interface MatchViewProps {
  save: SaveData;
  config: MatchConfig;
  onCompleteMatch: (summary: MatchResultSummary) => MatchResultSummary;
  onRematch: (nextConfig?: MatchConfig) => void;
  onExitToMenu: () => void;
}

export function MatchView({
  save,
  config,
  onCompleteMatch,
  onRematch,
  onExitToMenu,
}: MatchViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MatchEngine | null>(null);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<MatchResultSummary | null>(null);
  const [hud, setHud] = useState<HudSnapshot>({
    playerScore: config.startPlayerScore ?? 0,
    rivalScore: config.startRivalScore ?? 0,
    timeRemaining: config.durationSeconds,
    elapsedSeconds: 0,
    isGoalPause: false,
    isReplaying: false,
    goalScorer: null,
    lastGoalSpeedKmh: 0,
    stamina: 1,
    kickCharge: 0,
    trainingScore: 0,
    isFinished: false,
  });

  const rival = RIVAL_TEAMS.find((r) => r.id === config.rivalId) || RIVAL_TEAMS[0];

  useEffect(() => {
    soundEngine.unlockAudio();
    soundEngine.startMusic(config.musicTrack);
    soundEngine.startStadiumAmbience();
    soundEngine.playWhistle('kickoff');

    const engine = new MatchEngine(save, config, {
      onHudUpdate: (snap) => setHud(snap),
      onMatchFinish: (rawSummary) => {
        const enriched = onCompleteMatch(rawSummary);
        setResult(enriched);
      },
    });
    engineRef.current = engine;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        setPaused((prev) => {
          const next = !prev;
          engine.setPaused(next);
          return next;
        });
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      engine.setKey(e.code, true);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      engine.setKey(e.code, false);
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      engine.update(dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        engine.render(ctx);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      soundEngine.stopStadiumAmbience();
    };
    // Intentionally run once per match mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const togglePause = () => {
    if (result) return;
    soundEngine.playClick();
    setPaused((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  };

  const formatClock = (sec: number) => {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const handleNextSurvivalWave = () => {
    const nextWave = (config.survivalWave || 1) + 1;
    const nextRival = RIVAL_TEAMS[Math.min(RIVAL_TEAMS.length - 1, nextWave - 1)];
    const nextDiff = nextWave >= 6 ? 'legend' : nextWave >= 4 ? 'hard' : 'normal';
    onRematch({
      ...config,
      rivalId: nextRival.id,
      difficulty: nextDiff,
      survivalWave: nextWave,
    });
  };

  return (
    <div className="min-h-screen w-full bg-[#050911] flex flex-col items-center justify-between p-3 md:p-5 select-none">
      {/* Top Broadcast Scoreboard HUD */}
      <header className="w-full max-w-[1200px] flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-white/10 rounded-xl px-4 py-2.5">
        {/* Left: Player Club */}
        <div className="flex items-center gap-3 min-w-0">
          <ClubBadgePreview
            shape={save.club.shape}
            primaryColor={save.club.primaryColor}
            secondaryColor={save.club.secondaryColor}
            pattern={save.club.pattern}
            size={38}
          />
          <div className="min-w-0">
            <div className="font-display text-xl font-bold text-white truncate leading-none">
              {save.club.name}
            </div>
            <div className="text-[11px] text-emerald-400">
              Local · {config.mode === 'training' ? 'Práctica' : config.teamFormat || '1v1'}
            </div>
          </div>
        </div>

        {/* Center Score & Match Clock */}
        <div className="flex items-center gap-4">
          {config.mode === 'training' ? (
            <div className="flex items-center gap-4 px-5 py-1.5 rounded-lg bg-slate-950 border border-white/10">
              <div className="text-xs text-slate-400">Entrenamiento</div>
              <div className="font-mono-num text-2xl font-bold text-amber-400">
                {hud.trainingScore} pts
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 px-4 py-1.5 rounded-lg bg-slate-950 border border-white/10">
              <span className="font-mono-num text-3xl font-extrabold text-white">
                {hud.playerScore}
              </span>
              <div className="px-2.5 py-0.5 rounded bg-slate-900 border border-white/10 text-center">
                {config.mode === 'ten_goals' ? (
                  <span className="font-mono-num text-sm font-bold text-amber-400">META 10</span>
                ) : (
                  <span className="font-mono-num text-base font-bold text-emerald-400">
                    {formatClock(hud.timeRemaining)}
                  </span>
                )}
              </div>
              <span className="font-mono-num text-3xl font-extrabold text-white">
                {hud.rivalScore}
              </span>
            </div>
          )}
        </div>

        {/* Right: Rival Club + Pause / Finish Training */}
        <div className="flex items-center gap-3">
          {config.mode !== 'training' && (
            <div className="flex items-center gap-2.5">
              <div className="text-right min-w-0">
                <div className="font-display text-xl font-bold text-white truncate leading-none">
                  {rival.name}
                </div>
                <div className="text-[11px] text-slate-400">
                  {config.mode === 'survival' ? `Oleada ${config.survivalWave || 1}` : rival.shortName}
                </div>
              </div>
              <ClubBadgePreview
                shape={rival.shape}
                primaryColor={rival.primaryColor}
                secondaryColor={rival.secondaryColor}
                pattern={rival.pattern}
                size={38}
              />
            </div>
          )}

          {config.mode === 'training' && (
            <button
              onClick={() => engineRef.current?.finishMatch()}
              className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              Terminar Práctica
            </button>
          )}

          <button
            onClick={togglePause}
            className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-white cursor-pointer"
            title="Pausar (ESC)"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main 2D Match Canvas */}
      <div className="relative w-full max-w-[1200px] my-auto aspect-[5/3] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-[#070B12]">
        <canvas
          ref={canvasRef}
          width={ARENA_W}
          height={ARENA_H}
          className="w-full h-full block"
        />

        {/* Goal Celebration Banner */}
        {hud.isGoalPause && !hud.isReplaying && hud.goalScorer && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="px-10 py-5 rounded-2xl bg-slate-950/90 border-2 border-amber-400 text-center shadow-2xl">
              <div className="font-display text-6xl font-extrabold italic tracking-wider text-amber-400 leading-none">
                ¡GOOOL!
              </div>
              <div className="text-sm font-semibold text-white mt-1.5">
                {hud.goalScorer === 'player' ? save.club.name : rival.name} ·{' '}
                <span className="font-mono-num text-emerald-400">{hud.lastGoalSpeedKmh} km/h</span>
              </div>
            </div>
          </div>
        )}

        {/* Slow-Motion Replay Overlay */}
        {hud.isReplaying && (
          <div className="absolute inset-x-4 top-4 flex items-center justify-between pointer-events-auto">
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-display text-lg font-extrabold tracking-wide">
              <Video className="w-4 h-4" />
              <span>REPETICIÓN · 0.5x</span>
            </div>
            <button
              onClick={() => engineRef.current?.skipReplay()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-950/90 border border-white/20 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Saltar [ESPACIO]</span>
            </button>
          </div>
        )}

        {/* Pause Modal */}
        {paused && !result && (
          <div className="absolute inset-0 bg-slate-950/85 flex items-center justify-center p-4 z-20">
            <div className="bg-slate-900 border border-white/15 rounded-2xl p-6 w-full max-w-sm space-y-4 text-center">
              <h3 className="font-display text-4xl font-extrabold text-white">PARTIDO PAUSADO</h3>
              <div className="space-y-2.5 pt-2">
                <button
                  onClick={togglePause}
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>REANUDAR</span>
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onRematch(config);
                  }}
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-display text-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-5 h-5" />
                  <span>REINICIAR PARTIDO</span>
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onExitToMenu();
                  }}
                  className="w-full py-3 rounded-xl bg-slate-950 border border-white/15 hover:border-rose-400/50 text-slate-300 font-display text-lg font-bold cursor-pointer"
                >
                  ABANDONAR AL MENÚ
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Post-Match Result & Stats Modal */}
        {result && (
          <div className="absolute inset-0 bg-slate-950/90 flex items-center justify-center p-4 z-30 overflow-y-auto">
            <div className="bg-slate-900 border border-white/15 rounded-2xl p-6 w-full max-w-2xl space-y-5 my-auto">
              <div className="text-center space-y-1">
                <div className="text-xs font-semibold text-slate-400">
                  {config.mode === 'training' ? 'Sesión Completada' : 'Final del Partido'}
                </div>
                <h3
                  className={`font-display text-5xl font-extrabold italic ${
                    result.outcome === 'win'
                      ? 'text-emerald-400'
                      : result.outcome === 'draw'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {config.mode === 'training'
                    ? 'ENTRENAMIENTO FINALIZADO'
                    : result.outcome === 'win'
                    ? '¡VICTORIA!'
                    : result.outcome === 'draw'
                    ? 'EMPATE'
                    : 'DERROTA'}
                </h3>
                {config.mode !== 'training' && (
                  <div className="font-mono-num text-3xl font-extrabold text-white pt-1">
                    {save.club.name} {result.playerScore} - {result.rivalScore} {rival.name}
                  </div>
                )}
              </div>

              {/* Rewards Strip */}
              <div className="grid grid-cols-3 gap-3 bg-slate-950/80 border border-white/10 rounded-xl p-4 text-center">
                <div>
                  <div className="text-xs text-slate-400">Monedas Ganadas</div>
                  <div className="font-mono-num text-2xl font-bold text-amber-300 flex items-center justify-center gap-1.5 mt-0.5">
                    <Coins className="w-5 h-5" />
                    <span>+{result.coinsEarned}</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Experiencia</div>
                  <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-0.5">
                    +{result.xpEarned} XP
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Nivel Club</div>
                  <div className="font-mono-num text-2xl font-bold text-sky-400 mt-0.5">
                    Nv. {result.newLevel} {result.leveledUp ? '¡SUBIÓ!' : ''}
                  </div>
                </div>
              </div>

              {/* Match Statistics */}
              {config.mode !== 'training' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
                  <div className="bg-slate-950/60 border border-white/5 rounded-lg p-2.5">
                    <div className="text-slate-400">Posesión</div>
                    <div className="font-mono-num text-base font-bold text-white mt-0.5">
                      {result.stats.playerPossessionPct}% - {100 - result.stats.playerPossessionPct}%
                    </div>
                  </div>
                  <div className="bg-slate-950/60 border border-white/5 rounded-lg p-2.5">
                    <div className="text-slate-400">Remates</div>
                    <div className="font-mono-num text-base font-bold text-white mt-0.5">
                      {result.stats.playerShots} - {result.stats.rivalShots}
                    </div>
                  </div>
                  <div className="bg-slate-950/60 border border-white/5 rounded-lg p-2.5">
                    <div className="text-slate-400">Atajadas</div>
                    <div className="font-mono-num text-base font-bold text-white mt-0.5">
                      {result.stats.playerSaves} - {result.stats.rivalSaves}
                    </div>
                  </div>
                  <div className="bg-slate-950/60 border border-white/5 rounded-lg p-2.5">
                    <div className="text-slate-400">Tiro Máx.</div>
                    <div className="font-mono-num text-base font-bold text-amber-300 mt-0.5">
                      {result.stats.maxShotKmh} km/h
                    </div>
                  </div>
                </div>
              )}

              {/* Newly Unlocked Achievements */}
              {result.newlyUnlockedAchievements.length > 0 && (
                <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3 flex items-center gap-3 text-xs text-amber-200">
                  <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <span className="font-bold">¡Nuevo(s) logro(s) desbloqueado(s)! </span>
                    {result.newlyUnlockedAchievements
                      .map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title || id)
                      .join(', ')}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {config.mode === 'survival' && result.outcome === 'win' ? (
                  <button
                    onClick={handleNextSurvivalWave}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-extrabold cursor-pointer"
                  >
                    <span>SIGUIENTE OLEADA</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                ) : (
                  <button
                    onClick={() => onRematch(config)}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xl font-extrabold cursor-pointer"
                  >
                    <RotateCcw className="w-5 h-5" />
                    <span>VOLVER A JUGAR</span>
                  </button>
                )}

                {engineRef.current?.hasLastReplay() && (
                  <button
                    onClick={() => {
                      setResult(null);
                      engineRef.current?.playManualReplay();
                    }}
                    className="flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    <Video className="w-4 h-4 text-amber-400" />
                    <span>Ver Último Gol</span>
                  </button>
                )}

                <button
                  onClick={onExitToMenu}
                  className="px-6 py-3 rounded-xl bg-slate-950 border border-white/15 hover:border-white/35 text-slate-200 font-display text-xl font-bold cursor-pointer"
                >
                  MENÚ PRINCIPAL
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Stamina & On-Screen Controls */}
      <footer className="w-full max-w-[1200px] flex flex-wrap items-center justify-between gap-4 bg-slate-900/80 border border-white/10 rounded-xl px-4 py-2.5 text-xs">
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Energía</span>
            <div className="w-28 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-75"
                style={{ width: `${Math.round(hud.stamina * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Touch / Click Fallback Controls + Keyboard Legend */}
        <div className="flex items-center gap-3">
          <button
            onMouseDown={() => engineRef.current?.setVirtualInput(0, 0, true)}
            onMouseUp={() => engineRef.current?.setVirtualInput(0, 0, false)}
            onTouchStart={(e) => {
              e.preventDefault();
              engineRef.current?.setVirtualInput(0, 0, true);
            }}
            onTouchEnd={() => engineRef.current?.setVirtualInput(0, 0, false)}
            className="md:hidden px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold"
          >
            PATEAR
          </button>
          <span className="text-slate-400">
            Mover: <strong className="text-slate-200">WASD / Flechas</strong> · Patear:{' '}
            <strong className="text-slate-200">ESPACIO</strong> · Sprint:{' '}
            <strong className="text-slate-200">SHIFT</strong> · Pausa:{' '}
            <strong className="text-slate-200">ESC</strong>
          </span>
        </div>
      </footer>
    </div>
  );
}

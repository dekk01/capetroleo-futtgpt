import {
  ArrowLeft,
  Flame,
  Medal,
  Play,
  RotateCcw,
  Shield,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  BALL_STYLES,
  CHALLENGES,
  PATTERN_LABELS,
  PRESET_COLORS,
  RIVAL_TEAMS,
  SHAPE_LABELS,
  STADIUMS,
} from '../data/catalog';
import { createNewChampionship, createNewTournament } from '../storage/saveManager';
import {
  Difficulty,
  GameModeId,
  GoalkeeperMode,
  JerseyPattern,
  MatchConfig,
  MusicTrackId,
  PlayerShape,
  SaveData,
  TeamFormat,
} from '../types/game';
import { ClubBadgePreview } from './ClubBadgePreview';

interface MatchSetupProps {
  save: SaveData;
  onUpdateSave: (next: SaveData) => void;
  onBack: () => void;
  onStartMatch: (config: MatchConfig) => void;
}

const MODES: {
  id: GameModeId;
  title: string;
  tag: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  { id: 'normal', title: 'Partido Normal', tag: 'Original', desc: 'Partido por tiempo con arquero configurable.', icon: <Play className="w-4 h-4" /> },
  { id: 'ten_goals', title: 'Partido a 10 Goles', tag: '150 Monedas', desc: 'Gana el primero en alcanzar 10 goles.', icon: <Target className="w-4 h-4" /> },
  { id: 'with_keeper', title: 'Con Arquero', tag: 'Original', desc: 'Duelo táctico con arqueros IA en ambos arcos.', icon: <Shield className="w-4 h-4" /> },
  { id: 'no_keeper', title: 'Sin Arquero', tag: 'Original', desc: 'Arcos abiertos, ataque puro y goles rápidos.', icon: <Zap className="w-4 h-4" /> },
  { id: 'extreme_keepers', title: 'Modo Extremo', tag: '2 Arqueros', desc: 'Dos arqueros debilitados por arco. Caos total.', icon: <Flame className="w-4 h-4" /> },
  { id: 'quick', title: 'Partido Rápido', tag: '60s', desc: 'Acción inmediata contra rival al azar o elegido.', icon: <Zap className="w-4 h-4" /> },
  { id: 'tournament', title: 'Torneo', tag: 'Copa 8 Clubes', desc: 'Eliminación directa: Cuartos, Semifinal y Final.', icon: <Trophy className="w-4 h-4" /> },
  { id: 'campeonato', title: 'Campeonato', tag: 'Liga 6 Clubes', desc: 'Tabla de posiciones por puntos a 5 jornadas.', icon: <Medal className="w-4 h-4" /> },
  { id: 'survival', title: 'Supervivencia', tag: 'Oleadas', desc: 'Rivales cada vez más fuertes sin perder.', icon: <Swords className="w-4 h-4" /> },
  { id: 'challenges', title: 'Desafíos', tag: 'Misiones', desc: 'Escenarios especiales con recompensas extra.', icon: <Target className="w-4 h-4" /> },
  { id: 'training', title: 'Entrenamiento', tag: 'Práctica', desc: 'Practica tiros al blanco y control sin presión.', icon: <RotateCcw className="w-4 h-4" /> },
];

const ALL_SHAPES: PlayerShape[] = [
  'circle',
  'triangle',
  'square',
  'diamond',
  'star',
  'hexagon',
  'octagon',
  'shield',
  'bolt',
  'crown',
];

const ALL_PATTERNS: JerseyPattern[] = ['solid', 'stripes', 'sash', 'halves', 'hoops', 'gradient'];

export function MatchSetup({ save, onUpdateSave, onBack, onStartMatch }: MatchSetupProps) {
  const [mode, setMode] = useState<GameModeId>('normal');
  const [rivalId, setRivalId] = useState<string>(RIVAL_TEAMS[0].id);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [duration, setDuration] = useState<number>(90);
  const [keeperMode, setKeeperMode] = useState<GoalkeeperMode>('standard');
  const [teamFormat, setTeamFormat] = useState<TeamFormat>('2v2');
  const [musicTrack, setMusicTrack] = useState<MusicTrackId>(save.settings.matchMusicTrack);
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(CHALLENGES[0].id);

  const unlockedShapes = ALL_SHAPES.filter((s) => save.unlockedItems.includes(`shape_${s}`));
  const unlockedPatterns = ALL_PATTERNS.filter((p) => save.unlockedItems.includes(`pattern_${p}`));
  const unlockedBalls = BALL_STYLES.filter((b) => b.price === 0 || save.unlockedItems.includes(`ball_${b.id}`));
  const unlockedStadiums = STADIUMS.filter((s) => s.price === 0 || save.unlockedItems.includes(`stadium_${s.id}`));

  const handleModeSelect = (nextMode: GameModeId) => {
    soundEngine.playClick();
    setMode(nextMode);
    if (nextMode === 'with_keeper') setKeeperMode('standard');
    else if (nextMode === 'no_keeper') setKeeperMode('none');
    else if (nextMode === 'extreme_keepers') setKeeperMode('extreme_dual');
    else if (nextMode === 'quick') {
      setDuration(60);
      const rand = RIVAL_TEAMS[Math.floor(Math.random() * RIVAL_TEAMS.length)];
      setRivalId(rand.id);
    }
  };

  const updateClub = (patch: Partial<SaveData['club']>) => {
    onUpdateSave({
      ...save,
      club: { ...save.club, ...patch },
    });
  };

  const getTeamDisplay = (id: string | null) => {
    if (!id) return 'Por definir';
    if (id === 'PLAYER') return save.club.name;
    return RIVAL_TEAMS.find((r) => r.id === id)?.name || id;
  };

  const handleLaunch = () => {
    soundEngine.playClick();
    if (mode === 'challenges') {
      const ch = CHALLENGES.find((c) => c.id === selectedChallengeId) || CHALLENGES[0];
      onStartMatch({
        mode: 'challenges',
        rivalId: ch.rivalId,
        difficulty: ch.difficulty,
        durationSeconds: ch.durationSeconds,
        keeperMode: ch.keeperMode,
        musicTrack,
        stadiumId: save.club.stadiumId,
        ballId: save.club.ballId,
        teamFormat,
        challengeId: ch.id,
        startPlayerScore: ch.startPlayerScore,
        startRivalScore: ch.startRivalScore,
        speedMultiplier: ch.speedMultiplier,
      });
      return;
    }

    if (mode === 'tournament') {
      let t = save.tournament;
      if (!t.active || t.championId) {
        t = createNewTournament(save.club.name);
        onUpdateSave({ ...save, tournament: t });
      }
      const nextMatch = t.matches.find(
        (m) => m.round === t.currentRound && (m.teamAId === 'PLAYER' || m.teamBId === 'PLAYER') && !m.winnerId
      );
      const opponentId = nextMatch
        ? nextMatch.teamAId === 'PLAYER'
          ? nextMatch.teamBId || RIVAL_TEAMS[0].id
          : nextMatch.teamAId || RIVAL_TEAMS[0].id
        : RIVAL_TEAMS[0].id;

      onStartMatch({
        mode: 'tournament',
        rivalId: opponentId,
        difficulty: t.currentRound === 2 ? 'hard' : difficulty,
        durationSeconds: duration,
        keeperMode,
        musicTrack,
        stadiumId: save.club.stadiumId,
        ballId: save.club.ballId,
        teamFormat,
      });
      return;
    }

    if (mode === 'campeonato') {
      let c = save.championship;
      if (!c.active || c.finished) {
        c = createNewChampionship(save);
        onUpdateSave({ ...save, championship: c });
      }
      const fixture = c.schedule.find(
        (f) => f.round === c.round && !f.played && (f.homeId === 'PLAYER' || f.awayId === 'PLAYER')
      );
      const opponentId = fixture
        ? fixture.homeId === 'PLAYER'
          ? fixture.awayId
          : fixture.homeId
        : RIVAL_TEAMS[0].id;

      onStartMatch({
        mode: 'campeonato',
        rivalId: opponentId,
        difficulty,
        durationSeconds: duration,
        keeperMode,
        musicTrack,
        stadiumId: save.club.stadiumId,
        ballId: save.club.ballId,
        teamFormat,
      });
      return;
    }

    if (mode === 'survival') {
      onStartMatch({
        mode: 'survival',
        rivalId: RIVAL_TEAMS[0].id,
        difficulty: 'normal',
        durationSeconds: 60,
        keeperMode: 'standard',
        musicTrack,
        stadiumId: save.club.stadiumId,
        ballId: save.club.ballId,
        teamFormat,
        survivalWave: 1,
      });
      return;
    }

    onStartMatch({
      mode,
      rivalId,
      difficulty,
      durationSeconds: duration,
      keeperMode,
      musicTrack,
      stadiumId: save.club.stadiumId,
      ballId: save.club.ballId,
      teamFormat,
    });
  };

  const selectedRival = RIVAL_TEAMS.find((r) => r.id === rivalId) || RIVAL_TEAMS[0];
  const tournament = save.tournament;
  const championship = save.championship;
  const playerEliminatedInTournament =
    tournament.active &&
    !tournament.championId &&
    !tournament.matches.some(
      (m) => m.round === tournament.currentRound && (m.teamAId === 'PLAYER' || m.teamBId === 'PLAYER')
    );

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
            <h2 className="font-display text-3xl font-extrabold tracking-wide text-white">
              CONFIGURAR PARTIDO
            </h2>
            <p className="text-xs text-slate-400">Personaliza tu club, elige modalidad de juego y salta a la cancha</p>
          </div>
        </div>

        <button
          onClick={handleLaunch}
          disabled={mode === 'tournament' && playerEliminatedInTournament}
          className="flex items-center gap-2.5 px-7 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-display text-xl font-extrabold tracking-wide transition-colors shadow-lg shadow-emerald-500/20 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>
            {mode === 'tournament' && tournament.active && !tournament.championId
              ? 'JUGAR SIGUIENTE RONDA'
              : mode === 'campeonato' && championship.active && !championship.finished
              ? `JUGAR JORNADA ${championship.round}`
              : 'INICIAR PARTIDO'}
          </span>
        </button>
      </div>

      {/* Mode Selector Grid */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-300">Modalidad de Juego</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => handleModeSelect(m.id)}
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-slate-900/75 border-white/10 hover:border-white/25 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className={active ? 'text-emerald-400' : 'text-slate-400'}>{m.icon}</span>
                  <span className="text-[11px] font-medium text-amber-300/90">{m.tag}</span>
                </div>
                <div className="font-display text-lg font-bold leading-tight text-white">{m.title}</div>
                <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">{m.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 2-Column Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Club Customization */}
        <section className="lg:col-span-5 bg-slate-900/80 border border-white/10 rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3.5">
              <ClubBadgePreview
                shape={save.club.shape}
                primaryColor={save.club.primaryColor}
                secondaryColor={save.club.secondaryColor}
                pattern={save.club.pattern}
                size={64}
              />
              <div>
                <div className="text-xs text-slate-400">Tu Club</div>
                <div className="font-display text-2xl font-bold text-white leading-tight">{save.club.name}</div>
                <div className="text-xs text-emerald-400">
                  {SHAPE_LABELS[save.club.shape]} · {PATTERN_LABELS[save.club.pattern]}
                </div>
              </div>
            </div>
          </div>

          {/* Club Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 block">Nombre del Club</label>
            <input
              type="text"
              maxLength={20}
              value={save.club.name}
              onChange={(e) => updateClub({ name: e.target.value || 'Mi Club FC' })}
              className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-white/15 focus:border-emerald-400 outline-none text-sm text-white"
            />
          </div>

          {/* Primary & Secondary Colors */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300 block">Color Principal</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={save.club.primaryColor}
                  onChange={(e) => updateClub({ primaryColor: e.target.value })}
                  className="w-9 h-9 rounded cursor-pointer bg-transparent border-0"
                />
                <span className="font-mono-num text-xs text-slate-300 uppercase">{save.club.primaryColor}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={`p_${c.hex}`}
                    onClick={() => updateClub({ primaryColor: c.hex })}
                    title={c.name}
                    className={`w-5 h-5 rounded-full border cursor-pointer ${
                      save.club.primaryColor.toLowerCase() === c.hex.toLowerCase()
                        ? 'border-white scale-110'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300 block">Color Secundario</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={save.club.secondaryColor}
                  onChange={(e) => updateClub({ secondaryColor: e.target.value })}
                  className="w-9 h-9 rounded cursor-pointer bg-transparent border-0"
                />
                <span className="font-mono-num text-xs text-slate-300 uppercase">{save.club.secondaryColor}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={`s_${c.hex}`}
                    onClick={() => updateClub({ secondaryColor: c.hex })}
                    title={c.name}
                    className={`w-5 h-5 rounded-full border cursor-pointer ${
                      save.club.secondaryColor.toLowerCase() === c.hex.toLowerCase()
                        ? 'border-white scale-110'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Player Shape */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300 block">Forma del Jugador</label>
            <div className="grid grid-cols-3 gap-2">
              {unlockedShapes.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    soundEngine.playClick();
                    updateClub({ shape: s });
                  }}
                  className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    save.club.shape === s
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-950/70 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {SHAPE_LABELS[s]}
                </button>
              ))}
            </div>
          </div>

          {/* Uniform Pattern */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300 block">Diseño de Uniforme</label>
            <div className="grid grid-cols-2 gap-2">
              {unlockedPatterns.map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    soundEngine.playClick();
                    updateClub({ pattern: p });
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    save.club.pattern === p
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-950/70 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {PATTERN_LABELS[p]}
                </button>
              ))}
            </div>
          </div>

          {/* Stadium & Ball */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">Estadio</label>
              <select
                value={save.club.stadiumId}
                onChange={(e) => updateClub({ stadiumId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-white/15 text-xs text-white outline-none"
              >
                {unlockedStadiums.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">Pelota</label>
              <select
                value={save.club.ballId}
                onChange={(e) => updateClub({ ballId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-white/15 text-xs text-white outline-none"
              >
                {unlockedBalls.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Right Column: Mode-Specific Panel OR Rival & Match Settings */}
        <section className="lg:col-span-7 space-y-5">
          {/* Special View: Tournament Bracket */}
          {mode === 'tournament' && (
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">LLAVE DEL TORNEO</h3>
                  <p className="text-xs text-slate-400">
                    {tournament.championId
                      ? `Campeón coronado: ${getTeamDisplay(tournament.championId)}`
                      : playerEliminatedInTournament
                      ? 'Fuiste eliminado del torneo actual. Reinicia para jugar otra copa.'
                      : 'Gana 3 rondas consecutivas para levantar la copa (+250 monedas).'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdateSave({ ...save, tournament: createNewTournament(save.club.name) });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  Nuevo Torneo
                </button>
              </div>

              {tournament.active ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[0, 1, 2].map((roundIdx) => (
                    <div key={roundIdx} className="space-y-2">
                      <div className="text-xs font-semibold text-amber-400">
                        {roundIdx === 0 ? 'Cuartos de Final' : roundIdx === 1 ? 'Semifinales' : 'Gran Final'}
                      </div>
                      {tournament.matches
                        .filter((m) => m.round === roundIdx)
                        .map((m) => (
                          <div key={m.id} className="bg-slate-950/80 border border-white/10 rounded-lg p-2.5 text-xs space-y-1">
                            <div className={`flex justify-between ${m.winnerId === m.teamAId && m.winnerId ? 'text-emerald-400 font-bold' : 'text-slate-200'}`}>
                              <span className="truncate">{getTeamDisplay(m.teamAId)}</span>
                              <span className="font-mono-num">{m.scoreA ?? '-'}</span>
                            </div>
                            <div className={`flex justify-between ${m.winnerId === m.teamBId && m.winnerId ? 'text-emerald-400 font-bold' : 'text-slate-200'}`}>
                              <span className="truncate">{getTeamDisplay(m.teamBId)}</span>
                              <span className="font-mono-num">{m.scoreB ?? '-'}</span>
                            </div>
                          </div>
                        ))}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-slate-400 py-6 text-center bg-slate-950/60 rounded-xl border border-white/5">
                  Presiona "Iniciar Partido" para sortear los cruces de Cuartos de Final y comenzar el torneo.
                </div>
              )}
            </div>
          )}

          {/* Special View: Championship League Table */}
          {mode === 'campeonato' && (
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">TABLA DE CAMPEONATO</h3>
                  <p className="text-xs text-slate-400">
                    {championship.finished
                      ? `Campeonato finalizado · Campeón: ${getTeamDisplay(championship.championId)}`
                      : championship.active
                      ? `Jornada ${championship.round} de 5 · Termina 1.º para ganar +300 monedas`
                      : 'Liga de 6 equipos todos contra todos a 5 fechas.'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdateSave({ ...save, championship: createNewChampionship(save) });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  Reiniciar Liga
                </button>
              </div>

              {championship.active ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-2 pr-2">#</th>
                        <th className="py-2">Club</th>
                        <th className="py-2 text-center">PJ</th>
                        <th className="py-2 text-center">G</th>
                        <th className="py-2 text-center">E</th>
                        <th className="py-2 text-center">P</th>
                        <th className="py-2 text-center">DG</th>
                        <th className="py-2 text-right font-bold">PTS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {[...championship.table]
                        .sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf)
                        .map((row, idx) => (
                          <tr key={row.teamId} className={row.teamId === 'PLAYER' ? 'bg-emerald-500/10 text-emerald-300 font-semibold' : 'text-slate-300'}>
                            <td className="py-2 pr-2 font-mono-num">{idx + 1}</td>
                            <td className="py-2">{row.name}</td>
                            <td className="py-2 text-center font-mono-num">{row.played}</td>
                            <td className="py-2 text-center font-mono-num">{row.won}</td>
                            <td className="py-2 text-center font-mono-num">{row.drawn}</td>
                            <td className="py-2 text-center font-mono-num">{row.lost}</td>
                            <td className="py-2 text-center font-mono-num">{row.gf - row.ga}</td>
                            <td className="py-2 text-right font-mono-num font-bold text-white">{row.points}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-sm text-slate-400 py-6 text-center bg-slate-950/60 rounded-xl border border-white/5">
                  Presiona "Iniciar Partido" para generar el fixture oficial de la liga y disputar la Jornada 1.
                </div>
              )}
            </div>
          )}

          {/* Special View: Challenges */}
          {mode === 'challenges' && (
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-2xl font-bold text-white">DESAFÍOS TÁCTICOS</h3>
              <div className="space-y-2.5">
                {CHALLENGES.map((ch) => {
                  const done = save.stats.challengesCompleted.includes(ch.id);
                  const active = selectedChallengeId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedChallengeId(ch.id);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-400'
                          : 'bg-slate-950/75 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-lg font-bold text-white">{ch.title}</span>
                        <span className="font-mono-num text-xs text-amber-400">
                          {done ? 'Completado · ' : ''}+{ch.rewardCoins} monedas
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{ch.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Standard Rival & Match Config (hidden only in Challenges/Training where irrelevant) */}
          {mode !== 'challenges' && (
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-5 space-y-5">
              {/* Rival Selector */}
              {mode !== 'tournament' && mode !== 'campeonato' && mode !== 'survival' && mode !== 'training' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-200">Equipo Rival</h3>
                    <span className="text-xs text-slate-400">
                      Media {selectedRival.rating} · {selectedRival.style}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {RIVAL_TEAMS.map((r) => {
                      const active = rivalId === r.id;
                      return (
                        <button
                          key={r.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setRivalId(r.id);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-400'
                              : 'bg-slate-950/70 border-white/10 hover:border-white/25'
                          }`}
                        >
                          <ClubBadgePreview
                            shape={r.shape}
                            primaryColor={r.primaryColor}
                            secondaryColor={r.secondaryColor}
                            pattern={r.pattern}
                            size={34}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">{r.name}</div>
                            <div className="font-mono-num text-[11px] text-amber-400">OVR {r.rating}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-400">{selectedRival.description}</p>
                </div>
              )}

              {mode === 'survival' && (
                <div className="p-4 rounded-xl bg-slate-950/75 border border-amber-500/30 space-y-1">
                  <div className="font-display text-xl font-bold text-amber-400">MODO SUPERVIVENCIA</div>
                  <p className="text-xs text-slate-300">
                    Enfrenta oleadas consecutivas de 60 segundos contra rivales cada vez más exigentes. Cada victoria suma monedas adicionales y avanza a la siguiente oleada.
                  </p>
                  <div className="text-xs font-mono-num text-slate-400 pt-1">
                    Tu récord actual: Oleada {save.stats.survivalBestWave}
                  </div>
                </div>
              )}

              {mode === 'training' && (
                <div className="p-4 rounded-xl bg-slate-950/75 border border-emerald-500/30 space-y-1">
                  <div className="font-display text-xl font-bold text-emerald-400">CAMPO DE ENTRENAMIENTO</div>
                  <p className="text-xs text-slate-300">
                    Cancha libre para perfeccionar tu regate, probar potencia de disparo y acertar a los blancos dorados en el área rival.
                  </p>
                </div>
              )}

              {/* Match Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                {/* Difficulty */}
                {mode !== 'training' && mode !== 'survival' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300 block">Dificultad de la IA</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'easy', label: 'Fácil' },
                          { id: 'normal', label: 'Normal' },
                          { id: 'hard', label: 'Difícil' },
                          { id: 'legend', label: 'Leyenda' },
                        ] as { id: Difficulty; label: string }[]
                      ).map((d) => (
                        <button
                          key={d.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setDifficulty(d.id);
                          }}
                          className={`py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            difficulty === d.id
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : 'bg-slate-950 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Duration */}
                {mode !== 'ten_goals' && mode !== 'training' && mode !== 'survival' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300 block">Duración del Partido</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[60, 90, 120, 180].map((sec) => (
                        <button
                          key={sec}
                          onClick={() => {
                            soundEngine.playClick();
                            setDuration(sec);
                          }}
                          className={`py-2 rounded-lg font-mono-num text-xs font-medium border cursor-pointer ${
                            duration === sec
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : 'bg-slate-950 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Goalkeeper Modality */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300 block">Modalidad de Arqueros</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'standard', label: 'Con Arquero' },
                        { id: 'none', label: 'Sin Arquero' },
                        { id: 'extreme_dual', label: '2 Debilitados' },
                      ] as { id: GoalkeeperMode; label: string }[]
                    ).map((g) => (
                      <button
                        key={g.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setKeeperMode(g.id);
                        }}
                        className={`py-2 px-1.5 rounded-lg text-xs font-medium border cursor-pointer truncate ${
                          keeperMode === g.id
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-slate-950 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Match Music */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300 block">Música del Partido</label>
                  <select
                    value={musicTrack}
                    onChange={(e) => setMusicTrack(e.target.value as MusicTrackId)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-white/15 text-xs text-white outline-none"
                  >
                    <option value="stadium_pulse">Estadio Eléctrico</option>
                    <option value="champion_synth">Pulso Campeón</option>
                    <option value="retro_cup">Copa Retro 2D</option>
                    <option value="silent">Sin música (solo efectos)</option>
                  </select>
                </div>

                {/* Players & Bots Format (up to 4: 1 Player + 3 Bots) */}
                {mode !== 'training' && (
                  <div className="sm:col-span-2 space-y-1.5 pt-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-300 block">
                        Jugadores en Cancha (hasta 4: 1 jugador + bots)
                      </label>
                      <span className="text-[11px] text-emerald-400">
                        {teamFormat === '2v2'
                          ? 'Tú + 1 bot aliado vs 2 bots rivales'
                          : teamFormat === '2v1'
                          ? 'Tú + 1 bot aliado vs 1 bot rival'
                          : teamFormat === '1v2'
                          ? 'Tú solo vs 2 bots rivales'
                          : 'Duelo clásico 1 contra 1'}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {(
                        [
                          { id: '1v1', label: '1 vs 1 (2)' },
                          { id: '2v1', label: '2 vs 1 (3)' },
                          { id: '1v2', label: '1 vs 2 (3)' },
                          { id: '2v2', label: '2 vs 2 (4)' },
                        ] as { id: TeamFormat; label: string }[]
                      ).map((f) => (
                        <button
                          key={f.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setTeamFormat(f.id);
                          }}
                          className={`py-2 px-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                            teamFormat === f.id
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : 'bg-slate-950 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </motion.div>
  );
}

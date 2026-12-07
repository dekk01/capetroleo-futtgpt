export type ScreenId =
  | 'MENU'
  | 'SETUP'
  | 'MATCH'
  | 'SHOP'
  | 'UPGRADES'
  | 'STATS'
  | 'SETTINGS'
  | 'CREDITS';

export type PlayerShape =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'diamond'
  | 'star'
  | 'hexagon'
  | 'octagon'
  | 'crown'
  | 'bolt'
  | 'shield';

export type JerseyPattern = 'solid' | 'stripes' | 'sash' | 'halves' | 'hoops' | 'gradient';

export type GameModeId =
  | 'normal'
  | 'ten_goals'
  | 'with_keeper'
  | 'no_keeper'
  | 'extreme_keepers'
  | 'quick'
  | 'tournament'
  | 'campeonato'
  | 'survival'
  | 'challenges'
  | 'training';

export type GoalkeeperMode = 'none' | 'standard' | 'extreme_dual';

export type Difficulty = 'easy' | 'normal' | 'hard' | 'legend';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type ControlScheme = 'both' | 'wasd' | 'arrows';

export type MusicTrackId = 'stadium_pulse' | 'champion_synth' | 'retro_cup' | 'silent';

export type CelebrationId = 'confetti' | 'fireworks' | 'shockwave' | 'lightning';

export type TrailId = 'none' | 'emerald_spark' | 'gold_dust' | 'crimson_flame' | 'cyan_laser';

export type UpgradeKey = 'speed' | 'shotPower' | 'ballControl' | 'acceleration' | 'recovery';

export interface ClubCustomization {
  name: string;
  primaryColor: string;
  secondaryColor: string;
  shape: PlayerShape;
  pattern: JerseyPattern;
  ballId: string;
  stadiumId: string;
  trailId: TrailId;
  celebrationId: CelebrationId;
}

export interface UpgradeLevels {
  speed: number;
  shotPower: number;
  ballControl: number;
  acceleration: number;
  recovery: number;
}

export interface GameStats {
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  goalsConceded: number;
  coinsEarned: number;
  currentWinStreak: number;
  bestWinStreak: number;
  savesMade: number;
  shotsTaken: number;
  tournamentsWon: number;
  championshipsWon: number;
  survivalBestWave: number;
  challengesCompleted: string[];
}

export interface GameRecords {
  fastestGoalSeconds: number | null;
  biggestWinMargin: number;
  mostGoalsInMatch: number;
  maxShotSpeedKmh: number;
}

export interface DailyMission {
  id: string;
  title: string;
  description: string;
  type: 'play_matches' | 'win_matches' | 'score_goals' | 'win_ten_goals' | 'use_power_shot';
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
}

export interface GameSettings {
  musicEnabled: boolean;
  musicVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  graphicsQuality: GraphicsQuality;
  controls: ControlScheme;
  matchMusicTrack: MusicTrackId;
}

export interface TournamentMatch {
  id: string;
  round: number; // 0 = QF, 1 = SF, 2 = Final
  teamAId: string | null;
  teamBId: string | null;
  scoreA?: number;
  scoreB?: number;
  winnerId?: string;
}

export interface TournamentState {
  active: boolean;
  matches: TournamentMatch[];
  currentRound: number;
  championId: string | null;
}

export interface LeagueRow {
  teamId: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface ChampionshipState {
  active: boolean;
  round: number; // 1 to 5
  table: LeagueRow[];
  schedule: { round: number; homeId: string; awayId: string; played: boolean; homeGoals?: number; awayGoals?: number }[];
  finished: boolean;
  championId: string | null;
}

export interface SaveData {
  version: number;
  coins: number;
  xp: number;
  level: number;
  club: ClubCustomization;
  upgrades: UpgradeLevels;
  unlockedItems: string[];
  stats: GameStats;
  records: GameRecords;
  dailyMissionDate: string;
  dailyMissions: DailyMission[];
  unlockedAchievements: string[];
  settings: GameSettings;
  tournament: TournamentState;
  championship: ChampionshipState;
}

export interface RivalTeam {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  shape: PlayerShape;
  pattern: JerseyPattern;
  rating: number;
  style: string;
  difficultyBias: number; // 0.85 to 1.25
  description: string;
}

export interface StadiumTheme {
  id: string;
  name: string;
  description: string;
  price: number;
  turfDark: string;
  turfLight: string;
  lineColor: string;
  surroundColor: string;
  ambientGlow: string;
  crowdColors: string[];
}

export interface BallStyle {
  id: string;
  name: string;
  description: string;
  price: number;
  baseColor: string;
  accentColor: string;
  trailColor: string;
  style: 'classic' | 'gold' | 'fire' | 'neon' | 'galaxy';
}

export interface ShopItem {
  id: string;
  category: 'shapes' | 'patterns' | 'colors' | 'balls' | 'stadiums' | 'effects' | 'exclusives';
  name: string;
  description: string;
  price: number;
  exclusive?: boolean;
  payload: {
    shape?: PlayerShape;
    pattern?: JerseyPattern;
    colorHex?: string;
    colorSecondary?: string;
    ballId?: string;
    stadiumId?: string;
    trailId?: TrailId;
    celebrationId?: CelebrationId;
  };
}

export interface ChallengeDef {
  id: string;
  title: string;
  description: string;
  rivalId: string;
  durationSeconds: number;
  startPlayerScore: number;
  startRivalScore: number;
  keeperMode: GoalkeeperMode;
  difficulty: Difficulty;
  speedMultiplier: number;
  targetCondition: 'win' | 'score_3' | 'clean_sheet_win';
  rewardCoins: number;
  rewardXp: number;
}

export type TeamFormat = '1v1' | '2v1' | '1v2' | '2v2';

export interface MatchConfig {
  mode: GameModeId;
  rivalId: string;
  difficulty: Difficulty;
  durationSeconds: number;
  keeperMode: GoalkeeperMode;
  musicTrack: MusicTrackId;
  stadiumId: string;
  ballId: string;
  teamFormat?: TeamFormat;
  challengeId?: string;
  survivalWave?: number;
  startPlayerScore?: number;
  startRivalScore?: number;
  speedMultiplier?: number;
}

export interface MatchResultSummary {
  config: MatchConfig;
  playerScore: number;
  rivalScore: number;
  outcome: 'win' | 'draw' | 'loss';
  coinsEarned: number;
  xpEarned: number;
  leveledUp: boolean;
  newLevel: number;
  stats: {
    playerShots: number;
    rivalShots: number;
    playerSaves: number;
    rivalSaves: number;
    playerPossessionPct: number;
    maxShotKmh: number;
    fastestGoalSec: number | null;
    goalTimeline: { timeSec: number; team: 'player' | 'rival'; speedKmh: number }[];
  };
  newlyUnlockedAchievements: string[];
  challengeSuccess?: boolean;
}

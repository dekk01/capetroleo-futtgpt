import { ACHIEVEMENTS, RIVAL_TEAMS } from '../data/catalog';
import {
  ChampionshipState,
  DailyMission,
  LeagueRow,
  MatchResultSummary,
  SaveData,
  TournamentState,
} from '../types/game';

const STORAGE_KEY = 'futtgpt_3_save_v1';

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function xpForNextLevel(level: number): number {
  return Math.round(120 * Math.pow(1.25, level - 1));
}

export function generateDailyMissions(): DailyMission[] {
  return [
    {
      id: 'dm_play_3',
      title: 'Rodaje Diario',
      description: 'Disputa 3 partidos en cualquier modo competitivo.',
      type: 'play_matches',
      target: 3,
      progress: 0,
      rewardCoins: 75,
      rewardXp: 80,
      claimed: false,
    },
    {
      id: 'dm_score_8',
      title: 'Fábrica de Goles',
      description: 'Marca 8 goles acumulados hoy.',
      type: 'score_goals',
      target: 8,
      progress: 0,
      rewardCoins: 95,
      rewardXp: 100,
      claimed: false,
    },
    {
      id: 'dm_win_2',
      title: 'Mentalidad Ganadora',
      description: 'Gana 2 partidos hoy.',
      type: 'win_matches',
      target: 2,
      progress: 0,
      rewardCoins: 120,
      rewardXp: 130,
      claimed: false,
    },
  ];
}

export function createInitialTournament(): TournamentState {
  return {
    active: false,
    matches: [],
    currentRound: 0,
    championId: null,
  };
}

export function createInitialChampionship(): ChampionshipState {
  return {
    active: false,
    round: 1,
    table: [],
    schedule: [],
    finished: false,
    championId: null,
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    coins: 150,
    xp: 0,
    level: 1,
    club: {
      name: 'FuttGPT FC',
      primaryColor: '#10B981',
      secondaryColor: '#0F172A',
      shape: 'circle',
      pattern: 'solid',
      ballId: 'classic',
      stadiumId: 'municipal',
      trailId: 'none',
      celebrationId: 'confetti',
    },
    upgrades: {
      speed: 1,
      shotPower: 1,
      ballControl: 1,
      acceleration: 1,
      recovery: 1,
    },
    unlockedItems: [
      'shape_circle',
      'shape_triangle',
      'shape_square',
      'shape_diamond',
      'shape_star',
      'shape_hexagon',
      'pattern_solid',
      'pattern_stripes',
      'ball_classic',
      'stadium_municipal',
      'trail_none',
      'celeb_confetti',
    ],
    stats: {
      matchesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsScored: 0,
      goalsConceded: 0,
      coinsEarned: 0,
      currentWinStreak: 0,
      bestWinStreak: 0,
      savesMade: 0,
      shotsTaken: 0,
      tournamentsWon: 0,
      championshipsWon: 0,
      survivalBestWave: 0,
      challengesCompleted: [],
    },
    records: {
      fastestGoalSeconds: null,
      biggestWinMargin: 0,
      mostGoalsInMatch: 0,
      maxShotSpeedKmh: 0,
    },
    dailyMissionDate: getTodayKey(),
    dailyMissions: generateDailyMissions(),
    unlockedAchievements: [],
    settings: {
      musicEnabled: true,
      musicVolume: 0.45,
      sfxVolume: 0.75,
      graphicsQuality: 'high',
      controls: 'both',
      matchMusicTrack: 'stadium_pulse',
    },
    tournament: createInitialTournament(),
    championship: createInitialChampionship(),
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const def = createDefaultSave();
    const today = getTodayKey();
    const sameDay = parsed.dailyMissionDate === today;

    return {
      ...def,
      ...parsed,
      club: { ...def.club, ...(parsed.club || {}) },
      upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
      stats: { ...def.stats, ...(parsed.stats || {}) },
      records: { ...def.records, ...(parsed.records || {}) },
      settings: { ...def.settings, ...(parsed.settings || {}) },
      tournament: parsed.tournament || def.tournament,
      championship: parsed.championship || def.championship,
      unlockedItems: Array.from(new Set([...def.unlockedItems, ...(parsed.unlockedItems || [])])),
      unlockedAchievements: parsed.unlockedAchievements || [],
      dailyMissionDate: today,
      dailyMissions: sameDay && parsed.dailyMissions?.length ? parsed.dailyMissions : generateDailyMissions(),
    };
  } catch {
    return createDefaultSave();
  }
}

export function saveGame(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function clearSave(): SaveData {
  const fresh = createDefaultSave();
  saveGame(fresh);
  return fresh;
}

export function addXpAndCheckLevel(save: SaveData, xpGain: number): { updated: SaveData; leveledUp: boolean } {
  let xp = save.xp + xpGain;
  let level = save.level;
  let bonusCoins = 0;
  let leveledUp = false;

  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    bonusCoins += 50 + level * 10;
    leveledUp = true;
  }

  return {
    updated: {
      ...save,
      xp,
      level,
      coins: save.coins + bonusCoins,
      stats: {
        ...save.stats,
        coinsEarned: save.stats.coinsEarned + bonusCoins,
      },
    },
    leveledUp,
  };
}

export function createNewTournament(playerClubName: string): TournamentState {
  const shuffled = [...RIVAL_TEAMS].sort(() => Math.random() - 0.5).slice(0, 7);
  const teams = ['PLAYER', ...shuffled.map((r) => r.id)];

  // 4 Quarterfinals
  const matches = [
    { id: 'qf_0', round: 0, teamAId: teams[0], teamBId: teams[1] },
    { id: 'qf_1', round: 0, teamAId: teams[2], teamBId: teams[3] },
    { id: 'qf_2', round: 0, teamAId: teams[4], teamBId: teams[5] },
    { id: 'qf_3', round: 0, teamAId: teams[6], teamBId: teams[7] },
    { id: 'sf_0', round: 1, teamAId: null, teamBId: null },
    { id: 'sf_1', round: 1, teamAId: null, teamBId: null },
    { id: 'final', round: 2, teamAId: null, teamBId: null },
  ];

  void playerClubName;
  return {
    active: true,
    matches,
    currentRound: 0,
    championId: null,
  };
}

export function createNewChampionship(save: SaveData): ChampionshipState {
  const rivals = [...RIVAL_TEAMS].slice(0, 5);
  const table: LeagueRow[] = [
    {
      teamId: 'PLAYER',
      name: save.club.name,
      primaryColor: save.club.primaryColor,
      secondaryColor: save.club.secondaryColor,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    },
    ...rivals.map((r) => ({
      teamId: r.id,
      name: r.name,
      primaryColor: r.primaryColor,
      secondaryColor: r.secondaryColor,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    })),
  ];

  // Round-robin 6 teams = 5 rounds, 3 matches per round
  const ids = table.map((t) => t.teamId);
  const schedule: ChampionshipState['schedule'] = [];
  const rot = [...ids];
  for (let r = 1; r <= 5; r++) {
    for (let i = 0; i < 3; i++) {
      const a = rot[i];
      const b = rot[5 - i];
      schedule.push({
        round: r,
        homeId: r % 2 === 0 ? a : b,
        awayId: r % 2 === 0 ? b : a,
        played: false,
      });
    }
    const fixed = rot[0];
    const tail = rot.slice(1);
    const last = tail.pop()!;
    rot.splice(0, rot.length, fixed, last, ...tail);
  }

  return {
    active: true,
    round: 1,
    table,
    schedule,
    finished: false,
    championId: null,
  };
}

export function evaluateAchievements(save: SaveData, lastMatch?: MatchResultSummary): {
  updated: SaveData;
  newlyUnlocked: string[];
} {
  const newlyUnlocked: string[] = [];
  let bonusCoins = 0;

  const has = (id: string) => save.unlockedAchievements.includes(id);
  const grant = (id: string) => {
    if (!has(id)) {
      newlyUnlocked.push(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) bonusCoins += def.rewardCoins;
    }
  };

  if (save.stats.wins >= 1) grant('ach_first_win');
  if (save.stats.bestWinStreak >= 3) grant('ach_streak_3');
  if (save.stats.bestWinStreak >= 5) grant('ach_streak_5');
  if (save.stats.goalsScored >= 50) grant('ach_50_goals');
  if (save.unlockedItems.length >= 17) grant('ach_shopaholic'); // 12 defaults + 5 bought
  if (Object.values(save.upgrades).some((lvl) => lvl >= 5)) grant('ach_upgrader');
  if (save.stats.tournamentsWon >= 1) grant('ach_tournament');
  if (save.stats.championshipsWon >= 1) grant('ach_championship');
  if (save.stats.survivalBestWave >= 3) grant('ach_survival_3');
  if (save.records.maxShotSpeedKmh >= 125) grant('ach_power_shot');

  if (lastMatch && lastMatch.outcome === 'win') {
    if (lastMatch.config.mode === 'ten_goals') grant('ach_10_goals_match');
    if (lastMatch.rivalScore === 0) grant('ach_clean_sheet');
  }

  if (newlyUnlocked.length === 0) {
    return { updated: save, newlyUnlocked: [] };
  }

  return {
    updated: {
      ...save,
      coins: save.coins + bonusCoins,
      stats: {
        ...save.stats,
        coinsEarned: save.stats.coinsEarned + bonusCoins,
      },
      unlockedAchievements: [...save.unlockedAchievements, ...newlyUnlocked],
    },
    newlyUnlocked,
  };
}

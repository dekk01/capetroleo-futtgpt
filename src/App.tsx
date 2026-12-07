import { useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { CreditsView } from './components/CreditsView';
import { MainMenu } from './components/MainMenu';
import { MatchSetup } from './components/MatchSetup';
import { MatchView } from './components/MatchView';
import { MenuBackground } from './components/MenuBackground';
import { SettingsView } from './components/SettingsView';
import { ShopView } from './components/ShopView';
import { StatsView } from './components/StatsView';
import { UpgradesView } from './components/UpgradesView';
import { CHALLENGES } from './data/catalog';
import {
  addXpAndCheckLevel,
  clearSave,
  evaluateAchievements,
  loadSave,
  saveGame,
} from './storage/saveManager';
import { MatchConfig, MatchResultSummary, SaveData, ScreenId } from './types/game';

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<ScreenId>('MENU');
  const [activeMatchConfig, setActiveMatchConfig] = useState<MatchConfig | null>(null);
  const [matchNonce, setMatchNonce] = useState<number>(1);

  // Sync audio engine & localStorage on save changes
  useEffect(() => {
    saveGame(save);
    soundEngine.updateSettings(save.settings);
  }, [save]);

  // Unlock Web Audio on first user interaction and start menu music
  useEffect(() => {
    const onFirstGesture = () => {
      soundEngine.unlockAudio();
      if (screen !== 'MATCH' && save.settings.musicEnabled) {
        soundEngine.startMusic('menu');
      }
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    window.addEventListener('pointerdown', onFirstGesture);
    window.addEventListener('keydown', onFirstGesture);
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, [screen, save.settings.musicEnabled]);

  const handleToggleMusic = () => {
    const nextEnabled = !save.settings.musicEnabled;
    const nextSettings = { ...save.settings, musicEnabled: nextEnabled };
    soundEngine.updateSettings(nextSettings);
    if (nextEnabled && screen !== 'MATCH') {
      soundEngine.startMusic('menu');
    }
    setSave({ ...save, settings: nextSettings });
  };

  const handleStartMatch = (config: MatchConfig) => {
    setActiveMatchConfig(config);
    setMatchNonce((n) => n + 1);
    setScreen('MATCH');
  };

  const handleCompleteMatch = (summary: MatchResultSummary): MatchResultSummary => {
    let next = { ...save };
    let totalCoinsEarned = summary.coinsEarned;
    let totalXpEarned = summary.xpEarned;
    let challengeSuccess = false;

    const isTraining = summary.config.mode === 'training';

    // 1. Update Career Stats (skip win/loss records for pure training)
    if (!isTraining) {
      const nextStreak = summary.outcome === 'win' ? next.stats.currentWinStreak + 1 : 0;
      next.stats = {
        ...next.stats,
        matchesPlayed: next.stats.matchesPlayed + 1,
        wins: next.stats.wins + (summary.outcome === 'win' ? 1 : 0),
        draws: next.stats.draws + (summary.outcome === 'draw' ? 1 : 0),
        losses: next.stats.losses + (summary.outcome === 'loss' ? 1 : 0),
        goalsScored: next.stats.goalsScored + summary.playerScore,
        goalsConceded: next.stats.goalsConceded + summary.rivalScore,
        currentWinStreak: nextStreak,
        bestWinStreak: Math.max(next.stats.bestWinStreak, nextStreak),
        savesMade: next.stats.savesMade + summary.stats.playerSaves,
        shotsTaken: next.stats.shotsTaken + summary.stats.playerShots,
      };

      // Update Personal Records
      const margin = summary.playerScore - summary.rivalScore;
      next.records = {
        fastestGoalSeconds:
          summary.stats.fastestGoalSec !== null &&
          (next.records.fastestGoalSeconds === null ||
            summary.stats.fastestGoalSec < next.records.fastestGoalSeconds)
            ? summary.stats.fastestGoalSec
            : next.records.fastestGoalSeconds,
        biggestWinMargin: Math.max(next.records.biggestWinMargin, margin),
        mostGoalsInMatch: Math.max(next.records.mostGoalsInMatch, summary.playerScore),
        maxShotSpeedKmh: Math.max(next.records.maxShotSpeedKmh, summary.stats.maxShotKmh),
      };

      // Update Daily Missions
      next.dailyMissions = next.dailyMissions.map((m) => {
        if (m.claimed) return m;
        if (m.type === 'play_matches') {
          return { ...m, progress: Math.min(m.target, m.progress + 1) };
        }
        if (m.type === 'win_matches' && summary.outcome === 'win') {
          return { ...m, progress: Math.min(m.target, m.progress + 1) };
        }
        if (m.type === 'score_goals') {
          return { ...m, progress: Math.min(m.target, m.progress + summary.playerScore) };
        }
        return m;
      });
    }

    // 2. Survival Mode Wave Record
    if (summary.config.mode === 'survival' && summary.outcome === 'win') {
      const wave = summary.config.survivalWave || 1;
      next.stats.survivalBestWave = Math.max(next.stats.survivalBestWave, wave);
    }

    // 3. Challenges Mode Bonus
    if (summary.config.mode === 'challenges' && summary.config.challengeId) {
      const ch = CHALLENGES.find((c) => c.id === summary.config.challengeId);
      if (ch) {
        if (ch.targetCondition === 'win' && summary.outcome === 'win') challengeSuccess = true;
        if (ch.targetCondition === 'score_3' && summary.outcome === 'win' && summary.playerScore >= 3)
          challengeSuccess = true;
        if (ch.targetCondition === 'clean_sheet_win' && summary.outcome === 'win' && summary.rivalScore === 0)
          challengeSuccess = true;

        if (challengeSuccess && !next.stats.challengesCompleted.includes(ch.id)) {
          totalCoinsEarned += ch.rewardCoins;
          totalXpEarned += ch.rewardXp;
          next.stats = {
            ...next.stats,
            challengesCompleted: [...next.stats.challengesCompleted, ch.id],
          };
        }
      }
    }

    // 4. Tournament Bracket Progression
    if (summary.config.mode === 'tournament' && next.tournament.active) {
      const t = {
        ...next.tournament,
        matches: next.tournament.matches.map((m) => ({ ...m })),
      };
      const curRound = t.currentRound;
      const roundMatches = t.matches.filter((m) => m.round === curRound);

      for (const m of roundMatches) {
        if (m.winnerId) continue;
        if (m.teamAId === 'PLAYER' || m.teamBId === 'PLAYER') {
          const playerIsA = m.teamAId === 'PLAYER';
          // In knockout, ties go to rival unless player won; simple sudden tiebreak if equal
          const pScore = summary.playerScore;
          const rScore = summary.rivalScore;
          const winnerId =
            pScore > rScore ? 'PLAYER' : pScore < rScore ? (playerIsA ? m.teamBId! : m.teamAId!) : 'PLAYER';
          m.scoreA = playerIsA ? pScore : rScore;
          m.scoreB = playerIsA ? rScore : pScore;
          m.winnerId = winnerId;
        } else if (m.teamAId && m.teamBId) {
          // Simulate AI match
          const sA = Math.floor(Math.random() * 4);
          const sB = Math.floor(Math.random() * 4);
          m.scoreA = sA;
          m.scoreB = sB === sA ? sB + 1 : sB;
          m.winnerId = m.scoreA > m.scoreB ? m.teamAId : m.teamBId;
        }
      }

      // Advance winners to next round
      if (curRound === 0) {
        const qf = t.matches.filter((m) => m.round === 0);
        const sf0 = t.matches.find((m) => m.id === 'sf_0')!;
        const sf1 = t.matches.find((m) => m.id === 'sf_1')!;
        sf0.teamAId = qf[0].winnerId || null;
        sf0.teamBId = qf[1].winnerId || null;
        sf1.teamAId = qf[2].winnerId || null;
        sf1.teamBId = qf[3].winnerId || null;
        t.currentRound = 1;
      } else if (curRound === 1) {
        const sf = t.matches.filter((m) => m.round === 1);
        const fin = t.matches.find((m) => m.id === 'final')!;
        fin.teamAId = sf[0].winnerId || null;
        fin.teamBId = sf[1].winnerId || null;
        t.currentRound = 2;
      } else if (curRound === 2) {
        const fin = t.matches.find((m) => m.id === 'final')!;
        t.championId = fin.winnerId || null;
        if (t.championId === 'PLAYER') {
          totalCoinsEarned += 250;
          totalXpEarned += 200;
          next.stats.tournamentsWon += 1;
        }
      }
      next.tournament = t;
    }

    // 5. Championship League Progression
    if (summary.config.mode === 'campeonato' && next.championship.active && !next.championship.finished) {
      const c = {
        ...next.championship,
        table: next.championship.table.map((row) => ({ ...row })),
        schedule: next.championship.schedule.map((f) => ({ ...f })),
      };
      const curRound = c.round;

      const applyLeagueMatch = (homeId: string, awayId: string, hg: number, ag: number) => {
        const h = c.table.find((r) => r.teamId === homeId);
        const a = c.table.find((r) => r.teamId === awayId);
        if (!h || !a) return;
        h.played++;
        a.played++;
        h.gf += hg;
        h.ga += ag;
        a.gf += ag;
        a.ga += hg;
        if (hg > ag) {
          h.won++;
          h.points += 3;
          a.lost++;
        } else if (ag > hg) {
          a.won++;
          a.points += 3;
          h.lost++;
        } else {
          h.drawn++;
          a.drawn++;
          h.points += 1;
          a.points += 1;
        }
      };

      for (const fix of c.schedule.filter((f) => f.round === curRound && !f.played)) {
        fix.played = true;
        if (fix.homeId === 'PLAYER' || fix.awayId === 'PLAYER') {
          const isHome = fix.homeId === 'PLAYER';
          fix.homeGoals = isHome ? summary.playerScore : summary.rivalScore;
          fix.awayGoals = isHome ? summary.rivalScore : summary.playerScore;
        } else {
          fix.homeGoals = Math.floor(Math.random() * 4);
          fix.awayGoals = Math.floor(Math.random() * 4);
        }
        applyLeagueMatch(fix.homeId, fix.awayId, fix.homeGoals, fix.awayGoals);
      }

      if (curRound >= 5) {
        c.finished = true;
        const sorted = [...c.table].sort(
          (a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf
        );
        c.championId = sorted[0]?.teamId || null;
        if (c.championId === 'PLAYER') {
          totalCoinsEarned += 300;
          totalXpEarned += 250;
          next.stats.championshipsWon += 1;
        }
      } else {
        c.round = curRound + 1;
      }
      next.championship = c;
    }

    // 6. Grant Coins & XP + Check Level & Achievements
    next.coins += totalCoinsEarned;
    next.stats.coinsEarned += totalCoinsEarned;

    const xpRes = addXpAndCheckLevel(next, totalXpEarned);
    next = xpRes.updated;

    const achRes = evaluateAchievements(next, summary);
    next = achRes.updated;

    setSave(next);

    return {
      ...summary,
      coinsEarned: totalCoinsEarned,
      xpEarned: totalXpEarned,
      leveledUp: xpRes.leveledUp,
      newLevel: next.level,
      newlyUnlockedAchievements: achRes.newlyUnlocked,
      challengeSuccess,
    };
  };

  const handleExitMatch = () => {
    soundEngine.stopMusic();
    if (save.settings.musicEnabled) {
      soundEngine.startMusic('menu');
    }
    setActiveMatchConfig(null);
    setScreen('MENU');
  };

  return (
    <div className="min-h-screen w-full relative text-slate-100">
      {screen !== 'MATCH' && (
        <MenuBackground stadiumId={save.club.stadiumId} quality={save.settings.graphicsQuality} />
      )}

      {screen === 'MENU' && (
        <MainMenu
          save={save}
          onNavigate={(target) => setScreen(target)}
          onToggleMusic={handleToggleMusic}
        />
      )}

      {screen === 'SETUP' && (
        <MatchSetup
          save={save}
          onUpdateSave={setSave}
          onBack={() => setScreen('MENU')}
          onStartMatch={handleStartMatch}
        />
      )}

      {screen === 'MATCH' && activeMatchConfig && (
        <MatchView
          key={matchNonce}
          save={save}
          config={activeMatchConfig}
          onCompleteMatch={handleCompleteMatch}
          onRematch={(nextCfg) => handleStartMatch(nextCfg || activeMatchConfig)}
          onExitToMenu={handleExitMatch}
        />
      )}

      {screen === 'SHOP' && (
        <ShopView save={save} onUpdateSave={setSave} onBack={() => setScreen('MENU')} />
      )}

      {screen === 'UPGRADES' && (
        <UpgradesView save={save} onUpdateSave={setSave} onBack={() => setScreen('MENU')} />
      )}

      {screen === 'STATS' && (
        <StatsView save={save} onUpdateSave={setSave} onBack={() => setScreen('MENU')} />
      )}

      {screen === 'SETTINGS' && (
        <SettingsView
          save={save}
          onUpdateSave={setSave}
          onResetAll={() => setSave(clearSave())}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'CREDITS' && <CreditsView onBack={() => setScreen('MENU')} />}
    </div>
  );
}

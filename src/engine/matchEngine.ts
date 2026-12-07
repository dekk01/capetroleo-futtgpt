import { soundEngine } from '../audio/soundEngine';
import { RIVAL_TEAMS } from '../data/catalog';
import {
  ControlScheme,
  Difficulty,
  GraphicsQuality,
  MatchConfig,
  MatchResultSummary,
  SaveData,
} from '../types/game';
import {
  ARENA_H,
  ARENA_W,
  drawBall,
  drawFloodlightOverlay,
  drawParticlesAndEffects,
  drawPlayerShape,
  drawStadiumAndPitch,
  FloatingText,
  Particle,
  PITCH,
  RenderBall,
  RenderEntity,
  ShockwaveRing,
  spawnGoalCelebrationParticles,
  TrainingTarget,
} from './renderer';

export interface ReplayFrame {
  playerX: number;
  playerY: number;
  playerAngle: number;
  allies: { x: number; y: number; angle: number }[];
  rivals: { x: number; y: number; angle: number }[];
  ballX: number;
  ballY: number;
  ballSpin: number;
  keepers: { x: number; y: number; angle: number }[];
}

export interface HudSnapshot {
  playerScore: number;
  rivalScore: number;
  timeRemaining: number;
  elapsedSeconds: number;
  isGoalPause: boolean;
  isReplaying: boolean;
  goalScorer: 'player' | 'rival' | null;
  lastGoalSpeedKmh: number;
  stamina: number;
  kickCharge: number;
  trainingScore: number;
  isFinished: boolean;
}

interface InternalPlayer extends RenderEntity {
  baseSpeed: number;
  accel: number;
  shotPower: number;
  ballControl: number;
  recoveryRate: number;
  kickCooldown: number;
  aiStuckTimer: number;
}

export class MatchEngine {
  private save: SaveData;
  private config: MatchConfig;
  private rivalTeam = RIVAL_TEAMS[0];

  private player!: InternalPlayer;
  private allyBots: InternalPlayer[] = [];
  private rivalBots: InternalPlayer[] = [];
  private playerKeepers: InternalPlayer[] = [];
  private rivalKeepers: InternalPlayer[] = [];
  private ball!: RenderBall;

  private keys = new Set<string>();
  private spaceHeld = false;
  private virtualMove = { x: 0, y: 0 };
  private virtualKickHeld = false;

  private playerScore = 0;
  private rivalScore = 0;
  private elapsedSeconds = 0;
  private timeRemaining = 90;
  private trainingScore = 0;
  private trainingTargets: TrainingTarget[] = [];

  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private floatingTexts: FloatingText[] = [];

  private netRippleLeft = 0;
  private netRippleRight = 0;
  private shakeIntensity = 0;
  private cameraZoom = 1;

  private goalPauseTimer = 0;
  private goalScorer: 'player' | 'rival' | null = null;
  private lastGoalSpeedKmh = 0;

  // Replay buffer
  private replayBuffer: ReplayFrame[] = [];
  private lastGoalReplay: ReplayFrame[] = [];
  private isReplaying = false;
  private replayCursor = 0;

  // Stats
  private playerShots = 0;
  private rivalShots = 0;
  private playerSaves = 0;
  private rivalSaves = 0;
  private playerPossessionTicks = 0;
  private rivalPossessionTicks = 0;
  private maxShotKmh = 0;
  private fastestGoalSec: number | null = null;
  private goalTimeline: { timeSec: number; team: 'player' | 'rival'; speedKmh: number }[] = [];

  private lastTouchTeam: 'player' | 'rival' = 'player';
  private paused = false;
  private finished = false;
  private onMatchFinish?: (summary: MatchResultSummary) => void;
  private onHudUpdate?: (hud: HudSnapshot) => void;
  private hudThrottle = 0;

  constructor(
    save: SaveData,
    config: MatchConfig,
    callbacks: {
      onHudUpdate?: (hud: HudSnapshot) => void;
      onMatchFinish?: (summary: MatchResultSummary) => void;
    }
  ) {
    this.save = save;
    this.config = config;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onMatchFinish = callbacks.onMatchFinish;
    this.rivalTeam = RIVAL_TEAMS.find((r) => r.id === config.rivalId) || RIVAL_TEAMS[0];

    this.playerScore = config.startPlayerScore ?? 0;
    this.rivalScore = config.startRivalScore ?? 0;
    this.timeRemaining = config.mode === 'ten_goals' || config.mode === 'training' ? 999 : config.durationSeconds;

    this.initEntities();
    if (config.mode === 'training') {
      this.spawnTrainingTargets();
    }
    this.emitHud();
  }

  private initEntities(): void {
    const upg = this.save.upgrades;
    const spdMult = this.config.speedMultiplier ?? 1;

    this.player = {
      x: PITCH.centerX - 180,
      y: PITCH.centerY,
      vx: 0,
      vy: 0,
      radius: 19,
      angle: 0,
      shape: this.save.club.shape,
      primaryColor: this.save.club.primaryColor,
      secondaryColor: this.save.club.secondaryColor,
      pattern: this.save.club.pattern,
      stamina: 1,
      kickCharge: 0,
      kickAnim: 0,
      baseSpeed: (275 + (upg.speed - 1) * 16) * spdMult,
      accel: 1450 + (upg.acceleration - 1) * 125,
      shotPower: 640 + (upg.shotPower - 1) * 45,
      ballControl: 1 + (upg.ballControl - 1) * 0.08,
      recoveryRate: 0.28 + (upg.recovery - 1) * 0.035,
      kickCooldown: 0,
      aiStuckTimer: 0,
      label: this.save.club.name.slice(0, 14),
    };

    const diffMult = this.getDifficultyMultiplier(this.config.difficulty) * this.rivalTeam.difficultyBias * spdMult;
    const format = this.config.teamFormat || '1v1';
    const allyCount = this.config.mode === 'training' ? 0 : format === '2v1' || format === '2v2' ? 1 : 0;
    const rivalCount = this.config.mode === 'training' ? 0 : format === '1v2' || format === '2v2' ? 2 : 1;

    this.allyBots = [];
    for (let i = 0; i < allyCount; i++) {
      this.allyBots.push({
        x: PITCH.centerX - 240,
        y: PITCH.centerY + 75,
        vx: 0,
        vy: 0,
        radius: 19,
        angle: 0,
        shape: this.save.club.shape,
        primaryColor: this.save.club.primaryColor,
        secondaryColor: this.save.club.secondaryColor,
        pattern: this.save.club.pattern,
        stamina: 1,
        kickCharge: 0,
        kickAnim: 0,
        baseSpeed: 255 * spdMult,
        accel: 1320,
        shotPower: 620,
        ballControl: 1.0,
        recoveryRate: 0.3,
        kickCooldown: 0,
        aiStuckTimer: 0,
        label: 'BOT',
      });
    }

    this.rivalBots = [];
    for (let i = 0; i < rivalCount; i++) {
      this.rivalBots.push({
        x: PITCH.centerX + 180,
        y: PITCH.centerY,
        vx: 0,
        vy: 0,
        radius: 19,
        angle: Math.PI,
        shape: this.rivalTeam.shape,
        primaryColor: this.rivalTeam.primaryColor,
        secondaryColor: this.rivalTeam.secondaryColor,
        pattern: this.rivalTeam.pattern,
        stamina: 1,
        kickCharge: 0,
        kickAnim: 0,
        baseSpeed: 265 * diffMult * (i === 1 ? 0.96 : 1),
        accel: 1300 * diffMult,
        shotPower: 635 * (0.92 + diffMult * 0.1),
        ballControl: 1.0,
        recoveryRate: 0.3,
        kickCooldown: 0,
        aiStuckTimer: 0,
        label: rivalCount > 1 ? `${this.rivalTeam.shortName} ${i + 1}` : this.rivalTeam.shortName,
      });
    }

    this.setupKeepers();
    this.resetPositions();
  }

  private getDifficultyMultiplier(d: Difficulty): number {
    switch (d) {
      case 'easy':
        return 0.78;
      case 'normal':
        return 0.96;
      case 'hard':
        return 1.1;
      case 'legend':
        return 1.24;
    }
  }

  private setupKeepers(): void {
    this.playerKeepers = [];
    this.rivalKeepers = [];
    const mode = this.config.keeperMode;
    if (mode === 'none') return;

    const isExtreme = mode === 'extreme_dual';
    const count = isExtreme ? 2 : 1;
    const radius = isExtreme ? 14 : 19;
    const keeperSpeed = isExtreme ? 145 : 225 * this.getDifficultyMultiplier(this.config.difficulty);

    for (let i = 0; i < count; i++) {
      const yOff = count === 2 ? (i === 0 ? -42 : 42) : 0;
      this.playerKeepers.push({
        x: PITCH.left + 26,
        y: PITCH.centerY + yOff,
        vx: 0,
        vy: 0,
        radius,
        angle: 0,
        shape: this.save.club.shape,
        primaryColor: this.save.club.secondaryColor,
        secondaryColor: this.save.club.primaryColor,
        pattern: 'solid',
        stamina: 1,
        kickCharge: 0,
        kickAnim: 0,
        isKeeper: true,
        isWeakened: isExtreme,
        baseSpeed: isExtreme ? 135 : 210,
        accel: 1100,
        shotPower: isExtreme ? 420 : 560,
        ballControl: 1,
        recoveryRate: 0.3,
        kickCooldown: 0,
        aiStuckTimer: 0,
      });

      this.rivalKeepers.push({
        x: PITCH.right - 26,
        y: PITCH.centerY + yOff,
        vx: 0,
        vy: 0,
        radius,
        angle: Math.PI,
        shape: this.rivalTeam.shape,
        primaryColor: this.rivalTeam.secondaryColor,
        secondaryColor: this.rivalTeam.primaryColor,
        pattern: 'solid',
        stamina: 1,
        kickCharge: 0,
        kickAnim: 0,
        isKeeper: true,
        isWeakened: isExtreme,
        baseSpeed: keeperSpeed,
        accel: 1100,
        shotPower: isExtreme ? 420 : 580,
        ballControl: 1,
        recoveryRate: 0.3,
        kickCooldown: 0,
        aiStuckTimer: 0,
      });
    }
  }

  private resetPositions(): void {
    const hasAlly = this.allyBots.length > 0;
    this.player.x = hasAlly ? PITCH.centerX - 135 : PITCH.centerX - 180;
    this.player.y = hasAlly ? PITCH.centerY - 68 : PITCH.centerY;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.angle = 0;
    this.player.kickCharge = 0;

    this.allyBots.forEach((bot, idx) => {
      bot.x = PITCH.centerX - 245;
      bot.y = PITCH.centerY + 72 + idx * 45;
      bot.vx = 0;
      bot.vy = 0;
      bot.angle = 0;
    });

    this.rivalBots.forEach((bot, idx) => {
      if (this.rivalBots.length === 1) {
        bot.x = PITCH.centerX + 180;
        bot.y = PITCH.centerY;
      } else {
        bot.x = idx === 0 ? PITCH.centerX + 135 : PITCH.centerX + 245;
        bot.y = idx === 0 ? PITCH.centerY - 68 : PITCH.centerY + 72;
      }
      bot.vx = 0;
      bot.vy = 0;
      bot.angle = Math.PI;
    });

    this.playerKeepers.forEach((k, idx) => {
      k.x = PITCH.left + 26;
      k.y = PITCH.centerY + (this.playerKeepers.length === 2 ? (idx === 0 ? -42 : 42) : 0);
      k.vx = 0;
      k.vy = 0;
    });
    this.rivalKeepers.forEach((k, idx) => {
      k.x = PITCH.right - 26;
      k.y = PITCH.centerY + (this.rivalKeepers.length === 2 ? (idx === 0 ? -42 : 42) : 0);
      k.vx = 0;
      k.vy = 0;
    });

    this.ball = {
      x: PITCH.centerX,
      y: PITCH.centerY,
      vx: 0,
      vy: 0,
      radius: 13,
      spinAngle: 0,
      trail: [],
    };
  }

  private spawnTrainingTargets(): void {
    this.trainingTargets = [
      { x: PITCH.right - 20, y: PITCH.goalTop + 34, radius: 24, active: true, pulse: 0 },
      { x: PITCH.right - 20, y: PITCH.goalBottom - 34, radius: 24, active: true, pulse: 2 },
      { x: PITCH.right - 120, y: PITCH.centerY, radius: 26, active: true, pulse: 4 },
    ];
  }

  public setKey(code: string, down: boolean): void {
    if (down) {
      this.keys.add(code);
      if (code === 'Space') {
        if (this.isReplaying) {
          this.skipReplay();
          return;
        }
        if (!this.spaceHeld) {
          this.spaceHeld = true;
          this.triggerKick(this.player, 0.82);
        }
      }
    } else {
      this.keys.delete(code);
      if (code === 'Space') {
        this.spaceHeld = false;
      }
    }
  }

  public setVirtualInput(moveX: number, moveY: number, kickDown: boolean): void {
    this.virtualMove.x = moveX;
    this.virtualMove.y = moveY;
    if (kickDown && !this.virtualKickHeld) {
      this.virtualKickHeld = true;
      this.triggerKick(this.player, 0.82);
    } else if (!kickDown) {
      this.virtualKickHeld = false;
    }
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public skipReplay(): void {
    if (this.isReplaying) {
      this.isReplaying = false;
      this.goalPauseTimer = 0;
      this.goalScorer = null;
      this.resetPositions();
      soundEngine.playWhistle('kickoff');
      this.emitHud();
    }
  }

  public hasLastReplay(): boolean {
    return this.lastGoalReplay.length > 10;
  }

  public playManualReplay(): void {
    if (this.lastGoalReplay.length > 10) {
      this.isReplaying = true;
      this.replayCursor = 0;
      this.emitHud();
    }
  }

  public update(dtRaw: number): void {
    if (this.paused || this.finished) return;
    const dt = Math.min(dtRaw, 0.04);

    // Decay visual effects
    this.netRippleLeft = Math.max(0, this.netRippleLeft - dt * 1.4);
    this.netRippleRight = Math.max(0, this.netRippleRight - dt * 1.4);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 24);
    this.cameraZoom += (1 - this.cameraZoom) * Math.min(1, dt * 6);
    this.updateParticles(dt);

    // Replay playback at 0.5x speed
    if (this.isReplaying) {
      this.replayCursor += 0.55;
      if (this.replayCursor >= this.lastGoalReplay.length - 1) {
        this.skipReplay();
      }
      return;
    }

    // Goal celebration pause before replay
    if (this.goalPauseTimer > 0) {
      this.goalPauseTimer -= dt;
      // Let ball settle into net
      this.ball.x += this.ball.vx * dt;
      this.ball.y += this.ball.vy * dt;
      this.ball.vx *= 0.92;
      this.ball.vy *= 0.92;

      if (this.goalPauseTimer <= 0) {
        if (this.lastGoalReplay.length > 20 && this.config.mode !== 'training') {
          this.isReplaying = true;
          this.replayCursor = 0;
          this.emitHud();
        } else {
          this.goalScorer = null;
          this.resetPositions();
          soundEngine.playWhistle('kickoff');
          this.emitHud();
        }
      }
      return;
    }

    // Match clock
    this.elapsedSeconds += dt;
    if (this.config.mode !== 'ten_goals' && this.config.mode !== 'training') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.finishMatch();
        return;
      }
    }

    // Update Player input
    this.updatePlayerInput(dt);

    // Update AI Bots (Ally & Rivals)
    if (this.config.mode !== 'training') {
      this.allyBots.forEach((bot) => this.updateAllyBotAI(bot, dt));
      this.rivalBots.forEach((bot, idx) => this.updateRivalBotAI(bot, idx, dt));
    }

    // Update Goalkeepers
    this.playerKeepers.forEach((k, i) => this.updateKeeperAI(k, 'left', i, this.playerKeepers.length, dt));
    this.rivalKeepers.forEach((k, i) => this.updateKeeperAI(k, 'right', i, this.rivalKeepers.length, dt));

    // Move entities & clamp to pitch
    this.stepEntity(this.player, dt, true);
    this.allyBots.forEach((bot) => this.stepEntity(bot, dt, true));
    this.rivalBots.forEach((bot) => this.stepEntity(bot, dt, true));
    this.playerKeepers.forEach((k) => this.stepKeeper(k, 'left', dt));
    this.rivalKeepers.forEach((k) => this.stepKeeper(k, 'right', dt));

    // Entity-Entity collisions
    const allPlayers: InternalPlayer[] = [
      this.player,
      ...this.allyBots,
      ...this.rivalBots,
      ...this.playerKeepers,
      ...this.rivalKeepers,
    ];
    for (let i = 0; i < allPlayers.length; i++) {
      for (let j = i + 1; j < allPlayers.length; j++) {
        this.resolveEntityPair(allPlayers[i], allPlayers[j]);
      }
    }

    // Ball physics + player-ball collisions
    this.stepBall(dt, allPlayers);

    // Training target check
    if (this.config.mode === 'training') {
      this.checkTrainingTargets();
    }

    // Possession tracking (closest team to ball)
    const minPlayerTeamDist = Math.min(
      Math.hypot(this.ball.x - this.player.x, this.ball.y - this.player.y),
      ...this.allyBots.map((a) => Math.hypot(this.ball.x - a.x, this.ball.y - a.y))
    );
    const minRivalTeamDist = this.rivalBots.length
      ? Math.min(...this.rivalBots.map((r) => Math.hypot(this.ball.x - r.x, this.ball.y - r.y)))
      : 9999;
    if (minPlayerTeamDist < minRivalTeamDist) this.playerPossessionTicks++;
    else this.rivalPossessionTicks++;

    // Record frame for goal replay (keep ~3.2s at 60fps = 190 frames)
    this.replayBuffer.push({
      playerX: this.player.x,
      playerY: this.player.y,
      playerAngle: this.player.angle,
      allies: this.allyBots.map((a) => ({ x: a.x, y: a.y, angle: a.angle })),
      rivals: this.rivalBots.map((r) => ({ x: r.x, y: r.y, angle: r.angle })),
      ballX: this.ball.x,
      ballY: this.ball.y,
      ballSpin: this.ball.spinAngle,
      keepers: [...this.playerKeepers, ...this.rivalKeepers].map((k) => ({
        x: k.x,
        y: k.y,
        angle: k.angle,
      })),
    });
    if (this.replayBuffer.length > 190) {
      this.replayBuffer.shift();
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private updatePlayerInput(dt: number): void {
    const scheme: ControlScheme = this.save.settings.controls;
    let mx = this.virtualMove.x;
    let my = this.virtualMove.y;

    const useWasd = scheme === 'both' || scheme === 'wasd';
    const useArrows = scheme === 'both' || scheme === 'arrows';

    if (useWasd) {
      if (this.keys.has('KeyA')) mx -= 1;
      if (this.keys.has('KeyD')) mx += 1;
      if (this.keys.has('KeyW')) my -= 1;
      if (this.keys.has('KeyS')) my += 1;
    }
    if (useArrows) {
      if (this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('ArrowRight')) mx += 1;
      if (this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('ArrowDown')) my += 1;
    }

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    // Sprint with Shift
    const wantsSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && len > 0.1;
    const sprinting = wantsSprint && this.player.stamina > 0.08;
    if (sprinting) {
      this.player.stamina = Math.max(0, this.player.stamina - dt * 0.42);
    } else {
      this.player.stamina = Math.min(1, this.player.stamina + dt * this.player.recoveryRate);
    }

    const targetMax = this.player.baseSpeed * (sprinting ? 1.28 : 1);
    this.player.vx += mx * this.player.accel * dt;
    this.player.vy += my * this.player.accel * dt;

    const spd = Math.hypot(this.player.vx, this.player.vy);
    if (spd > targetMax) {
      this.player.vx = (this.player.vx / spd) * targetMax;
      this.player.vy = (this.player.vy / spd) * targetMax;
    }
    if (len < 0.05) {
      this.player.vx *= Math.pow(0.0015, dt);
      this.player.vy *= Math.pow(0.0015, dt);
    }

    if (spd > 15) {
      this.player.angle = Math.atan2(this.player.vy, this.player.vx);
    }

    // Player Trail particles
    if (this.save.club.trailId !== 'none' && spd > 130 && this.save.settings.graphicsQuality !== 'low') {
      if (Math.random() < 0.55) {
        const trailColors: Record<string, string> = {
          emerald_spark: '#34D399',
          gold_dust: '#FACC15',
          crimson_flame: '#F97316',
          cyan_laser: '#22D3EE',
        };
        this.particles.push({
          x: this.player.x - Math.cos(this.player.angle) * 16 + (Math.random() - 0.5) * 10,
          y: this.player.y - Math.sin(this.player.angle) * 16 + (Math.random() - 0.5) * 10,
          vx: -this.player.vx * 0.15,
          vy: -this.player.vy * 0.15,
          life: 0.35,
          maxLife: 0.35,
          size: 3 + Math.random() * 2.5,
          color: trailColors[this.save.club.trailId] || '#34D399',
        });
      }
    }
  }

  private updateAllyBotAI(bot: InternalPlayer, dt: number): void {
    const b = this.ball;
    const goalTargetX = PITCH.right;
    const goalTargetY = PITCH.centerY + Math.sin(this.elapsedSeconds * 1.5) * 36;

    const humanDist = Math.hypot(b.x - this.player.x, b.y - this.player.y);
    const botDist = Math.hypot(b.x - bot.x, b.y - bot.y);

    let desiredX: number;
    let desiredY: number;

    // If human is clearly controlling/chasing ball nearby, ally supports from an open lane or defends
    if (humanDist < botDist - 25 && b.x > PITCH.left + 220) {
      desiredX = Math.max(PITCH.left + 140, Math.min(PITCH.centerX + 180, b.x - 110));
      desiredY = b.y < PITCH.centerY ? Math.min(PITCH.bottom - 90, b.y + 135) : Math.max(PITCH.top + 90, b.y - 135);
    } else {
      const toGoalX = goalTargetX - b.x;
      const toGoalY = goalTargetY - b.y;
      const distGoal = Math.hypot(toGoalX, toGoalY) || 1;
      desiredX = b.x - (toGoalX / distGoal) * 26;
      desiredY = b.y - (toGoalY / distGoal) * 26;

      if (b.x < PITCH.left + 160 && bot.x > b.x) {
        desiredX = b.x - 28;
        desiredY = b.y + (b.y < PITCH.centerY ? 38 : -38);
      }
    }

    desiredX = Math.max(PITCH.left + 32, Math.min(PITCH.right - 32, desiredX));
    desiredY = Math.max(PITCH.top + 32, Math.min(PITCH.bottom - 32, desiredY));

    const dx = desiredX - bot.x;
    const dy = desiredY - bot.y;
    const dist = Math.hypot(dx, dy) || 1;
    const mx = dist > 8 ? dx / dist : 0;
    const my = dist > 8 ? dy / dist : 0;

    bot.vx += mx * bot.accel * dt;
    bot.vy += my * bot.accel * dt;
    const spd = Math.hypot(bot.vx, bot.vy);
    if (spd > bot.baseSpeed) {
      bot.vx = (bot.vx / spd) * bot.baseSpeed;
      bot.vy = (bot.vy / spd) * bot.baseSpeed;
    }
    if (spd > 15) {
      bot.angle = Math.atan2(bot.vy, bot.vx);
    }

    if (botDist < bot.radius + b.radius + 14 && bot.kickCooldown <= 0 && b.x > bot.x - 6) {
      this.triggerKick(bot, 0.82, { x: goalTargetX, y: goalTargetY });
    }
  }

  private updateRivalBotAI(r: InternalPlayer, botIndex: number, dt: number): void {
    const b = this.ball;
    const diffMult = this.getDifficultyMultiplier(this.config.difficulty);

    // Rival attacks left goal (PITCH.left, PITCH.centerY)
    const goalTargetX = PITCH.left;
    const goalTargetY = PITCH.centerY + Math.sin(this.elapsedSeconds * 1.8 + botIndex) * 42;

    // Determine if this bot is the primary ball-chaser when 2 rival bots exist
    const isPrimaryChaser =
      this.rivalBots.length === 1 ||
      this.rivalBots.every((other) => {
        if (other === r) return true;
        return Math.hypot(b.x - r.x, b.y - r.y) <= Math.hypot(b.x - other.x, b.y - other.y);
      });

    let desiredX: number;
    let desiredY: number;

    if (isPrimaryChaser) {
      const toGoalX = goalTargetX - b.x;
      const toGoalY = goalTargetY - b.y;
      const distGoal = Math.hypot(toGoalX, toGoalY) || 1;
      const dirGoalX = toGoalX / distGoal;
      const dirGoalY = toGoalY / distGoal;

      desiredX = b.x - dirGoalX * 26;
      desiredY = b.y - dirGoalY * 26;

      if (b.x > PITCH.right - 160 && r.x < b.x) {
        desiredX = b.x + 28;
        desiredY = b.y + (b.y < PITCH.centerY ? -38 : 38);
      }
    } else {
      // Second rival bot holds smart defensive/support cover lane
      desiredX = Math.min(PITCH.right - 120, Math.max(PITCH.centerX - 60, b.x + 140));
      desiredY =
        b.y < PITCH.centerY
          ? Math.min(PITCH.bottom - 95, b.y + 125)
          : Math.max(PITCH.top + 95, b.y - 125);
    }

    desiredX = Math.max(PITCH.left + 32, Math.min(PITCH.right - 32, desiredX));
    desiredY = Math.max(PITCH.top + 32, Math.min(PITCH.bottom - 32, desiredY));

    const dx = desiredX - r.x;
    const dy = desiredY - r.y;
    const dist = Math.hypot(dx, dy) || 1;

    const mx = dist > 6 ? dx / dist : 0;
    const my = dist > 6 ? dy / dist : 0;

    r.vx += mx * r.accel * dt;
    r.vy += my * r.accel * dt;

    const spd = Math.hypot(r.vx, r.vy);
    if (spd > r.baseSpeed) {
      r.vx = (r.vx / spd) * r.baseSpeed;
      r.vy = (r.vy / spd) * r.baseSpeed;
    }

    if (spd > 15) {
      r.angle = Math.atan2(r.vy, r.vx);
    }

    const distBall = Math.hypot(b.x - r.x, b.y - r.y);
    if (distBall < r.radius + b.radius + 14 && r.kickCooldown <= 0) {
      const ballLeftOfRival = b.x < r.x + 6;
      if (ballLeftOfRival) {
        const power = Math.min(1, 0.55 + 0.35 * diffMult);
        this.triggerKick(r, power, { x: goalTargetX, y: goalTargetY });
      }
    }
  }

  private updateKeeperAI(
    k: InternalPlayer,
    side: 'left' | 'right',
    index: number,
    totalKeepers: number,
    dt: number
  ): void {
    const homeX = side === 'left' ? PITCH.left + 26 : PITCH.right - 26;
    const b = this.ball;

    // Predict ball Y when approaching goal
    let targetY = b.y;
    if ((side === 'left' && b.vx < -40) || (side === 'right' && b.vx > 40)) {
      const timeToLine = Math.abs((homeX - b.x) / b.vx);
      if (timeToLine < 0.7 && !k.isWeakened) {
        targetY = b.y + b.vy * timeToLine * 0.65;
      }
    }

    // Divide vertical zone if 2 extreme keepers
    let minY = PITCH.goalTop + 14;
    let maxY = PITCH.goalBottom - 14;
    if (totalKeepers === 2) {
      const mid = PITCH.centerY;
      if (index === 0) {
        maxY = mid - 6;
      } else {
        minY = mid + 6;
      }
    }
    targetY = Math.max(minY, Math.min(maxY, targetY));

    // Slightly step out if ball is in goal box
    const inDangerZone =
      side === 'left'
        ? b.x < PITCH.left + 120 && Math.abs(b.y - PITCH.centerY) < 130
        : b.x > PITCH.right - 120 && Math.abs(b.y - PITCH.centerY) < 130;

    const targetX = inDangerZone && !k.isWeakened
      ? side === 'left'
        ? Math.min(PITCH.left + 58, b.x - 10)
        : Math.max(PITCH.right - 58, b.x + 10)
      : homeX;

    const dx = targetX - k.x;
    const dy = targetY - k.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > 4) {
      const moveSpd = Math.min(k.baseSpeed, dist * 9);
      k.vx = (dx / dist) * moveSpd;
      k.vy = (dy / dist) * moveSpd;
    } else {
      k.vx *= 0.7;
      k.vy *= 0.7;
    }

    k.angle = side === 'left' ? 0 : Math.PI;

    // Clear ball if right in front of keeper
    const distBall = Math.hypot(b.x - k.x, b.y - k.y);
    if (distBall < k.radius + b.radius + 9 && k.kickCooldown <= 0) {
      const clearTarget = {
        x: side === 'left' ? PITCH.centerX : PITCH.centerX,
        y: k.y + (Math.random() - 0.5) * 240,
      };
      this.triggerKick(k, k.isWeakened ? 0.45 : 0.72, clearTarget);
      if (side === 'left') this.playerSaves++;
      else this.rivalSaves++;
      soundEngine.playSave();
      this.floatingTexts.push({
        x: k.x,
        y: k.y - 26,
        text: '¡ATAJADA!',
        color: '#FBBF24',
        life: 0.9,
        maxLife: 0.9,
      });
    }
  }

  private stepEntity(e: InternalPlayer, dt: number, clampToPitch: boolean): void {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.kickCooldown = Math.max(0, e.kickCooldown - dt);
    e.kickAnim = Math.max(0, e.kickAnim - dt * 5);

    if (clampToPitch) {
      e.x = Math.max(PITCH.left + e.radius, Math.min(PITCH.right - e.radius, e.x));
      e.y = Math.max(PITCH.top + e.radius, Math.min(PITCH.bottom - e.radius, e.y));
    }
  }

  private stepKeeper(k: InternalPlayer, side: 'left' | 'right', dt: number): void {
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    k.kickCooldown = Math.max(0, k.kickCooldown - dt);
    k.kickAnim = Math.max(0, k.kickAnim - dt * 5);

    const minX = side === 'left' ? PITCH.left + k.radius : PITCH.right - 72;
    const maxX = side === 'left' ? PITCH.left + 72 : PITCH.right - k.radius;
    k.x = Math.max(minX, Math.min(maxX, k.x));
    k.y = Math.max(PITCH.goalTop - 10, Math.min(PITCH.goalBottom + 10, k.y));
  }

  private resolveEntityPair(a: InternalPlayer, b: InternalPlayer): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = a.radius + b.radius;
    if (dist > 0 && dist < minDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) * 0.5;
      if (!a.isKeeper) {
        a.x -= nx * overlap;
        a.y -= ny * overlap;
      }
      if (!b.isKeeper) {
        b.x += nx * overlap;
        b.y += ny * overlap;
      }
    }
  }

  private triggerKick(
    kicker: InternalPlayer,
    powerRatio: number,
    aimTarget?: { x: number; y: number }
  ): void {
    if (kicker.kickCooldown > 0) return;
    const b = this.ball;
    const dx = b.x - kicker.x;
    const dy = b.y - kicker.y;
    const dist = Math.hypot(dx, dy);
    const reach = kicker.radius + b.radius + 22 * kicker.ballControl;

    if (dist <= reach) {
      let dirX = dx / (dist || 1);
      let dirY = dy / (dist || 1);

      if (aimTarget) {
        const tx = aimTarget.x - b.x;
        const ty = aimTarget.y - b.y;
        const td = Math.hypot(tx, ty) || 1;
        dirX = dirX * 0.35 + (tx / td) * 0.65;
        dirY = dirY * 0.35 + (ty / td) * 0.65;
        const n = Math.hypot(dirX, dirY) || 1;
        dirX /= n;
        dirY /= n;
      }

      const force = kicker.shotPower * (0.55 + powerRatio * 0.65);
      b.vx = dirX * force + kicker.vx * 0.25;
      b.vy = dirY * force + kicker.vy * 0.25;

      const shotSpeedKmh = Math.round(Math.hypot(b.vx, b.vy) * 0.145);
      if (shotSpeedKmh > this.maxShotKmh) {
        this.maxShotKmh = shotSpeedKmh;
      }

      if (kicker === this.player || this.allyBots.includes(kicker)) {
        this.playerShots++;
        this.lastTouchTeam = 'player';
        if (kicker === this.player && powerRatio > 0.72) {
          this.shakeIntensity = Math.max(this.shakeIntensity, 5);
          this.cameraZoom = 1.025;
        }
      } else if (this.rivalBots.includes(kicker)) {
        this.rivalShots++;
        this.lastTouchTeam = 'rival';
      }

      kicker.kickAnim = 1;
      kicker.kickCooldown = 0.22;
      soundEngine.playKick(powerRatio);

      // Kick particles
      const pCount = powerRatio > 0.7 ? 14 : 6;
      for (let i = 0; i < pCount; i++) {
        const pa = Math.atan2(-dirY, -dirX) + (Math.random() - 0.5) * 1.1;
        const ps = 60 + Math.random() * 140;
        this.particles.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(pa) * ps,
          vy: Math.sin(pa) * ps,
          life: 0.35,
          maxLife: 0.35,
          size: 3,
          color: powerRatio > 0.7 ? '#F59E0B' : '#E2E8F0',
        });
      }
    } else {
      // Whiff animation still gives snappy feel
      kicker.kickAnim = 0.6;
      kicker.kickCooldown = 0.18;
    }
  }

  private stepBall(dt: number, players: InternalPlayer[]): void {
    const b = this.ball;
    const subSteps = 2;
    const subDt = dt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      // Friction
      const friction = Math.pow(0.42, subDt);
      b.vx *= friction;
      b.vy *= friction;
      b.spinAngle += (Math.hypot(b.vx, b.vy) * subDt) / b.radius;

      // Player-ball elastic & dribble collisions
      for (const p of players) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const dist = Math.hypot(dx, dy);
        const minDist = p.radius + b.radius;

        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = p.x + nx * (minDist + 0.5);
          b.y = p.y + ny * (minDist + 0.5);

          const relVx = b.vx - p.vx;
          const relVy = b.vy - p.vy;
          const sepVel = relVx * nx + relVy * ny;

          if (sepVel < 0) {
            const restitution = p.isKeeper ? 0.88 : 0.78 / Math.sqrt(p.ballControl);
            const j = -(1 + restitution) * sepVel;
            b.vx += nx * j + p.vx * 0.32;
            b.vy += ny * j + p.vy * 0.32;

            const impactSpd = Math.abs(sepVel);
            if (p.isKeeper && impactSpd > 240) {
              if (this.playerKeepers.includes(p)) this.playerSaves++;
              else this.rivalSaves++;
              soundEngine.playSave();
              this.floatingTexts.push({
                x: p.x,
                y: p.y - 24,
                text: '¡ATAJADA!',
                color: '#FBBF24',
                life: 0.75,
                maxLife: 0.75,
              });
            } else if (impactSpd > 80) {
              soundEngine.playBounce(Math.min(1, impactSpd / 500));
            }
          }

          if (p === this.player || this.allyBots.includes(p)) this.lastTouchTeam = 'player';
          else if (this.rivalBots.includes(p)) this.lastTouchTeam = 'rival';
        }
      }

      // Goalposts collisions
      const posts = [
        { x: PITCH.left, y: PITCH.goalTop },
        { x: PITCH.left, y: PITCH.goalBottom },
        { x: PITCH.right, y: PITCH.goalTop },
        { x: PITCH.right, y: PITCH.goalBottom },
      ];
      for (const post of posts) {
        const dx = b.x - post.x;
        const dy = b.y - post.y;
        const dist = Math.hypot(dx, dy);
        const minD = b.radius + 5.5;
        if (dist > 0 && dist < minD) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = post.x + nx * minD;
          b.y = post.y + ny * minD;
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            b.vx -= 1.85 * dot * nx;
            b.vy -= 1.85 * dot * ny;
            this.shakeIntensity = 6;
            soundEngine.playPostHit();
          }
        }
      }

      // Top & Bottom touchline bounce
      if (b.y - b.radius < PITCH.top) {
        b.y = PITCH.top + b.radius;
        b.vy = Math.abs(b.vy) * 0.82;
        soundEngine.playBounce(0.3);
      } else if (b.y + b.radius > PITCH.bottom) {
        b.y = PITCH.bottom - b.radius;
        b.vy = -Math.abs(b.vy) * 0.82;
        soundEngine.playBounce(0.3);
      }

      // Left & Right wall vs Goal mouth
      const inGoalMouth = b.y > PITCH.goalTop + 4 && b.y < PITCH.goalBottom - 4;
      if (!inGoalMouth) {
        if (b.x - b.radius < PITCH.left) {
          b.x = PITCH.left + b.radius;
          b.vx = Math.abs(b.vx) * 0.82;
          soundEngine.playBounce(0.35);
        } else if (b.x + b.radius > PITCH.right) {
          b.x = PITCH.right - b.radius;
          b.vx = -Math.abs(b.vx) * 0.82;
          soundEngine.playBounce(0.35);
        }
      } else {
        // Check if ball fully crossed goal line!
        if (b.x + b.radius < PITCH.left - 4) {
          if (this.config.mode === 'training') {
            this.resetPositions();
          } else {
            this.scoreGoal('rival');
          }
          return;
        } else if (b.x - b.radius > PITCH.right + 4) {
          if (this.config.mode === 'training') {
            this.trainingScore += 100;
            soundEngine.playGoal(true);
            this.netRippleRight = 1;
            spawnGoalCelebrationParticles(
              this.save.club.celebrationId,
              PITCH.right + 16,
              b.y,
              this.save.club.primaryColor,
              this.particles,
              this.shockwaves
            );
            this.resetPositions();
            this.emitHud();
          } else {
            this.scoreGoal('player');
          }
          return;
        }
      }
    }

    // Update ball trail
    if (Math.hypot(b.vx, b.vy) > 120) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 10) b.trail.shift();
    } else if (b.trail.length > 0) {
      b.trail.shift();
    }
  }

  private checkTrainingTargets(): void {
    for (const t of this.trainingTargets) {
      if (!t.active) continue;
      const d = Math.hypot(this.ball.x - t.x, this.ball.y - t.y);
      if (d < this.ball.radius + t.radius) {
        t.active = false;
        this.trainingScore += 50;
        soundEngine.playPurchase();
        this.floatingTexts.push({
          x: t.x,
          y: t.y - 16,
          text: '+50 PRECISIÓN',
          color: '#F59E0B',
          life: 1,
          maxLife: 1,
        });
        for (let i = 0; i < 18; i++) {
          const a = (i * Math.PI * 2) / 18;
          this.particles.push({
            x: t.x,
            y: t.y,
            vx: Math.cos(a) * 140,
            vy: Math.sin(a) * 140,
            life: 0.5,
            maxLife: 0.5,
            size: 3.5,
            color: '#F59E0B',
          });
        }
        setTimeout(() => {
          t.x = PITCH.right - 22 - Math.random() * 140;
          t.y = PITCH.goalTop + 20 + Math.random() * (PITCH.goalBottom - PITCH.goalTop - 40);
          t.active = true;
        }, 1100);
        this.emitHud();
      }
    }
  }

  private scoreGoal(scoringTeam: 'player' | 'rival'): void {
    const speedKmh = Math.max(35, Math.round(Math.hypot(this.ball.vx, this.ball.vy) * 0.145));
    this.lastGoalSpeedKmh = speedKmh;
    if (speedKmh > this.maxShotKmh) this.maxShotKmh = speedKmh;

    if (this.fastestGoalSec === null) {
      this.fastestGoalSec = Math.round(this.elapsedSeconds * 10) / 10;
    }

    this.goalTimeline.push({
      timeSec: Math.round(this.elapsedSeconds),
      team: scoringTeam,
      speedKmh,
    });

    if (scoringTeam === 'player') {
      this.playerScore++;
      this.netRippleRight = 1;
    } else {
      this.rivalScore++;
      this.netRippleLeft = 1;
    }

    this.goalScorer = scoringTeam;
    this.goalPauseTimer = 1.65;
    this.shakeIntensity = 12;
    this.cameraZoom = 1.045;
    this.lastGoalReplay = [...this.replayBuffer];

    const gx = scoringTeam === 'player' ? PITCH.right + 16 : PITCH.left - 16;
    const teamColor =
      scoringTeam === 'player' ? this.save.club.primaryColor : this.rivalTeam.primaryColor;

    spawnGoalCelebrationParticles(
      scoringTeam === 'player' ? this.save.club.celebrationId : 'confetti',
      gx,
      this.ball.y,
      teamColor,
      this.particles,
      this.shockwaves
    );

    soundEngine.playGoal(scoringTeam === 'player');
    this.emitHud();

    // Check 10-goal win condition immediately
    if (this.config.mode === 'ten_goals' && (this.playerScore >= 10 || this.rivalScore >= 10)) {
      setTimeout(() => {
        if (!this.finished) this.finishMatch();
      }, 1400);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.radius = sw.maxRadius * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 32 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  public finishMatch(): void {
    if (this.finished) return;
    this.finished = true;
    soundEngine.playWhistle('fulltime');

    const outcome: 'win' | 'draw' | 'loss' =
      this.playerScore > this.rivalScore
        ? 'win'
        : this.playerScore === this.rivalScore
        ? 'draw'
        : 'loss';

    const totalTicks = this.playerPossessionTicks + this.rivalPossessionTicks || 1;
    const playerPossessionPct = Math.round((this.playerPossessionTicks / totalTicks) * 100);

    // Economy rules from specification:
    // Victory: 100 coins | Ten-goals victory: 150 coins | Draw: 35 coins | Defeat: 0 coins
    let coinsEarned = 0;
    if (this.config.mode === 'training') {
      coinsEarned = Math.min(40, Math.floor(this.trainingScore / 25));
    } else if (outcome === 'win') {
      coinsEarned = this.config.mode === 'ten_goals' ? 150 : 100;
      if (this.config.difficulty === 'hard') coinsEarned += 20;
      if (this.config.difficulty === 'legend') coinsEarned += 45;
      if (this.config.mode === 'survival') {
        coinsEarned += (this.config.survivalWave || 1) * 25;
      }
    } else if (outcome === 'draw') {
      coinsEarned = 35;
    } else {
      coinsEarned = 0;
    }

    const xpEarned =
      this.config.mode === 'training'
        ? 25 + Math.floor(this.trainingScore / 20)
        : outcome === 'win'
        ? 90 + this.playerScore * 10
        : outcome === 'draw'
        ? 45 + this.playerScore * 8
        : 20 + this.playerScore * 5;

    const summary: MatchResultSummary = {
      config: this.config,
      playerScore: this.playerScore,
      rivalScore: this.rivalScore,
      outcome,
      coinsEarned,
      xpEarned,
      leveledUp: false,
      newLevel: this.save.level,
      stats: {
        playerShots: this.playerShots,
        rivalShots: this.rivalShots,
        playerSaves: this.playerSaves,
        rivalSaves: this.rivalSaves,
        playerPossessionPct,
        maxShotKmh: this.maxShotKmh,
        fastestGoalSec: this.fastestGoalSec,
        goalTimeline: this.goalTimeline,
      },
      newlyUnlockedAchievements: [],
    };

    this.emitHud();
    if (this.onMatchFinish) {
      this.onMatchFinish(summary);
    }
  }

  private emitHud(): void {
    if (!this.onHudUpdate) return;
    this.onHudUpdate({
      playerScore: this.playerScore,
      rivalScore: this.rivalScore,
      timeRemaining: this.timeRemaining,
      elapsedSeconds: this.elapsedSeconds,
      isGoalPause: this.goalPauseTimer > 0,
      isReplaying: this.isReplaying,
      goalScorer: this.goalScorer,
      lastGoalSpeedKmh: this.lastGoalSpeedKmh,
      stamina: this.player.stamina,
      kickCharge: this.player.kickCharge,
      trainingScore: this.trainingScore,
      isFinished: this.finished,
    });
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const quality: GraphicsQuality = this.save.settings.graphicsQuality;
    ctx.save();

    // Camera zoom & screen shake
    const sx = (Math.random() - 0.5) * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * this.shakeIntensity;
    ctx.translate(ARENA_W / 2 + sx, ARENA_H / 2 + sy);
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(-ARENA_W / 2, -ARENA_H / 2);

    drawStadiumAndPitch(
      ctx,
      this.config.stadiumId,
      quality,
      this.netRippleLeft,
      this.netRippleRight,
      this.elapsedSeconds,
      this.config.mode === 'training' ? this.trainingTargets : undefined
    );

    if (this.isReplaying && this.lastGoalReplay.length > 0) {
      const idx = Math.min(this.lastGoalReplay.length - 1, Math.floor(this.replayCursor));
      const frame = this.lastGoalReplay[idx];

      // Draw replay frame entities
      drawBall(
        ctx,
        {
          x: frame.ballX,
          y: frame.ballY,
          vx: 150,
          vy: 0,
          radius: this.ball.radius,
          spinAngle: frame.ballSpin,
          trail: [],
        },
        this.config.ballId,
        quality
      );

      drawPlayerShape(
        ctx,
        { ...this.player, x: frame.playerX, y: frame.playerY, angle: frame.playerAngle, kickCharge: 0 },
        quality
      );
      this.allyBots.forEach((bot, idx) => {
        const af = frame.allies[idx];
        if (af) {
          drawPlayerShape(ctx, { ...bot, x: af.x, y: af.y, angle: af.angle, kickCharge: 0 }, quality);
        }
      });
      this.rivalBots.forEach((bot, idx) => {
        const rf = frame.rivals[idx];
        if (rf) {
          drawPlayerShape(ctx, { ...bot, x: rf.x, y: rf.y, angle: rf.angle, kickCharge: 0 }, quality);
        }
      });

      const allKeepers = [...this.playerKeepers, ...this.rivalKeepers];
      allKeepers.forEach((k, kIdx) => {
        const kf = frame.keepers[kIdx];
        if (kf) {
          drawPlayerShape(ctx, { ...k, x: kf.x, y: kf.y, angle: kf.angle }, quality);
        }
      });

      // Subtle replay vignette border
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, ARENA_W - 12, ARENA_H - 12);
    } else {
      // Live render
      drawBall(ctx, this.ball, this.config.ballId, quality);

      for (const k of this.playerKeepers) drawPlayerShape(ctx, k, quality);
      for (const k of this.rivalKeepers) drawPlayerShape(ctx, k, quality);
      drawPlayerShape(ctx, this.player, quality);
      for (const bot of this.allyBots) drawPlayerShape(ctx, bot, quality);
      for (const bot of this.rivalBots) drawPlayerShape(ctx, bot, quality);
    }

    drawParticlesAndEffects(ctx, this.particles, this.shockwaves, this.floatingTexts);
    drawFloodlightOverlay(ctx, quality);
    ctx.restore();
  }
}

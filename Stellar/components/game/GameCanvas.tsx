"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CELESTIAL_BODIES,
  NPC_ARCHETYPES,
  WAVE_THEMES,
  type CelestialBody,
  type NpcArchetype,
} from "./data";

const CANVAS_W = 960;
const CANVAS_H = 640;

type Difficulty = "easy" | "medium" | "hard" | "ultra";

const EXP_PER_LEVEL: number[] = [0, 20, 40, 70, 90, 100, 140, 190, 190, 200];

const DIFFICULTY: Record<Difficulty, {
  label: string;
  color: string;
  spawnDivisor: number;
  speedMult: number;
  hpMult: number;
  dmgMult: number;
  fireRateMult: number;
  playerHp: number;
  playerSpeed: number;
  scoreMult: number;
}> = {
  easy: { label: "Easy", color: "#34d399", spawnDivisor: 1.7, speedMult: 0.7, hpMult: 0.55, dmgMult: 0.6, fireRateMult: 1.6, playerHp: 160, playerSpeed: 5.5, scoreMult: 0.7 },
  medium: { label: "Medium", color: "#fbbf24", spawnDivisor: 1.0, speedMult: 1.0, hpMult: 1.0, dmgMult: 1.0, fireRateMult: 1.0, playerHp: 100, playerSpeed: 4.5, scoreMult: 1.0 },
  hard: { label: "Hard", color: "#f87171", spawnDivisor: 0.75, speedMult: 1.3, hpMult: 1.4, dmgMult: 1.3, fireRateMult: 0.85, playerHp: 80, playerSpeed: 4.0, scoreMult: 1.6 },
  ultra: { label: "Ultra Hard", color: "#7c3aed", spawnDivisor: 0.5, speedMult: 1.7, hpMult: 2.1, dmgMult: 1.7, fireRateMult: 0.65, playerHp: 55, playerSpeed: 3.5, scoreMult: 2.5 },
};

const DIFFICULTY_KEYS = ["easy", "medium", "hard", "ultra"] as const;

type Vec = { x: number; y: number };

// ---------------------------------------------------------------------------
// Audio (Web Audio API, no external assets)
// ---------------------------------------------------------------------------
let audioCtx: AudioContext | null = null;

function ensureAudio() {
  if (audioCtx) return audioCtx;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  audioCtx = new Ctx();
  return audioCtx;
}

function playTone(type: OscillatorType, freq: number, duration: number, vol = 0.1, fade = true) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol, t);
  if (fade) {
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  }
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

function sfxShoot() { playTone("square", 880, 0.06, 0.08); playTone("square", 660, 0.06, 0.06); }
function sfxHit() { playTone("square", 220, 0.12, 0.1); }
function sfxExplode() { playTone("sawtooth", 110, 0.25, 0.15); playTone("sawtooth", 80, 0.35, 0.1); }
function sfxPowerup() { playTone("sine", 880, 0.15, 0.1); playTone("sine", 1320, 0.15, 0.1); }
function sfxWave() { playTone("square", 520, 0.12, 0.1); playTone("square", 780, 0.12, 0.1); }

// ---------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------
class Particle {
  x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number;
  constructor(x: number, y: number, color: string, speed = 3) {
    const angle = Math.random() * Math.PI * 2;
    this.x = x; this.y = y;
    this.vx = Math.cos(angle) * (Math.random() * speed + 0.5);
    this.vy = Math.sin(angle) * (Math.random() * speed + 0.5);
    this.life = 1; this.maxLife = 30 + Math.random() * 30;
    this.color = color; this.size = Math.random() * 4 + 2;
  }
  update() { this.x += this.vx; this.y += this.vy; this.life -= 1 / this.maxLife; this.vx *= 0.92; this.vy *= 0.92; }
  draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * this.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  dead() { return this.life <= 0; }
}

class Bullet {
  x: number; y: number; vx: number; vy: number; radius = 3; damage: number; owner: "player" | "enemy"; life = 60;
  pierceCount = 0; explosive = false; homing = false; homingTarget: { x: number; y: number } | null = null;
  constructor(x: number, y: number, vx: number, vy: number, damage: number, owner: "player" | "enemy") {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.damage = damage; this.owner = owner;
  }
  update(enemies: Enemy[] = []) {
    this.x += this.vx; this.y += this.vy; this.life -= 1;
    if (this.homing && this.owner === "player" && enemies.length > 0) {
      if (!this.homingTarget) {
        let nearest: Enemy | null = null; let nearestDist = Infinity;
        for (const e of enemies) { const d = Math.hypot(e.x - this.x, e.y - this.y); if (d < nearestDist) { nearestDist = d; nearest = e; } }
        if (nearest) this.homingTarget = { x: nearest.x, y: nearest.y };
      }
      if (this.homingTarget) {
        const dx = this.homingTarget.x - this.x; const dy = this.homingTarget.y - this.y; const dist = Math.hypot(dx, dy) || 1;
        this.vx += (dx / dist) * 0.15; this.vy += (dy / dist) * 0.15;
        const curSpeed = Math.hypot(this.vx, this.vy);
        if (curSpeed > 0) { const ts = 7; this.vx = (this.vx / curSpeed) * ts; this.vy = (this.vy / curSpeed) * ts; }
      }
    }
  }
  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.owner === "player" ? "#22d3ee" : "#f87171";
    ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2); ctx.fill();
  }
  dead() { return this.life <= 0 || this.x < 0 || this.x > CANVAS_W || this.y < 0 || this.y > CANVAS_H; }
}

class Enemy {
  x: number; y: number; archetype: NpcArchetype; vx: number; vy: number; hp: number; shield: number; maxHp: number; radius: number; shootTimer = 0; angle = 0;
  constructor(x: number, y: number, archetype: NpcArchetype, target: Vec) {
    this.x = x; this.y = y; this.archetype = archetype;
    this.hp = archetype.hull; this.shield = archetype.shield; this.maxHp = archetype.hull; this.radius = archetype.size;
    const dx = target.x - x; const dy = target.y - y; const dist = Math.hypot(dx, dy) || 1;
    this.vx = (dx / dist) * archetype.speed; this.vy = (dy / dist) * archetype.speed; this.angle = Math.atan2(dy, dx);
  }
  update(player: Vec) {
    const dx = player.x - this.x; const dy = player.y - this.y; const dist = Math.hypot(dx, dy) || 1;
    const steer = 0.05;
    this.vx += (dx / dist) * steer; this.vy += (dy / dist) * steer;
    const curSpeed = Math.hypot(this.vx, this.vy);
    const maxSpeed = this.archetype.speed * 2.2;
    if (curSpeed > maxSpeed) { const s = maxSpeed / curSpeed; this.vx *= s; this.vy *= s; }
    this.x += this.vx; this.y += this.vy; this.angle = Math.atan2(dy, dx);
    if (this.shootTimer > 0) this.shootTimer--;
  }
  draw(ctx: CanvasRenderingContext2D) {
    const { x, y, angle, radius, archetype } = this;
    ctx.save(); ctx.translate(x, y); ctx.rotate(this.angle);
    ctx.strokeStyle = archetype.color; ctx.lineWidth = 2; ctx.shadowColor = archetype.color; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(radius, 0); ctx.lineTo(-radius * 0.6, -radius * 0.8); ctx.lineTo(-radius * 0.6, radius * 0.8); ctx.closePath(); ctx.stroke();
    if (this.shield > 0) { ctx.strokeStyle = "#60a5fa"; ctx.lineWidth = 1.5; ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, 0, radius + 2, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  dead() { return this.hp <= 0 && this.shield <= 0; }
}

class Boss extends Enemy {
  phase = 1; maxPhases = 3; rage = false; difficultyKey: Difficulty; speed: number; sides: number;
  constructor(x: number, y: number, archetype: NpcArchetype, target: Vec, wave: number, difficultyKey: Difficulty) {
    super(x, y, archetype, target);
    this.sides = wave === 1 ? 0 : wave + 1;
    this.radius = archetype.size * (2.2 + this.sides * 0.15);
    const sideMult = 1 + this.sides * 0.5;
    this.hp = Math.round(archetype.hull * 6 * sideMult * (1 + wave * 0.15));
    this.shield = Math.round(archetype.shield * 4 * sideMult);
    this.maxHp = this.hp;
    this.speed = archetype.speed * 0.4 * DIFFICULTY[difficultyKey].speedMult / (1 + this.sides * 0.08);
    this.difficultyKey = difficultyKey;
    this.vx = 0; this.vy = 0; this.shootTimer = 0; this.angle = Math.PI / 2;
  }
  update(player: Vec) {
    const diff = DIFFICULTY[this.difficultyKey];
    const dx = player.x - this.x;
    const steer = 0.015 * diff.speedMult;
    this.vx += (dx / Math.max(Math.abs(dx), 1)) * steer;
    const maxVx = this.speed * 1.2;
    if (Math.abs(this.vx) > maxVx) this.vx = Math.sign(this.vx) * maxVx;
    this.x += this.vx; this.y += this.speed * 0.35;
    this.x = Math.max(this.radius, Math.min(CANVAS_W - this.radius, this.x));
    this.y = Math.min(CANVAS_H - this.radius, Math.max(this.radius, this.y));
    if (this.hp / this.maxHp < 0.35 && !this.rage) { this.rage = true; this.speed *= 1.5; }
    if (this.shootTimer > 0) this.shootTimer--;
    this.angle = Math.PI / 2;
  }
  draw(ctx: CanvasRenderingContext2D) {
    const { x, y, radius, archetype, sides } = this;
    ctx.save(); ctx.translate(x, y); ctx.rotate(this.angle);
    ctx.lineWidth = 3; ctx.shadowColor = archetype.color; ctx.shadowBlur = 20;
    ctx.strokeStyle = archetype.color; ctx.beginPath();
    if (sides === 0) { ctx.arc(0, 0, radius, 0, Math.PI * 2); }
    else { for (let i = 0; i <= sides; i++) { const ax = Math.cos((i * 2 * Math.PI) / sides) * radius; const ay = Math.sin((i * 2 * Math.PI) / sides) * radius; if (i === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay); } }
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = "#050508"; ctx.beginPath(); ctx.arc(0, 0, radius * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#e7e7ef"; ctx.lineWidth = 2; ctx.stroke();
    if (this.shield > 0) { ctx.strokeStyle = "#60a5fa"; ctx.lineWidth = 2.5; ctx.shadowBlur = 14; ctx.beginPath(); if (sides === 0) { ctx.arc(0, 0, radius + 6, 0, Math.PI * 2); } else { for (let i = 0; i <= sides; i++) { const ax = Math.cos((i * 2 * Math.PI) / sides) * (radius + 6); const ay = Math.sin((i * 2 * Math.PI) / sides) * (radius + 6); if (i === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay); } } ctx.closePath(); ctx.stroke(); }
    if (this.rage) { ctx.strokeStyle = "#f87171"; ctx.lineWidth = 1; ctx.shadowBlur = 24; ctx.beginPath(); if (sides === 0) { ctx.arc(0, 0, radius + 10 + Math.sin(Date.now() / 100) * 4, 0, Math.PI * 2); } else { for (let i = 0; i <= sides; i++) { const pulse = radius + 10 + Math.sin(Date.now() / 100) * 4; const ax = Math.cos((i * 2 * Math.PI) / sides) * pulse; const ay = Math.sin((i * 2 * Math.PI) / sides) * pulse; if (i === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay); } } ctx.closePath(); ctx.stroke(); }
    ctx.restore();
  }
  dead() { return this.hp <= 0 && this.shield <= 0; }
}

class Player {
  x: number; y: number; angle = 0; radius = 10; hp = 100; maxHp = 100; shield = 0;
  shootTimer = 0; invuln = 0; speed = 4.5;
  activePowerUps: Set<PowerUpType> = new Set();
  skills: Set<string> = new Set();
  damageMult = 1; fireRateMult = 1; moveSpeedMult = 1; maxHpBonus = 0;
  critChance = 0; lifeSteal = 0; expGainMult = 1;
  weaponLevels: Map<string, number> = new Map();
  evolvedWeapons: Set<string> = new Set();
  novaCount = 0; droneAngle = 0; shieldRegenTimer = 0;

  constructor() { this.x = CANVAS_W / 2; this.y = CANVAS_H / 2; }

  update(keys: Set<string>, target: Vec) {
    let dx = 0; let dy = 0;
    if (keys.has("ArrowUp") || keys.has("w") || keys.has("W")) dy -= 1;
    if (keys.has("ArrowDown") || keys.has("s") || keys.has("S")) dy += 1;
    if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("d") || keys.has("D")) dx += 1;
    const len = Math.hypot(dx, dy);
    if (len > 0) { this.x += (dx / len) * this.speed; this.y += (dy / len) * this.speed; }
    this.x = Math.max(this.radius, Math.min(CANVAS_W - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(CANVAS_H - this.radius, this.y));
    this.angle = Math.atan2(target.y - this.y, target.x - this.x);
    if (this.shootTimer > 0) this.shootTimer--;
    if (this.invuln > 0) this.invuln--;
    if (this.activePowerUps.has("shield_overcharge")) {
      this.shieldRegenTimer++;
      if (this.shieldRegenTimer > 60) { this.shieldRegenTimer = 0; if (this.shield < 100) this.shield += 1; }
    }
    if (this.activePowerUps.has("drone_wing")) { this.droneAngle += 0.05; }
  }

  hasPowerUp(type: PowerUpType) { return this.activePowerUps.has(type); }
  addPowerUp(type: PowerUpType) {
    if (type === "heal") { this.hp = Math.min(this.maxHp, this.hp + 30); return; }
    if (type === "shield") { this.shield = 60; return; }
    if (type === "shield_overcharge") { this.shield = 100; return; }
    this.activePowerUps.add(type);
  }

  applySkill(skillId: string) {
    if (this.skills.has(skillId)) return;
    this.skills.add(skillId);
    switch (skillId) {
      case "dmg_up": this.damageMult += 0.25; break;
      case "fire_rate_up": this.fireRateMult *= 0.8; break;
      case "bullet_speed_up": break;
      case "hp_up": this.maxHp += 50; this.hp += 50; break;
      case "move_speed_up": this.moveSpeedMult += 0.3; this.speed *= 1.3; break;
      case "shield_up": this.shield += 60; break;
      case "crit_chance": this.critChance += 0.15; break;
      case "life_steal": this.lifeSteal += 1; break;
      case "exp_gain": this.expGainMult += 0.5; break;
      case "shield_regen": break;
      case "multi_shot": this.incrementWeaponLevel("multi_shot"); this.evolveWeapon("multi_shot"); break;
      case "explosive_rounds": this.incrementWeaponLevel("explosive_rounds"); break;
      case "max_hp_boost": this.maxHp += 100; this.hp += 100; break;
      case "orbital_satellite": break;
      case "time_warp": break;
      case "boss_slayer": break;
      case "triple_shot": this.incrementWeaponLevel("triple_shot"); this.evolveWeapon("triple_shot"); break;
      case "decashot": this.incrementWeaponLevel("decashot"); this.evolveWeapon("decashot"); break;
      case "laser": this.incrementWeaponLevel("laser"); this.evolveWeapon("laser"); break;
      case "rapid_fire": this.incrementWeaponLevel("rapid_fire"); this.evolveWeapon("rapid_fire"); break;
      case "big_bullet": this.incrementWeaponLevel("big_bullet"); break;
      case "homing_missile": this.incrementWeaponLevel("homing_missile"); break;
      case "pentashot": this.incrementWeaponLevel("pentashot"); this.evolveWeapon("pentashot"); break;
      case "plasma_cutter": this.incrementWeaponLevel("plasma_cutter"); this.evolveWeapon("plasma_cutter"); break;
      case "nova_burst": this.incrementWeaponLevel("nova_burst"); this.evolveWeapon("nova_burst"); break;
      case "speed_fire": this.incrementWeaponLevel("speed_fire"); this.evolveWeapon("speed_fire"); break;
    }
  }

  evolveWeapon(weaponId: string): boolean {
    const currentLevel = this.weaponLevels.get(weaponId) || 0;
    const maxLevel = 8;
    if (currentLevel >= maxLevel && !this.evolvedWeapons.has(weaponId)) {
      const evolutionMap: Record<string, string[]> = {
        triple_shot: ["pentashot", "plasma_cutter"],
        decashot: ["pentashot", "explosive_rounds"],
        laser: ["big_bullet", "homing_missile"],
        rapid_fire: ["speed_fire", "nova_burst"],
      };
      const required = evolutionMap[weaponId];
      if (required && required.every((r) => this.evolvedWeapons.has(r) || this.skills.has(r))) {
        this.evolvedWeapons.add(weaponId);
        return true;
      }
    }
    return false;
  }

  getWeaponLevel(weaponId: string): number { return this.weaponLevels.get(weaponId) || 0; }
  incrementWeaponLevel(weaponId: string) {
    const current = this.weaponLevels.get(weaponId) || 0;
    this.weaponLevels.set(weaponId, current + 1);
    return this.weaponLevels.get(weaponId)!;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.angle);
    ctx.shadowColor = "#22d3ee"; ctx.shadowBlur = this.invuln > 0 ? 0 : 14;
    ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(this.radius, 0); ctx.lineTo(-this.radius * 0.7, -this.radius * 0.9); ctx.lineTo(-this.radius * 0.5, 0); ctx.lineTo(-this.radius * 0.7, this.radius * 0.9); ctx.closePath(); ctx.stroke();
    if (this.shield > 0) { ctx.strokeStyle = "#60a5fa"; ctx.lineWidth = 2; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(0, 0, this.radius + 4, 0, Math.PI * 2); ctx.stroke(); }
    if (this.activePowerUps.has("drone_wing")) { ctx.shadowColor = "#eab308"; ctx.shadowBlur = 10; ctx.strokeStyle = "#eab308"; ctx.lineWidth = 2; for (let i = 0; i < 2; i++) { const droneAngle = this.droneAngle + (i * Math.PI); const dx = Math.cos(droneAngle) * 30; const dy = Math.sin(droneAngle) * 30; ctx.beginPath(); ctx.arc(dx, dy, 4, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = "#eab308"; ctx.fill(); } }
    ctx.restore();
  }
  drawHealthBar(ctx: CanvasRenderingContext2D) {
    const w = 120; const h = 8; const x = CANVAS_W / 2 - w / 2; const y = CANVAS_H - 26;
    ctx.fillStyle = "#12121a"; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = "#ef4444"; ctx.fillRect(x, y, w, h);
    const pct = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = "#22d3ee"; ctx.fillRect(x, y, w * pct, h);
    if (this.shield > 0) { ctx.fillStyle = "#60a5fa"; ctx.fillRect(x, y, w * Math.min(1, this.shield / 60), h); }
  }
}

// ---------------------------------------------------------------------------
// Power-up system
// ---------------------------------------------------------------------------
type PowerUpType = "triple_shot" | "pentashot" | "decashot" | "laser" | "big_bullet" | "shield" | "heal" | "speed_fire" | "rapid_fire" | "fire_ball" | "homing_missile" | "plasma_cutter" | "nova_burst" | "shield_overcharge" | "drone_wing" | "time_dilation" | "vampiric_rounds" | "score_multiplier" | "overload";

const POWER_UP_LIST: PowerUpType[] = [
  "triple_shot", "pentashot", "decashot", "laser", "big_bullet", "shield", "heal", "speed_fire", "rapid_fire",
  "fire_ball", "homing_missile", "plasma_cutter", "nova_burst", "shield_overcharge", "drone_wing", "time_dilation", "vampiric_rounds", "score_multiplier", "overload",
];

const POWER_UP_COLORS: Record<PowerUpType, string> = {
  triple_shot: "#22d3ee", pentashot: "#34d399", decashot: "#a78bfa", laser: "#f472b6", big_bullet: "#fbbf24",
  shield: "#60a5fa", heal: "#f87171", speed_fire: "#22c55e", rapid_fire: "#ef4444", fire_ball: "#fb923c",
  homing_missile: "#8b5cf6", plasma_cutter: "#06b6d4", nova_burst: "#f43f5e", shield_overcharge: "#a3e635",
  drone_wing: "#eab308", time_dilation: "#6366f1", vampiric_rounds: "#ec4899", score_multiplier: "#f59e0b", overload: "#dc2626",
};

class PowerUp {
  x: number; y: number; type: PowerUpType; vy = 1.5; radius = 8; life = 600; angle = 0;
  constructor(x: number, y: number, type: PowerUpType) { this.x = x; this.y = y; this.type = type; }
  update() { this.y += this.vy; this.life--; this.angle += 0.1; }
  draw(ctx: CanvasRenderingContext2D) {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.angle);
    ctx.fillStyle = POWER_UP_COLORS[this.type]; ctx.shadowColor = POWER_UP_COLORS[this.type]; ctx.shadowBlur = 12;
    ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff";
    ctx.beginPath(); ctx.moveTo(0, -this.radius); ctx.lineTo(this.radius, 0); ctx.lineTo(0, this.radius); ctx.lineTo(-this.radius, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#000000"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(this.getSymbol(), 0, 1); ctx.restore();
  }
  getSymbol() {
    const map: Record<PowerUpType, string> = {
      triple_shot: "3×", pentashot: "5×", decashot: "10×", laser: "L", big_bullet: "●", shield: "S", heal: "♥",
      speed_fire: "⚡", rapid_fire: "🔥", fire_ball: "🔥", homing_missile: "🎯", plasma_cutter: "⚡", nova_burst: "💥",
      shield_overcharge: "🛡️", drone_wing: "🤖", time_dilation: "⏱️", vampiric_rounds: "🩸", score_multiplier: "💰", overload: "💣",
    };
    return map[this.type];
  }
  dead() { return this.life <= 0 || this.y > CANVAS_H + this.radius; }
}

// ---------------------------------------------------------------------------
// EXP Gem (drops from enemies, floats to player)
// ---------------------------------------------------------------------------
class Gem {
  x: number; y: number; vx = 0; vy = 0; radius = 6; life = 900; value = 1; targetX = 0; targetY = 0; homing = false;
  constructor(x: number, y: number, value: number = 1) { this.x = x; this.y = y; this.value = value; }
  update(playerX: number, playerY: number) {
    this.life--;
    if (this.life < 850) { this.homing = true; this.targetX = playerX; this.targetY = playerY; }
    if (this.homing) {
      const dx = this.targetX - this.x; const dy = this.targetY - this.y; const dist = Math.hypot(dx, dy) || 1;
      const speed = Math.min(dist * 0.15, 8); this.vx = (dx / dist) * speed; this.vy = (dy / dist) * speed;
    } else {
      this.vx *= 0.95; this.vy *= 0.95;
      if (Math.random() < 0.05) { this.vx += (Math.random() - 0.5) * 2; this.vy += (Math.random() - 0.5) * 2; }
    }
    this.x += this.vx; this.y += this.vy;
  }
  draw(ctx: CanvasRenderingContext2D) {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(Date.now() / 100);
    ctx.fillStyle = "#fbbf24"; ctx.shadowColor = "#fbbf24"; ctx.shadowBlur = 12; ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff";
    ctx.beginPath(); ctx.moveTo(0, -this.radius); ctx.lineTo(this.radius, 0); ctx.lineTo(0, this.radius); ctx.lineTo(-this.radius, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  dead() { return this.life <= 0; }
}

// ---------------------------------------------------------------------------
// Drop Item (Heal, Magnet, Shield, Coins, Nuke)
// ---------------------------------------------------------------------------
class DropItem {
  x: number; y: number; vx = 0; vy = 0; radius = 7; life = 600; type: 'heal' | 'magnet' | 'shield' | 'coins' | 'nuke'; value = 1;
  constructor(x: number, y: number, type: 'heal' | 'magnet' | 'shield' | 'coins' | 'nuke', value: number = 1) { this.x = x; this.y = y; this.type = type; this.value = value; }
  update(playerX: number, playerY: number) {
    this.life--;
    if (this.life < 850) { const dx = playerX - this.x; const dy = playerY - this.y; const dist = Math.hypot(dx, dy) || 1; const speed = Math.min(dist * 0.12, 6); this.vx = (dx / dist) * speed; this.vy = (dy / dist) * speed; }
    else { this.vx *= 0.95; this.vy *= 0.95; if (Math.random() < 0.05) { this.vx += (Math.random() - 0.5) * 2; this.vy += (Math.random() - 0.5) * 2; } }
    this.x += this.vx; this.y += this.vy;
  }
  draw(ctx: CanvasRenderingContext2D) {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(Date.now() / 80);
    const colors: Record<'heal' | 'magnet' | 'shield' | 'coins' | 'nuke', string> = { heal: "#f472b6", magnet: "#8b5cf6", shield: "#60a5fa", coins: "#f59e0b", nuke: "#dc2626" };
    const symbols: Record<'heal' | 'magnet' | 'shield' | 'coins' | 'nuke', string> = { heal: "❤️", magnet: "🧲", shield: "🛡️", coins: "💰", nuke: "☢️" };
    ctx.fillStyle = colors[this.type]; ctx.shadowColor = colors[this.type]; ctx.shadowBlur = 12; ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, 0, this.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#000000"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(symbols[this.type], 0, 1); ctx.restore();
  }
  dead() { return this.life <= 0 || this.y > CANVAS_H + this.radius; }
}

// ---------------------------------------------------------------------------
// Skill system
// ---------------------------------------------------------------------------
type SkillOption = { id: string; name: string; desc: string; color: string; icon: string; rarity: "common" | "rare" | "epic"; };

const SKILL_POOL: SkillOption[] = [
  { id: "dmg_up", name: "Damage Up", desc: "+25% bullet damage", color: "#f87171", icon: "💥", rarity: "common" },
  { id: "fire_rate_up", name: "Rapid Fire", desc: "-20% shoot cooldown", color: "#fbbf24", icon: "🔥", rarity: "common" },
  { id: "bullet_speed_up", name: "Bullet Speed", desc: "+30% projectile speed", color: "#22d3ee", icon: "⚡", rarity: "common" },
  { id: "rapid_reload", name: "Rapid Reload", desc: "-15% fire cooldown", color: "#ef4444", icon: "🔫", rarity: "common" },
  { id: "double_barrel", name: "Double Barrel", desc: "2 extra side bullets", color: "#f43f5e", icon: "🔫", rarity: "common" },
  { id: "hp_up", name: "Max HP", desc: "+50 maximum health", color: "#34d399", icon: "❤️", rarity: "common" },
  { id: "move_speed_up", name: "Agility", desc: "+30% movement speed", color: "#a78bfa", icon: "👟", rarity: "common" },
  { id: "crit_chance", name: "Critical Hit", desc: "15% chance for 2× damage", color: "#f43f5e", icon: "🎯", rarity: "rare" },
  { id: "life_steal", name: "Life Steal", desc: "Heal 1 HP per hit", color: "#ec4899", icon: "🩸", rarity: "rare" },
  { id: "exp_gain", name: "Quick Learner", desc: "+50% EXP from mobs", color: "#f59e0b", icon: "💰", rarity: "rare" },
  { id: "magnet", name: "Magnet", desc: "Collect drops from afar", color: "#8b5cf6", icon: "🧲", rarity: "rare" },
  { id: "shield_regen", name: "Shield Regen", desc: "Shield regenerates over time", color: "#a3e635", icon: "🔄", rarity: "rare" },
  { id: "incendiary_rounds", name: "Incendiary Rounds", desc: "Bullets burn enemies", color: "#fb923c", icon: "🔥", rarity: "rare" },
  { id: "shotgun_blast", name: "Shotgun Blast", desc: "Wide 5-way spread", color: "#fbbf24", icon: "🔫", rarity: "rare" },
  { id: "multi_shot", name: "Multi-Shot", desc: "Fire 4 extra side bullets", color: "#dc2626", icon: "🔫", rarity: "epic" },
  { id: "explosive_rounds", name: "Explosive Rounds", desc: "Bullets explode on hit", color: "#fb923c", icon: "💣", rarity: "epic" },
  { id: "max_hp_boost", name: "Vitality", desc: "+100 maximum health", color: "#10b981", icon: "🏥", rarity: "epic" },
  { id: "orbital_satellite", name: "Orbital", desc: "Satellite shoots for you", color: "#eab308", icon: "🛰️", rarity: "epic" },
  { id: "time_warp", name: "Time Warp", desc: "All enemies move 40% slower", color: "#6366f1", icon: "⏳", rarity: "epic" },
  { id: "boss_slayer", name: "Boss Slayer", desc: "+100% damage to bosses", color: "#7c3aed", icon: "👑", rarity: "epic" },
  { id: "railgun", name: "Railgun", desc: "Bullets pierce all enemies", color: "#6366f1", icon: "⚡", rarity: "epic" },
  { id: "napalm_strike", name: "Napalm Strike", desc: "Explosions leave fire trail", color: "#f97316", icon: "🌋", rarity: "epic" },
  { id: "cluster_bombs", name: "Cluster Bombs", desc: "Explosions split into mini-bombs", color: "#84cc16", icon: "💣", rarity: "epic" },
];

// Weapon/Attack skills (left side)
const WEAPON_SKILLS: SkillOption[] = SKILL_POOL.filter(s => 
  ["triple_shot","pentashot","decashot","laser","big_bullet","rapid_fire","double_barrel","explosive_rounds","orbital_satellite","multi_shot","shotgun_blast","railgun","napalm_strike","cluster_bombs","incendiary_rounds","fire_rate_up","bullet_speed_up"].includes(s.id)
);

// Body/Upgrade skills (right side)
const BODY_SKILLS: SkillOption[] = SKILL_POOL.filter(s => 
  ["hp_up","move_speed_up","crit_chance","life_steal","exp_gain","shield_regen","shield_up","max_hp_boost","shield_overcharge","time_warp","boss_slayer","magnet","speed_fire"].includes(s.id)
);

// ---------------------------------------------------------------------------
// Main Game Component
// ---------------------------------------------------------------------------
export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const keysRef = useRef<Set<string>>(new Set());
  const mouseRef = useRef({ x: CANVAS_W / 2, y: CANVAS_H / 2 });
  const mouseDownRef = useRef(false);

  const [state, setState] = useState<"menu" | "playing" | "gameover">("menu");
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [highScore, setHighScore] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [level, setLevel] = useState(1);
  const [exp, setExp] = useState(0);
  const [expToNext, setExpToNext] = useState(EXP_PER_LEVEL[1]);
  const [skillSelection, setSkillSelection] = useState(false);
  const skillSelectionRef = useRef(false);
  const [skillOptions, setSkillOptions] = useState<SkillOption[]>([]);
  const [evoNotification, setEvoNotification] = useState<{ name: string; timer: number } | null>(null);

  const scoreRef = useRef(0); const waveRef = useRef(1); const highScoreRef = useRef(0);
  const difficultyRef = useRef<Difficulty>("medium"); const levelRef = useRef(1); const expRef = useRef(0); const expToNextRef = useRef(100);
  const [theme, setTheme] = useState<CelestialBody | null>(null);
  const [waveArchetypes, setWaveArchetypes] = useState<NpcArchetype[]>([]);

  const themeRef = useRef<CelestialBody | null>(null); const archetypesRef = useRef<NpcArchetype[]>([]);
  const bossRef = useRef<Boss | null>(null); const bossSpawnedThisWaveRef = useRef(false); const mobsHaveSpawnedThisWaveRef = useRef(false);
  const bossDelayTimerRef = useRef(0); const bossBigBulletTimerRef = useRef(0); const playerRef = useRef<Player | null>(null);

  themeRef.current = theme; archetypesRef.current = waveArchetypes;
  scoreRef.current = score; waveRef.current = wave; highScoreRef.current = highScore;
  difficultyRef.current = difficulty; levelRef.current = level; expRef.current = exp; expToNextRef.current = expToNext;
  skillSelectionRef.current = skillSelection;

  useEffect(() => {
    const stored = localStorage.getItem("spaceShooterHighScore");
    if (stored) setHighScore(parseInt(stored, 10) || 0);
  }, []);

  const startGame = useCallback(() => {
    setScore(0); setWave(1); scoreRef.current = 0; waveRef.current = 1;
    difficultyRef.current = difficulty; bossSpawnedThisWaveRef.current = false; mobsHaveSpawnedThisWaveRef.current = false;
    bossDelayTimerRef.current = 0; bossBigBulletTimerRef.current = 0;
    setState("playing");
  }, []);

  const restart = useCallback(() => { startGame(); }, [startGame]);

  useEffect(() => {
    const themeDef = WAVE_THEMES.find((t) => t.wave === wave) || WAVE_THEMES[WAVE_THEMES.length - 1];
    const body = CELESTIAL_BODIES.find((b) => b.id === themeDef.basedOn) || null;
    setTheme(body);
    const archs = themeDef.enemyIds.map((id) => NPC_ARCHETYPES.find((n) => n.id === id)).filter(Boolean) as NpcArchetype[];
    setWaveArchetypes(archs);
  }, [wave]);

  useEffect(() => {
    if (!skillSelection) return;
    const owned = playerRef.current?.skills || new Set<string>();
    const available = SKILL_POOL.filter((s) => !owned.has(s.id));
    if (available.length === 0) { setSkillSelection(false); setSkillOptions([]); return; }
    const weighted = available.flatMap((s) => Array(s.rarity === "common" ? 4 : s.rarity === "rare" ? 2 : 1).fill(s));
    const shuffled = weighted.sort(() => 0.5 - Math.random());
    const unique = shuffled.filter((s, index, self) => index === self.findIndex((t) => t.id === s.id));
    setSkillOptions(unique.slice(0, 3));
  }, [skillSelection]);

  const startLoop = useCallback(() => {
    if (state !== "playing") return;
    const canvas = canvasRef.current; if (!canvas) return; const ctx = canvas.getContext("2d")!;
    const player = new Player(); playerRef.current = player;
    player.hp = DIFFICULTY[difficultyRef.current].playerHp + player.maxHpBonus;
    player.maxHp = player.hp;
    player.speed = DIFFICULTY[difficultyRef.current].playerSpeed * player.moveSpeedMult;
    player.damageMult = 1;
    for (const sid of player.skills) { if (sid === "dmg_up") player.damageMult += 0.25; if (sid === "crit_chance") player.critChance += 0.15; }

    const bullets: Bullet[] = []; const enemies: Enemy[] = []; const particles: Particle[] = [];
    const powerUps: PowerUp[] = []; const gems: Gem[] = []; const drops: DropItem[] = [];
    let enemySpawnTimer = 0; let frame = 0; let gameOver = false;
    let lastTime = performance.now(); const targetFps = 60; const msPerFrame = 1000 / targetFps; let accumulator = 0;

    function spawnEnemy() {
      const archs = archetypesRef.current; if (archs.length === 0) return;
      const base = archs[Math.floor(Math.random() * archs.length)];
      const diff = DIFFICULTY[difficultyRef.current];
      const arch: NpcArchetype = { ...base, speed: base.speed * diff.speedMult, hull: Math.max(1, Math.round(base.hull * diff.hpMult)), shield: Math.round(base.shield * diff.hpMult), fireRate: Math.max(10, Math.round(base.fireRate * diff.fireRateMult)) };
      let slowMult = 1;
      if (playerRef.current?.skills.has("enemy_slow")) slowMult *= 0.7;
      if (playerRef.current?.skills.has("time_warp")) slowMult *= 0.6;
      arch.speed *= slowMult;
      const side = Math.floor(Math.random() * 4);
      let x: number, y: number;
      if (side === 0) { x = Math.random() * CANVAS_W; y = -arch.size - 10; }
      else if (side === 1) { x = CANVAS_W + arch.size + 10; y = Math.random() * CANVAS_H; }
      else if (side === 2) { x = Math.random() * CANVAS_W; y = CANVAS_H + arch.size + 10; }
      else { x = -arch.size - 10; y = Math.random() * CANVAS_H; }
      enemies.push(new Enemy(x, y, arch, { x: player.x, y: player.y }));
    }

    function explode(x: number, y: number, color: string, count = 12, speed = 4) {
      for (let i = 0; i < count; i++) particles.push(new Particle(x, y, color, speed));
      sfxExplode();
    }

    function finishGame() {
      gameOver = true; setState("gameover");
      const final = scoreRef.current;
      if (final > highScoreRef.current) { localStorage.setItem("spaceShooterHighScore", String(final)); setHighScore(final); highScoreRef.current = final; }
    }

    function step() {
      if (gameOver) { sfxExplode(); finishGame(); return; }
      if (skillSelectionRef.current) return;

      frame++;
      if (evoNotification && evoNotification.timer > 0) { evoNotification.timer--; if (evoNotification.timer <= 0) setEvoNotification(null); }

      const w = waveRef.current; const diff = DIFFICULTY[difficultyRef.current];
      const baseSpawn = Math.max(15, Math.round((120 - w * 10) * diff.spawnDivisor));
      enemySpawnTimer++;
      const MAX_ENEMIES = 80;

      if (mobsHaveSpawnedThisWaveRef.current && !bossRef.current && !bossSpawnedThisWaveRef.current) { bossDelayTimerRef.current++; } else { bossDelayTimerRef.current = 0; }

      if (enemySpawnTimer > baseSpawn && enemies.length < MAX_ENEMIES) {
        const count = 1 + Math.floor(w / 3);
        for (let i = 0; i < count; i++) spawnEnemy();
        mobsHaveSpawnedThisWaveRef.current = true; enemySpawnTimer = 0;
      }

      if (!bossRef.current && !bossSpawnedThisWaveRef.current && mobsHaveSpawnedThisWaveRef.current && bossDelayTimerRef.current > 120 && w >= 3 && enemies.length < MAX_ENEMIES) {
        const base = NPC_ARCHETYPES[Math.floor(Math.random() * NPC_ARCHETYPES.length)];
        const arch: NpcArchetype = { ...base, speed: base.speed * diff.speedMult * 0.45, hull: Math.max(1, Math.round(base.hull * diff.hpMult * 10)), shield: Math.round(base.shield * diff.hpMult * 6), fireRate: Math.max(12, Math.round(base.fireRate * diff.fireRateMult * 1.4)) };
        let bossSlowMult = 1;
        if (playerRef.current?.skills.has("enemy_slow")) bossSlowMult *= 0.7;
        if (playerRef.current?.skills.has("time_warp")) bossSlowMult *= 0.6;
        arch.speed *= bossSlowMult;
        const b = new Boss(CANVAS_W / 2, -arch.size * 3, arch, { x: player.x, y: player.y }, w, difficultyRef.current);
        bossRef.current = b; enemies.push(b); bossSpawnedThisWaveRef.current = true; sfxWave();
      }

      const isLaser = player.hasPowerUp("laser");
      const overloadMult = player.hasPowerUp("overload") ? 3 : 1;
      const overloadDelay = player.hasPowerUp("overload") ? 2 : 1;
      const baseShootTimer = player.hasPowerUp("rapid_fire") ? 4 : player.hasPowerUp("speed_fire") ? 7 : 14 - Math.min(w, 6);
      const effectiveShootTimer = Math.ceil(baseShootTimer * overloadDelay * player.fireRateMult);

      if (player.shootTimer <= 0) {
        player.shootTimer = effectiveShootTimer;
        const baseSpeed = isLaser ? 14 : 9;
        const baseDamage = Math.round((isLaser ? 6 : 12) * player.damageMult * overloadMult);
        const angle = player.angle;

        const applyBulletMods = (b: Bullet, dmg: number) => {
          if (player.hasPowerUp("fire_ball") || player.skills.has("explosive_rounds")) b.explosive = true;
          if (player.hasPowerUp("homing_missile")) b.homing = true;
          if (player.hasPowerUp("plasma_cutter")) b.pierceCount = 5;
          b.damage = Math.round(dmg * player.damageMult);
          if (Math.random() < player.critChance) { b.damage = Math.round(b.damage * 2); b.damage = Math.max(b.damage, 1); }
          return b;
        };

        const centerBullet = applyBulletMods(new Bullet(player.x, player.y, Math.cos(angle) * baseSpeed, Math.sin(angle) * baseSpeed, baseDamage, "player"), baseDamage);
        bullets.push(centerBullet);

        if (player.skills.has("multi_shot")) {
          for (let i = 1; i <= 2; i++) {
            const a = angle + i * 0.3;
            bullets.push(applyBulletMods(new Bullet(player.x, player.y, Math.cos(a) * baseSpeed, Math.sin(a) * baseSpeed, baseDamage, "player"), baseDamage));
            bullets.push(applyBulletMods(new Bullet(player.x, player.y, Math.cos(angle - i * 0.3) * baseSpeed, Math.sin(angle - i * 0.3) * baseSpeed, baseDamage, "player"), baseDamage));
          }
        }
        if (player.hasPowerUp("decashot")) {
          for (let i = 1; i <= 4; i++) {
            const a = angle + i * 0.12;
            bullets.push(applyBulletMods(new Bullet(player.x, player.y, Math.cos(a) * baseSpeed, Math.sin(a) * baseSpeed, baseDamage, "player"), baseDamage));
            bullets.push(applyBulletMods(new Bullet(player.x, player.y, Math.cos(angle - i * 0.12) * baseSpeed, Math.sin(angle - i * 0.12) * baseSpeed, baseDamage, "player"), baseDamage));
          }
        }
        if (player.hasPowerUp("pentashot")) {
          for (let i = 1; i <= 2; i++) {
            const a = angle + i * 0.2;
            bullets.push(applyBulletMods(new Bullet(player.x, player.y, Math.cos(a) * baseSpeed, Math.sin(a) * baseSpeed, baseDamage, "player"), baseDamage));
            bullets.push(applyBulletMods(new Bullet(player.x, player.y, Math.cos(angle - i * 0.2) * baseSpeed, Math.sin(angle - i * 0.2) * baseSpeed, baseDamage, "player"), baseDamage));
          }
        }
        if (player.hasPowerUp("triple_shot")) {
          const a = angle + 0.25;
          bullets.push(applyBulletMods(new Bullet(player.x, player.y, Math.cos(a) * baseSpeed, Math.sin(a) * baseSpeed, baseDamage, "player"), baseDamage));
          bullets.push(applyBulletMods(new Bullet(player.x, player.y, Math.cos(angle - 0.25) * baseSpeed, Math.sin(angle - 0.25) * baseSpeed, baseDamage, "player"), baseDamage));
        }
        if (player.hasPowerUp("big_bullet")) {
          const bb = new Bullet(player.x, player.y, Math.cos(angle) * 6, Math.sin(angle) * 6, 45 * overloadMult * player.damageMult, "player");
          bb.radius = 7; bullets.push(bb);
        }
        if (player.hasPowerUp("nova_burst")) {
          player.novaCount++;
          if (player.novaCount >= 10) { player.novaCount = 0; explode(player.x, player.y, "#f43f5e", 20, 6); }
        }
        if (player.activePowerUps.has("drone_wing")) {
          for (let i = 0; i < 2; i++) {
            const droneAngle = player.droneAngle + (i * Math.PI); const dx = Math.cos(droneAngle) * 30; const dy = Math.sin(droneAngle) * 30;
            bullets.push(new Bullet(player.x + dx, player.y + dy, Math.cos(angle) * baseSpeed, Math.sin(angle) * baseSpeed, Math.round(baseDamage * 0.7 * overloadMult * player.damageMult), "player"));
          }
        }
        if (player.skills.has("orbital_satellite")) {
          const satAngle = (frame * 0.05) % (Math.PI * 2);
          const satX = player.x + Math.cos(satAngle) * 45; const satY = player.y + Math.sin(satAngle) * 45;
          bullets.push(applyBulletMods(new Bullet(satX, satY, Math.cos(angle) * baseSpeed * 0.7, Math.sin(angle) * baseSpeed * 0.7, baseDamage * 0.8, "player"), baseDamage * 0.8));
        }
        sfxShoot();
      }

      if (isLaser && player.shootTimer <= 0) {
        const beamLength = 900; const beamX = player.x + Math.cos(player.angle) * beamLength; const beamY = player.y + Math.sin(player.angle) * beamLength;
        const beamDamage = Math.round(3 * player.damageMult * overloadMult);
        for (const e of enemies) {
          const distToLine = Math.abs((beamY - player.y) * e.x - (beamX - player.x) * e.y + beamX * player.y - beamY * player.x) / Math.hypot(beamX - player.x, beamY - player.y);
          if (distToLine < e.radius + 12) { e.hp -= beamDamage; particles.push(new Particle(e.x, e.y, "#f472b6", 2)); }
        }
      }

      player.update(keysRef.current, mouseRef.current);
      for (const b of bullets) b.update(enemies);
      for (const e of enemies) {
        e.update({ x: player.x, y: player.y });
        if (e.shootTimer <= 0) {
          if (e instanceof Boss) {
            const dirCount = 8; const bSpeed = e.archetype.bulletSpeed * 1.1;
            for (let i = 0; i < dirCount; i++) {
              const a = (i * 2 * Math.PI) / dirCount;
              bullets.push(new Bullet(e.x, e.y, Math.cos(a) * bSpeed, Math.sin(a) * bSpeed, Math.round(e.archetype.bulletDamage * diff.dmgMult * 1.1), "enemy"));
            }
            bossBigBulletTimerRef.current++;
            if (bossBigBulletTimerRef.current > 300) {
              bossBigBulletTimerRef.current = 0;
              const dx = player.x - e.x; const dy = player.y - e.y; const dist = Math.hypot(dx, dy) || 1;
              const bb = new Bullet(e.x, e.y, (dx / dist) * 5, (dy / dist) * 5, Math.round(e.archetype.bulletDamage * diff.dmgMult * 2), "enemy");
              bb.radius = 9; bullets.push(bb);
            }
            e.shootTimer = e.archetype.fireRate;
          } else {
            e.shootTimer = e.archetype.fireRate - Math.min(w * 2, 20);
            const dx = player.x - e.x; const dy = player.y - e.y; const dist = Math.hypot(dx, dy) || 1;
            const tdMult = player.hasPowerUp("time_dilation") ? 0.5 : 1;
            bullets.push(new Bullet(e.x, e.y, (dx / dist) * e.archetype.bulletSpeed * tdMult, (dy / dist) * e.archetype.bulletSpeed * tdMult, Math.round(e.archetype.bulletDamage * diff.dmgMult), "enemy"));
          }
        }
      }

      for (let b = bullets.length - 1; b >= 0; b--) {
        const bullet = bullets[b]; if (bullet.owner !== "player") continue;
        for (let e = enemies.length - 1; e >= 0; e--) {
          const enemy = enemies[e]; const d = Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y);
          if (d < bullet.radius + enemy.radius) {
            sfxHit();
            if (enemy.shield > 0) { let dmg = bullet.damage; if (enemy instanceof Boss && player.skills.has("boss_slayer")) dmg *= 2; enemy.shield -= dmg; }
            else { let dmg = bullet.damage; if (enemy instanceof Boss && player.skills.has("boss_slayer")) dmg *= 2; enemy.hp -= dmg; }
            if (player.hasPowerUp("vampiric_rounds")) { player.hp = Math.min(player.maxHp, player.hp + 2); }
            if (bullet.explosive) { explode(bullet.x, bullet.y, "#fb923c", 8, 3); }
            if (bullet.pierceCount > 0) { bullet.pierceCount--; if (bullet.pierceCount <= 0) bullets.splice(b, 1); }
            else bullets.splice(b, 1);
            if (enemy.dead()) {
              const scoreMult = player.hasPowerUp("score_multiplier") ? 2 : 1;
              scoreRef.current += Math.round(enemy.archetype.scoreValue * diff.scoreMult * scoreMult);
              setScore(scoreRef.current);
              const gemValue = Math.max(1, Math.round(enemy.archetype.scoreValue * 0.1));
              gems.push(new Gem(enemy.x, enemy.y, gemValue));
              const dropTypes: ('heal' | 'magnet' | 'shield' | 'coins' | 'nuke')[] = ['heal', 'heal', 'shield', 'coins', 'coins', 'magnet', 'nuke'];
              const dropType = dropTypes[Math.floor(Math.random() * dropTypes.length)];
              drops.push(new DropItem(enemy.x, enemy.y, dropType, gemValue));
              explode(enemy.x, enemy.y, enemy.archetype.color, 14, 5);
              enemies.splice(e, 1);
              if (enemy instanceof Boss) {
                scoreRef.current += 1000 * diff.scoreMult * scoreMult; setScore(scoreRef.current);
                bossRef.current = null; bossBigBulletTimerRef.current = 0;
                setWave((wv) => wv + 1); bossSpawnedThisWaveRef.current = false; mobsHaveSpawnedThisWaveRef.current = false;
                bossDelayTimerRef.current = 0; enemySpawnTimer = 0; sfxWave();
              }
            }
            break;
          }
        }
      }

      for (let b = bullets.length - 1; b >= 0; b--) {
        const bullet = bullets[b]; if (bullet.owner !== "enemy") continue;
        const d = Math.hypot(bullet.x - player.x, bullet.y - player.y);
        if (d < bullet.radius + player.radius) {
          bullets.splice(b, 1);
          if (player.invuln > 0) continue;
          if (player.shield > 0) player.shield -= bullet.damage; else player.hp -= bullet.damage;
          player.invuln = 40; sfxHit();
          if (player.hp <= 0) gameOver = true;
        }
      }

      for (const e of enemies) {
        const d = Math.hypot(e.x - player.x, e.y - player.y);
        if (d < e.radius + player.radius && player.invuln <= 0) {
          if (player.shield > 0) player.shield -= 10; else player.hp -= 10;
          player.invuln = 60; sfxHit(); explode(player.x, player.y, "#ef4444", 6, 3);
          if (player.hp <= 0) gameOver = true;
        }
      }

      for (let i = powerUps.length - 1; i >= 0; i--) {
        const p = powerUps[i]; p.update();
        const d = Math.hypot(p.x - player.x, p.y - player.y);
        if (d < p.radius + player.radius) { player.addPowerUp(p.type); sfxPowerup(); powerUps.splice(i, 1); }
        else if (p.dead()) powerUps.splice(i, 1);
      }

      for (let i = gems.length - 1; i >= 0; i--) {
        const g = gems[i]; g.update(player.x, player.y);
        const d = Math.hypot(g.x - player.x, g.y - player.y);
        if (d < g.radius + player.radius) {
          const expGain = Math.round(g.value * player.expGainMult);
          setExp((prev) => {
            const newExp = prev + expGain;
            const currentLevel = level;
            const expNeeded = EXP_PER_LEVEL[currentLevel] ?? Math.floor(expToNext * 1.5);
            if (newExp >= expNeeded) {
              const nextLevel = currentLevel + 1;
              setLevel(nextLevel);
              setExpToNext(EXP_PER_LEVEL[nextLevel] ?? Math.floor(expNeeded * 1.5));
              setSkillSelection(true);
              return newExp - expNeeded;
            }
            return newExp;
          });
          gems.splice(i, 1);
        } else if (g.dead()) gems.splice(i, 1);
      }

      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]; d.update(player.x, player.y);
        const dist = Math.hypot(d.x - player.x, d.y - player.y);
        if (dist < d.radius + player.radius) {
          if (d.type === 'heal') { player.hp = Math.min(player.maxHp, player.hp + 30); sfxPowerup(); }
          else if (d.type === 'magnet') { player.hp = Math.min(player.maxHp, player.hp + 10); sfxPowerup(); }
          else if (d.type === 'shield') { player.shield = Math.min(player.maxHp, player.shield + 60); sfxPowerup(); }
          else if (d.type === 'coins') { scoreRef.current += d.value * 5; setScore(scoreRef.current); sfxPowerup(); }
          else if (d.type === 'nuke') {
            for (let ei = enemies.length - 1; ei >= 0; ei--) { const enemy = enemies[ei]; enemies.splice(ei, 1); explode(enemy.x, enemy.y, enemy.archetype.color, 8, 4); scoreRef.current += Math.round(enemy.archetype.scoreValue * diff.scoreMult * 0.5); }
            setScore(scoreRef.current); sfxExplode();
          }
          drops.splice(i, 1);
        } else if (d.dead()) drops.splice(i, 1);
      }

      for (let i = particles.length - 1; i >= 0; i--) { particles[i].update(); if (particles[i].dead()) particles.splice(i, 1); }
      for (let i = bullets.length - 1; i >= 0; i--) {
        if (bullets[i].dead()) { if (bullets[i].explosive) explode(bullets[i].x, bullets[i].y, "#fb923c", 10, 4); bullets.splice(i, 1); }
      }

      if (enemies.length === 0 && enemySpawnTimer > baseSpawn + 30 && !gameOver) {
        setWave((wv) => wv + 1); enemySpawnTimer = 0;
        bossSpawnedThisWaveRef.current = false; mobsHaveSpawnedThisWaveRef.current = false;
        bossDelayTimerRef.current = 0; bossBigBulletTimerRef.current = 0; sfxWave();
      }
    }

    function drawStarfield() {
      ctx.fillStyle = "#050508"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      const tint = themeRef.current?.themeColor || "#6366f1";
      ctx.fillStyle = tint; ctx.globalAlpha = 0.12; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.globalAlpha = 1;
      const seed = frame * 0.01; ctx.fillStyle = "#e7e7ef";
      for (let i = 0; i < 120; i++) {
        const r = Math.abs((Math.sin(i * 123.45 + seed) * 10000) % 1); const g = Math.abs((Math.cos(i * 97.13 + seed) * 10000) % 1);
        const x = ((i * 137.5 + frame * 0.15) % CANVAS_W) * (0.7 + r * 0.6);
        const y = ((i * 73.3 + frame * 0.08) % CANVAS_H) * (0.7 + g * 0.6);
        const alpha = Math.max(0, Math.min(1, 0.4 + r * 0.6));
        ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, 1 + g * 1.2), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (themeRef.current) {
        const grad = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 100, CANVAS_W / 2, CANVAS_H / 2, 420);
        grad.addColorStop(0, tint + "1a"); grad.addColorStop(1, "transparent"); ctx.fillStyle = grad; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
    }

    function draw() {
      drawStarfield();
      ctx.fillStyle = "#e7e7ef"; ctx.font = "16px 'Geist Mono', monospace"; ctx.textAlign = "left";
      ctx.fillText(`WAVE ${waveRef.current}`, 20, 30);
      ctx.fillText(`SCORE ${scoreRef.current}`, 20, 52);
      ctx.fillText(`LVL ${levelRef.current}`, 20, 74);
      const expPct = Math.min(1, expRef.current / expToNextRef.current);
      const barX = 20, barY = 120, barW = 8, barH = 200;
      ctx.fillStyle = "#12121a"; ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
      ctx.fillStyle = "#22d3ee"; ctx.fillRect(barX, barY + barH - barH * expPct, barW, barH * expPct);
      ctx.strokeStyle = "#e7e7ef"; ctx.lineWidth = 1; ctx.strokeRect(barX, barY, barW, barH);
      const diff = DIFFICULTY[difficultyRef.current];
      ctx.fillStyle = "#e7e7ef"; ctx.font = "10px 'Geist Mono', monospace"; ctx.textAlign = "center";
      ctx.fillText(`${expRef.current}/${expToNextRef.current}`, barX + barW / 2, barY + barH + 14);
      ctx.fillText(`LVL ${levelRef.current}`, barX + barW / 2, barY - 8);
      ctx.fillStyle = diff.color; ctx.font = "bold 13px sans-serif"; ctx.fillText(`MODE: ${diff.label}`, CANVAS_W - 150, 30);
      const boss = bossRef.current;
      if (boss) {
        const proximity = Math.min(1, boss.y / CANVAS_H); const barW2 = 420; const barX2 = CANVAS_W / 2 - barW2 / 2; const barY = 44; const barH = 16;
        const danger = proximity > 0.6 ? "#f87171" : proximity > 0.3 ? "#fbbf24" : "#34d399";
        ctx.fillStyle = "#12121a"; ctx.globalAlpha = 0.9; ctx.fillRect(barX2 - 8, barY - 26, barW2 + 16, 60); ctx.globalAlpha = 1;
        ctx.fillStyle = danger; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center"; ctx.fillText("⚠ BOSS DETECTED ⚠", CANVAS_W / 2, barY - 12);
        ctx.fillStyle = "#12121a"; ctx.globalAlpha = 0.8; ctx.fillRect(barX2 - 4, barY - 4, barW2 + 8, barH + 8); ctx.globalAlpha = 1;
        ctx.fillStyle = danger; ctx.fillRect(barX2, barY, barW2 * proximity, barH);
        ctx.strokeStyle = "#e7e7ef"; ctx.lineWidth = 2; ctx.strokeRect(barX2, barY, barW2, barH);
        ctx.fillStyle = "#e7e7ef"; ctx.font = "bold 13px sans-serif"; ctx.fillText(`BOSS APPROACHING — ${Math.round(proximity * 100)}% CLOSE`, CANVAS_W / 2, barY + barH + 14);
        ctx.textAlign = "left";
        const hpPct = Math.max(0, boss.hp / boss.maxHp);
        ctx.fillStyle = "#12121a"; ctx.globalAlpha = 0.85; ctx.fillRect(barX2 - 4, barY + 28, barW2 + 8, barH + 6); ctx.globalAlpha = 1;
        ctx.fillStyle = "#f87171"; ctx.fillRect(barX2, barY + 28, barW2 * hpPct, barH);
        ctx.fillStyle = "#60a5fa"; if (boss.shield > 0) ctx.fillRect(barX2, barY + 28, barW2 * Math.min(1, boss.shield / 200), barH);
        ctx.strokeStyle = "#e7e7ef"; ctx.lineWidth = 2; ctx.strokeRect(barX2, barY + 28, barW2, barH);
      }
      if (evoNotification) {
        const alpha = Math.min(1, evoNotification.timer / 60);
        ctx.fillStyle = `rgba(249, 115, 22, ${alpha})`; ctx.font = "bold 20px 'Geist Mono', monospace"; ctx.textAlign = "center";
        ctx.fillText(`EVOLVED: ${evoNotification.name}`, CANVAS_W / 2, 100);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`; ctx.font = "14px 'Geist Mono', monospace";
        ctx.fillText("Weapon evolved!", CANVAS_W / 2, 120);
      }
      for (const p of particles) p.draw(ctx);
      for (const b of bullets) b.draw(ctx);
      for (const p of powerUps) p.draw(ctx);
      for (const g of gems) g.draw(ctx);
      for (const d of drops) d.draw(ctx);
      for (const e of enemies) e.draw(ctx);
      player.draw(ctx); player.drawHealthBar(ctx);
      if (player.hasPowerUp("laser") && mouseDownRef.current) {
        const beamLength = 900; const beamX = player.x + Math.cos(player.angle) * beamLength; const beamY = player.y + Math.sin(player.angle) * beamLength;
        const beamGrad = ctx.createLinearGradient(player.x, player.y, beamX, beamY);
        beamGrad.addColorStop(0, "#f472b6"); beamGrad.addColorStop(1, "transparent");
        ctx.strokeStyle = beamGrad; ctx.lineWidth = 14; ctx.shadowColor = "#f472b6"; ctx.shadowBlur = 20;
        ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(beamX, beamY); ctx.stroke(); ctx.shadowBlur = 0;
      }
      let indicatorY = 52;
      for (const type of player.activePowerUps) {
        const color = POWER_UP_COLORS[type]; ctx.fillStyle = color; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "right";
        ctx.fillText(type.replace(/_/g, " ").toUpperCase(), CANVAS_W - 20, indicatorY); indicatorY += 16;
      }
      if (gameOver) {
        ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = "#f87171"; ctx.font = "bold 40px sans-serif"; ctx.textAlign = "center"; ctx.fillText("CRITICAL FAILURE", CANVAS_W / 2, CANVAS_H / 2 - 20);
        ctx.fillStyle = "#e7e7ef"; ctx.font = "18px sans-serif"; ctx.fillText(`Final Score: ${scoreRef.current}`, CANVAS_W / 2, CANVAS_H / 2 + 22);
        ctx.fillText("Press SPACE to restart", CANVAS_W / 2, CANVAS_H / 2 + 56);
      }
      rafRef.current = requestAnimationFrame(loop);
    }
    function loop(now: number) {
      accumulator += now - lastTime; lastTime = now;
      while (accumulator >= msPerFrame) { step(); accumulator -= msPerFrame; }
      draw();
    }
    drawStarfield(); rafRef.current = requestAnimationFrame(loop);
  }, [state]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keysRef.current.add(e.key);
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    const onMove = (e: MouseEvent) => { const rect = canvasRef.current?.getBoundingClientRect(); if (!rect) return; mouseRef.current.x = e.clientX - rect.left; mouseRef.current.y = e.clientY - rect.top; };
    const onMouseDown = (e: MouseEvent) => { if (e.button === 0) mouseDownRef.current = true; };
    const onMouseUp = (e: MouseEvent) => { if (e.button === 0) mouseDownRef.current = false; };
    window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousemove", onMove); window.addEventListener("mousedown", onMouseDown); window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("keydown", (e) => {
      if (e.code === "Space") { e.preventDefault(); ensureAudio(); if (state === "menu") startGame(); else if (state === "gameover") restart(); }
    });
    return () => { window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); window.removeEventListener("mousemove", onMove); window.removeEventListener("mousedown", onMouseDown); window.removeEventListener("mouseup", onMouseUp); };
  }, [state, startGame, restart]);

  useEffect(() => { if (state === "playing") { ensureAudio(); startLoop(); } return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }; }, [state, startLoop]);

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

  return (
    <div className="relative w-full max-w-[960px] rounded-2xl border border-border bg-black shadow-2xl overflow-hidden mx-auto" style={{ aspectRatio: "960 / 640" }}>
      <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="block w-full h-full" aria-label="Space shooter game canvas" />
      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
        {state === "menu" && (
          <div className="pointer-events-auto flex flex-col items-center gap-3 text-center">
            <h1 className="text-4xl font-mono font-bold tracking-wider text-[#22d3ee] drop-shadow-[0_0_12px_rgba(34,211,234,0.6)]">STELLAR INTERCEPTOR</h1>
            <p className="text-[#94a3b8] text-sm max-w-xs mx-auto">Defend the frontier. Enemy ships and levels designed from real NASA/JPL celestial data.</p>
            <div className="flex gap-2">
              {DIFFICULTY_KEYS.map((d) => {
                const cfg = DIFFICULTY[d];
                const isSelected = difficulty === d;
                const borderColor = cfg.color === "#34d399" ? "green" : cfg.color === "#fbbf24" ? "yellow" : cfg.color === "#f87171" ? "red" : "purple";
                const cls = `px-4 py-2 rounded-lg text-xs font-bold transition border ${isSelected ? `bg-[#050508] text-white border-${borderColor}-500` : "bg-surface-2 border-border text-muted hover:bg-surface"}`;
                return <button key={d} onClick={() => setDifficulty(d)} className={cls}>{cfg.label}</button>;
              })}
            </div>
            <button onClick={startGame} className="px-8 py-3 mt-4 bg-[#22d3ee] text-[#050508] font-bold rounded-xl shadow-[0_0_20px_rgba(34,211,234,0.5)] hover:shadow-[0_0_30px_rgba(34,211,234,0.8)] transition">INITIATE SEQUENCE</button>
          </div>
        )}
        {state === "gameover" && (
          <div className="pointer-events-auto flex flex-col items-center gap-3 text-center">
            <h2 className="text-3xl font-mono font-bold text-[#f87171] drop-shadow-[0_0_12px_rgba(248,113,113,0.6)]">CRITICAL FAILURE</h2>
            <p className="text-[#94a3b8] text-sm">Final Score: {score}</p>
            <p className="text-xs text-[#6b7280]">Mode: {DIFFICULTY[difficultyRef.current].label}</p>
            <button onClick={restart} className="px-8 py-3 bg-[#f87171] text-[#050508] font-bold rounded-xl shadow-[0_0_20px_rgba(248,113,113,0.5)] hover:shadow-[0_0_30px_rgba(248,113,113,0.8)] transition">REBOOT</button>
          </div>
        )}
        {skillSelection && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
            <div className="bg-black border-2 border-blue-400 rounded-2xl p-4 w-full max-w-3xl shadow-2xl">
              <h2 className="text-3xl font-mono font-bold text-[#22d3ee] mb-2">LEVEL UP!</h2>
              <p className="text-[#94a3b8] text-sm mb-4">Level {level} • Choose one skill</p>
              {/* Two panels side by side */}
              <div className="flex gap-4 mb-6 px-2">
                {/* WEAPONS panel */}
                <div className="flex-1 border border-cyan-500/30 rounded-lg p-3 bg-black/30">
                  <h3 className="text-xs font-bold text-cyan-400 mb-2 text-center">WEAPONS</h3>
                  <div className="flex gap-1 overflow-x-auto pb-2">
                    {skillOptions.filter(s => WEAPON_SKILLS.some(ws => ws.id === s.id)).map((skill) => (
                      <button key={skill.id} onClick={() => { const p = playerRef.current; const wasEvolved = p?.evolveWeapon(skill.id); p?.applySkill(skill.id); if (wasEvolved) setEvoNotification({ name: skill.name, timer: 120 }); setSkillSelection(false); setSkillOptions([]); }} className="flex flex-col items-center gap-1.5 w-14">
                        <div className="w-9 h-9 rounded-lg bg-black border border-white/20 flex items-center justify-center shadow-md relative group">
                          <span className="text-lg">{skill.icon}</span>
                          {playerRef.current?.skills.has(skill.id) && (
                            <span className="absolute -top-1 -right-1 text-[9px] font-bold bg-green-500 text-black rounded-full">✓</span>
                          )}
                        </div>
                        <span className="text-[10px] font-bold text-[#94a3b8] truncate">{skill.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
                {/* BODY panel */}
                <div className="flex-1 border border-yellow-500/30 rounded-lg p-3 bg-black/30">
                  <h3 className="text-xs font-bold text-[#fbbf24] mb-2 text-center">BODY</h3>
                  <div className="flex gap-1 overflow-x-auto pb-2">
                    {skillOptions.filter(s => BODY_SKILLS.some(bs => bs.id === s.id)).map((skill) => (
                      <button key={skill.id} onClick={() => { const p = playerRef.current; const wasEvolved = p?.evolveWeapon(skill.id); p?.applySkill(skill.id); if (wasEvolved) setEvoNotification({ name: skill.name, timer: 120 }); setSkillSelection(false); setSkillOptions([]); }} className="flex flex-col items-center gap-1.5 w-14">
                        <div className="w-9 h-9 rounded-lg bg-black border border-white/20 flex items-center justify-center shadow-md relative group">
                          <span className="text-lg">{skill.icon}</span>
                          {playerRef.current?.skills.has(skill.id) && (
                            <span className="absolute -top-1 -right-1 text-[9px] font-bold bg-green-500 text-black rounded-full">✓</span>
                          )}
                        </div>
                        <span className="text-[10px] font-bold text-[#94a3b8] truncate">{skill.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-[#6b7280] mt-4">Click a skill to apply and continue</p>
            </div>
          </div>
        )}
      </div>
      {isMobile && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2 pointer-events-none">
          <div className="pointer-events-auto w-16 h-16 rounded-full border border-border bg-white/10 flex items-center justify-center text-xs text-[#94a3b8]">THRUST</div>
          <div className="pointer-events-auto w-16 h-16 rounded-full border border-border bg-white/10 flex items-center justify-center text-xs text-[#94a3b8]">FIRE</div>
        </div>
      )}
    </div>
  );
}
// All tuning lives here. Units: 1 world unit is roughly one ship's half-spacing; time in seconds.

export const SHIP = { hx: 0.78, hy: 0.62, hitX: 0.72, hitY: 0.5, sx: 1.76, sy: 1.46 };

export const PLAYER = {
  hp: 5, maxHp: 6, speed: 7.5, accel: 60,
  cooldown: 0.1, chargeTime: 1.25, minDamage: 1, maxDamage: 10,
  shotSpeed: 15, invuln: 1.3,
};

export const ALLY = { hp: 2, speed: 6, damage: 4, shotSpeed: 14, max: 4 };

export const FLEET = { shotSpeed: 8, damage: 0.5, fireMin: 3, fireMax: 9, march: 0.85, drop: 0.35 };

// Score needed for the 1st, 2nd... chance to wake a ship.
export const wakeThreshold = n => [900, 3500, 7000, 11500, 17000][n] ?? 17000 + (n - 4) * 7000;

// awareness: how strongly this Warden reacts. eye: how far its lid is open (0..1).
export const LEVELS = [
  { name: 'Midnight', form: 'The Warden, asleep', awareness: 0, eye: 0,
    hp: 110, speed: 2.8, accel: 7, half: 1.7, top: 2.8, rate: 0.72, shot: 7.5, dodge: 0,
    attacks: { single: 1 } },
  { name: 'Aurora', form: 'The Warden, stirring', awareness: 0.12, eye: 0.3,
    hp: 150, speed: 3.8, accel: 8, half: 1.9, top: 2.9, rate: 0.8, shot: 8.2, dodge: 0,
    attacks: { single: 1, twin: 2 } },
  { name: 'Storm', form: 'The Warden, listening', awareness: 0.3, eye: 0.5,
    hp: 185, speed: 4.2, accel: 9, half: 2.1, top: 3.1, rate: 0.8, shot: 8.8, dodge: 0.15,
    attacks: { single: 2, twin: 1, flak: 1.3 } },
  { name: 'Blue hour', form: 'The Warden, searching', awareness: 0.6, eye: 0.68,
    hp: 220, speed: 4.6, accel: 10, half: 1.9, top: 4.4, rate: 0.8, shot: 9.2, dodge: 0.25,
    attacks: { single: 2, twin: 1.5, beam: 0.9 } },
  { name: 'First light', form: 'The Warden, awake', awareness: 1.2, eye: 0.85,
    hp: 240, speed: 4.8, accel: 11, half: 2.7, top: 3.6, rate: 0.56, shot: 9.4, dodge: 0.3,
    attacks: { single: 1.5, fan: 1.2, seeker: 1, flak: 0.8 } },
  { name: 'Sunrise', form: 'The Lidless', awareness: 3.5, eye: 1,
    hp: 270, speed: 5.4, accel: 13, half: 2.3, top: 4.8, rate: 0.56, shot: 9.6, dodge: 0.35,
    attacks: { single: 1.2, twin: 1, fan: 1, flak: 0.8, beam: 0.6, seeker: 0.8, spiral: 0.6 } },
];

export const SUSPICION = {
  heatDecay: 0.75, heatFree: 2.2, burst: 0.06, burstCap: 3,
  streakFree: 2, tracking: 0.13, shadow: 0.25,
  strayCells: 1.6, stray: 0.4,
  alone: 0.12, decay: 0.07,
};

// The landing strip above the water that the fleet never sinks below.
export const FLOOR_Y = 6.6;
export const PLAYER_FLOOR = 4.9;

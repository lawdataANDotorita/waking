import * as THREE from 'three';
const c = h => new THREE.Color(h);

// One sky per level: a single night running from midnight to sunrise.
const raw = [
  { zenith: '#040817', mid: '#0a1c40', horizon: '#2f6187', cloud: '#143768', line: '#a9cdf0', orb: '#dfeaff', deep: '#02060f',
    orbPos: [0.30, 0.36], orbR: 0.052, stars: 1, aurora: 0, storm: 0 },
  { zenith: '#030d17', mid: '#062a38', horizon: '#1f746c', cloud: '#0b4348', line: '#93f0d2', orb: '#d6ffe9', deep: '#010a0d',
    orbPos: [-0.42, 0.42], orbR: 0.03, stars: 0.9, aurora: 1, storm: 0 },
  { zenith: '#08070f', mid: '#1d1a33', horizon: '#5a5680', cloud: '#393360', line: '#c3b8e6', orb: '#9d95c9', deep: '#050409',
    orbPos: [0.1, 0.5], orbR: 0.0, stars: 0.1, aurora: 0, storm: 1 },
  { zenith: '#071445', mid: '#1c3c92', horizon: '#a98fc4', cloud: '#3358b4', line: '#cfdcff', orb: '#fff2f8', deep: '#040a22',
    orbPos: [-0.30, 0.30], orbR: 0.026, stars: 0.45, aurora: 0, storm: 0 },
  { zenith: '#15164a', mid: '#5d3377', horizon: '#e98676', cloud: '#8f4778', line: '#ffd0c0', orbGain: 1.0, orb: '#ff9048', deep: '#0c0820',
    orbPos: [0.16, 0.03], orbR: 0.045, stars: 0.2, aurora: 0, storm: 0 },
  { zenith: '#14265c', mid: '#7a4468', horizon: '#e58a5c', cloud: '#a95d5c', line: '#ffe6b4', orbGain: 0.95, orb: '#ffa040', deep: '#140b1c',
    orbPos: [-0.05, 0.16], orbR: 0.075, stars: 0, aurora: 0, storm: 0 },
];
export const PALETTES = raw.map(p => {
  const o = { ...p, orbPos: new THREE.Vector2(...p.orbPos) };
  for (const k of ['zenith', 'mid', 'horizon', 'cloud', 'line', 'orb', 'deep']) o[k] = c(p[k]);
  return o;
});

// Moonlight tints of the sleeping gods, one per kind.
export const GLASS = [c('#28cfa0'), c('#3f7dff'), c('#a868ff'), c('#2ab4ee'), c('#8d98ff')];
export const GOLD = c('#ffb02e'), PALE_GOLD = c('#ffd98a'), RED = c('#ff2a1c');

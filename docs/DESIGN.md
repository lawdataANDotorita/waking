# Wakeling: design plan

**One line.** The gods drift over the river in lotus boats, asleep. One of them has just opened its
eyes. It is you. Win Durga's game before she works out which one you are.

## The inversion
You are not the lone gun. You are a single god *inside* the formation the gun is shooting at.
Your cover is the crowd, and every loss gives you room and takes away cover.

## World and look
**Indian leather shadow puppets**, the backlit kind: jewel colours, dark contour, gold ornament, rows
of punched holes that let the lamp through. All of it is drawn in code (`src/render/art.js`) and lit
in shaders, over a mirror river with leaf lamps and temples on the far bank. Six skies run from
midnight to sunrise.

**The fleet.** Garuda, Hanuman, Ganesha, Mayura (Kartikeya's peacock) and Nandi, one per row.

**Stories.** Every round, retries included, opens on your character asleep in close-up with a short tale
about them (`src/stories.js`, six or seven each). Nothing starts until you press *Wake up*. Tales don't
repeat until you've had them all; folk and regional ones say so.

**Durga.** In the myth the gods each give her a weapon. So each level a god arms her again, she grows
another pair of arms, and that weapon is the new attack:

| Level | Sky | Gift | Arms | Attack |
|---|---|---|---|---|
| 1 | Midnight | Vayu's bow | 2 | arrows, eyes shut |
| 2 | Aurora | Agni's spears | 4 | pairs |
| 3 | Storm | Indra's vajra | 6, and her lion | bursts in the crowd |
| 4 | Blue hour | Shiva's trident | 8 | a column of light, telegraphed |
| 5 | First light | Vishnu's discus | 10 | homing, plus fans of arrows |
| 6 | Sunrise | all ten, third eye open | 10 | everything |

**Respect.** These are living figures of worship, so nobody is killed. It is Durga's game (lila) and
she is testing who is awake. Fallen boats scatter as marigold petals. When she loses she closes her
eyes, lays down her weapons and returns to the river, as at the end of Durga Puja.

Colour is a code:

| Colour | Meaning |
|---|---|
| Moonlit blues, greens, violets, eyes shut | asleep |
| Full colour, gold glow, eyes open | awake: you, the gods you wake, your shots |
| Red | Durga's shots and the alarm |

The recurring image is **the eye**: closed on sleepers, open on you, opening further on Durga each
level. The suspicion meter is an eye, and the alarm is her third eye.

Music: an original piece on the five notes of raga Durga, with tanpura drone, sitar and tabla.
Type: Federo (display), Alegreya Sans (text). Both are OFL and bundled.

## Rules

**Formation.** Random slot each level. Ships are solid. A full row leaves a sliver of play; an end
slot leaves about one cell. Dead neighbours leave holes you can move through. A tether limits how
far outside the grid you can go and lengthens as the fleet thins. Discovery cuts the tether.

**Shooting.** Your choice, up to 10 shots a second. A shot's power grows with the time since the
last one (1 to 10 damage), so patience and stealth pull the same way. Shots pass through friends.
Durga's shots hit the first ship they meet, so ships below you are shields.

**Suspicion** (0 to 1). All gains are multiplied by the level's awareness.

| Source | Trigger | Shown as |
|---|---|---|
| Burst | more than about 2 quick shots | Firing too fast |
| Tracking | 3+ well-aimed shots in a row, or shadowing its movement | Following it |
| Straying | far from your slot *and* from every sleeping ship | Out of formation |
| Alone | almost no fleet left to hide in | Nowhere to hide |

It drains while you behave. A deliberate miss breaks the "well-aimed" streak.
Full meter: siren, red world, tether cut, and Durga aims at you for the rest of the level.

**Awareness by level:** 0, 0.12, 0.3, 0.6, 1.2, 3.5. Level 1 cannot be alarmed. On level 6 one
short burst is enough.

**Durga's strength** has its own bar each level, and she speeds up below 45%.

**Waking others.** Score thresholds grant a charge. Touch a sleeping ship and wake it. It dodges,
aims and paces itself, never raises suspicion, hits for half your power and dies in two hits.
Edge ships have room to dodge; middle ships are shielded but stuck. Survivors follow you to the next level.

**Score.** Damage, then at level end: survivors, and a large bonus for never being discovered.

## Code
`src/sim` is pure rules (no DOM, runs in Node, tested). It emits events; `src/render`, `src/audio.js`
and `src/ui.js` react to them. Three.js for WebGL; every model, texture and sound is generated in code.

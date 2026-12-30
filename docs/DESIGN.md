# Wakeling: design plan

**One line.** A fleet of stained-glass ships drifts over a black sea, asleep. One of them has
just opened its eye. It is you. Kill the thing in the water before it works out which one you are.

## The inversion
You are not the lone gun. You are a single ship *inside* the formation the gun is shooting at.
Your cover is the crowd, and every loss gives you room and takes away cover.

## World and look
Art nouveau, not arcade neon: leaded-glass wings lit from inside, bronze hulls, whiplash-curve
ironwork, flowing contour-line skies, a mirror sea. The six levels run from midnight to sunrise.

Colour is a code and is never broken:

| Colour | Meaning |
|---|---|
| Cobalt, jade, violet | asleep: the fleet and its shots |
| Gold | awake: you, the ships you wake, your shots |
| Red | the Warden: its shots, its panes, the alarm |

The recurring image is **the eye**. Sleeping ships have a closed lid; yours is open. The Warden's
eye is shut on level 1 and opens further every level. The suspicion meter *is* an eye opening.

Type: Federo (display), Alegreya Sans (text). Both are OFL and bundled.

## Rules

**Formation.** Random slot each level. Ships are solid. A full row leaves a sliver of play; an end
slot leaves about one cell. Dead neighbours leave holes you can move through. A tether limits how
far outside the grid you can go and lengthens as the fleet thins. Discovery cuts the tether.

**Shooting.** Your choice, up to 10 shots a second. A shot's power grows with the time since the
last one (1 to 10 damage), so patience and stealth pull the same way. Shots pass through friends.
The Warden's shots hit the first ship they meet, so ships below you are shields.

**Suspicion** (0 to 1). All gains are multiplied by the level's awareness.

| Source | Trigger | Shown as |
|---|---|---|
| Burst | more than about 2 quick shots | Firing too fast |
| Tracking | 3+ well-aimed shots in a row, or shadowing its movement | Following it |
| Straying | far from your slot *and* from every sleeping ship | Out of formation |
| Alone | almost no fleet left to hide in | Nowhere to hide |

It drains while you behave. A deliberate miss breaks the "well-aimed" streak.
Full meter: siren, red world, tether cut, and the Warden aims at you for the rest of the level.

**Awareness by level:** 0, 0.12, 0.3, 0.6, 1.2, 3.5. Level 1 cannot be alarmed. On level 6 one
short burst is enough.

**The Warden.** One creature, six forms, a health bar each, and a faster phase below 45%.

| Level | Sky | Form | Adds |
|---|---|---|---|
| 1 | Midnight | Bell buoy, eye shut | single shots |
| 2 | Aurora | Two horns | paired shots |
| 3 | Storm | Crown | flak shells that burst among the fleet |
| 4 | Blue hour | Lighthouse | a telegraphed column of light |
| 5 | First light | Three heads | fans and seekers |
| 6 | Sunrise | The Lidless | everything, plus spirals |

**Waking others.** Score thresholds grant a charge. Touch a sleeping ship and wake it. It dodges,
aims and paces itself, never raises suspicion, hits for half your power and dies in two hits.
Edge ships have room to dodge; middle ships are shielded but stuck. Survivors follow you to the next level.

**Score.** Damage, then at level end: survivors, and a large bonus for never being discovered.

## Code
`src/sim` is pure rules (no DOM, runs in Node, tested). It emits events; `src/render`, `src/audio.js`
and `src/ui.js` react to them. Three.js for WebGL; every model, texture and sound is generated in code.

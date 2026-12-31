import type { Scene } from './rig'
import { BASE_SCENES } from './scenes'
import { LIBRARY_SCENES } from './library-scenes'

export const SCENES: Record<string, Scene> = { ...BASE_SCENES, ...LIBRARY_SCENES }

/** Herkenbaarste houding voor de kleine tegelafbeelding (standaard positie 2). */
const THUMB_0 = new Set([
  'squat', 'deadlift', 'romanian-deadlift', 'dips', 'bulgarian-split-squat', 'leg-press', 'hack-squat',
  'cable-fly', 'pec-deck', 'lat-pulldown', 'cable-row', 'straight-arm-pulldown', 'triceps-pushdown', 'skullcrusher',
  'bench-press', 'incline-barbell-press', 'close-grip-bench', 'seated-leg-curl', 'pull-up', 'overhead-triceps',
  'db-bench-press', 'db-walking-lunge', 'reverse-lunge', 'push-up', 'decline-push-up', 'bodyweight-squat', 'inverted-row', 'step-up',
  'smith-bench-press', 'decline-bench-press', 'db-fly', 'incline-db-fly', 'smith-incline-press', 'db-pullover', 'db-floor-press', 'bent-over-row', 'machine-row',
  'band-row', 'band-lat-pulldown', 'rack-pull', 'single-arm-cable-row', 'trap-bar-deadlift', 'landmine-press', 'bench-dip', 'bicycle-crunch', 'decline-sit-up',
  'front-squat', 'goblet-squat', 'smith-squat', 'split-squat', 'barbell-lunge', 'kettlebell-sumo-squat', 'band-squat', 'db-romanian-deadlift', 'single-leg-rdl',
  'good-morning', 'sumo-deadlift', 'cable-pull-through', 'ball-leg-curl', 'kettlebell-deadlift', 'sled-push', 'med-ball-slam', 'db-thruster', 'kettlebell-clean', 'wall-ball', 'bar-pushdown', 'band-pushdown',
])
export const thumbPose = (key: string) => (THUMB_0.has(key) ? 0 : 1)

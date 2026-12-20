/**
 * The pure decision logic. No database, no Telegram, no clock — everything in
 * here is a function of its arguments, which is why it is the part with tests.
 */

import {
  LADDER, LADDER_DOWN_AFTER, LADDER_UP_AFTER, PHASE_GATE, PHASE_MAX_WEEKS,
  PROJECT_MODE_CAP, WEEK_TARGET, WEEK_VALVE_AFTER,
  BLOCKS, DAY_NOTES, KHEL, LIGHTS_OUT, SKILL_WEEKS,
} from './config.js'
import type { Block, Topic } from './config.js'
import { daysBetween } from './time.js'

/**
 * Pick the next topic. Unused ones first; if the pool is exhausted, start over
 * with the whole pool rather than refusing — eight weeks of this outlasts a
 * hundred and fifty topics eventually.
 *
 * `rand` is injected so the choice is testable. There is no re-roll anywhere in
 * the system, deliberately.
 */
export function pickTopic(
  pool: Topic[], usedIds: Set<string>, rand: () => number = Math.random,
): Topic | null {
  if (!pool.length) return null
  const fresh = pool.filter((t) => !usedIds.has(t.id))
  const from = fresh.length ? fresh : pool
  return from[Math.floor(rand() * from.length)] ?? null
}

/**
 * Weeks, oldest first, that came in under target. Only closed weeks are passed
 * in — judging a week that is still running would fire the valve every Tuesday.
 */
export function underTargetRun(pcts: number[]): number {
  let run = 0
  for (let i = pcts.length - 1; i >= 0; i--) {
    if (pcts[i]! >= WEEK_TARGET * 100) break
    run++
  }
  return run
}

export function weekValveTripped(pcts: number[]): boolean {
  return underTargetRun(pcts) >= WEEK_VALVE_AFTER
}

/**
 * What the week valve offers to drop: the cheapest non-spine habits first.
 *
 * Spine habits are never offered — they are the ones the whole plan is built
 * around, and a week where the spine is the problem is a week to shrink the
 * spine by hand, not by button. Weekly habits are excluded too; missing a
 * Saturday is not a load problem.
 */
export function valveCandidates<T extends { points: number; spine: boolean; weekly: boolean; active: boolean; phase: number }>(
  habits: T[], phase: number, limit = 3,
): T[] {
  return habits
    .filter((h) => h.active && !h.spine && !h.weekly && h.phase <= phase)
    .sort((a, b) => a.points - b.points)
    .slice(0, limit)
}

/**
 * Whether the closing week opens the next phase, and why.
 *
 * `earned` — the week cleared PHASE_GATE.
 * `elapsed` — held back the maximum number of times; it opens anyway.
 * `held` — under the gate, with holds left.
 *
 * `weeksInPhase` counts the week that just closed, so it is 1 on the first
 * rollover after a phase opens.
 */
export type Advance = { advance: boolean; reason: 'earned' | 'elapsed' | 'held' }

export function shouldAdvance(pct: number, weeksInPhase: number): Advance {
  if (pct >= PHASE_GATE * 100) return { advance: true, reason: 'earned' }
  if (weeksInPhase >= PHASE_MAX_WEEKS) return { advance: true, reason: 'elapsed' }
  return { advance: false, reason: 'held' }
}

/** Holds left in this phase before it opens regardless. */
export function holdsLeft(weeksInPhase: number): number {
  return Math.max(0, PHASE_MAX_WEEKS - weeksInPhase)
}

/**
 * Whether the closing week locks the shelf for the next one. Uses WEEK_TARGET,
 * not PHASE_GATE — a week can open the next phase and still not have counted.
 */
export function shelfLocks(pct: number): boolean {
  return pct < WEEK_TARGET * 100
}

/**
 * Whether the project mode is still available this week. Counts declared modes
 * in the current week only; the cap exists because "personal project" is the
 * mode most likely to quietly become unpaid work.
 */
export function projectModeLeft(modesThisWeek: string[]): number {
  const used = modesThisWeek.filter((m) => m === 'project').length
  return Math.max(0, PROJECT_MODE_CAP - used)
}

/** Modes declared this week, counted. Unused modes are worth seeing as zeroes. */
export function modeSpread(modesThisWeek: string[], all: string[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const id of all) out[id] = 0
  for (const m of modesThisWeek) if (m in out) out[m] = out[m]! + 1
  return out
}

/**
 * Where the social ladder stands, from the history of attempts.
 *
 * Three clears in a row move up, two misses in a row move down one, and rung 1
 * is the floor. Computed from history rather than stored so it can never drift
 * out of step with what actually happened.
 */
export function ladderRung(results: boolean[]): number {
  let rung = 1
  let clears = 0
  let misses = 0
  for (const ok of results) {
    if (ok) {
      misses = 0
      clears++
      if (clears >= LADDER_UP_AFTER) { rung = Math.min(LADDER.length, rung + 1); clears = 0 }
    } else {
      clears = 0
      misses++
      if (misses >= LADDER_DOWN_AFTER) { rung = Math.max(1, rung - 1); misses = 0 }
    }
  }
  return rung
}

export function rungText(rung: number): string {
  return LADDER[Math.min(LADDER.length, Math.max(1, rung)) - 1] ?? LADDER[0]!
}

// --------------------------------------------------------------- the road

/**
 * Where the training calendar stands on a given day. Pure: everything comes
 * from BLOCKS, SKILL_WEEKS, LIGHTS_OUT, DAY_NOTES and KHEL in config.ts.
 */
export type Road = {
  /** null before Restart begins. */
  block: Block | null
  /** The block after this one; before the start, the first block. */
  next: Block | null
  /** 1-based week within the block. */
  blockWeek: number | null
  /** Weeks in the block; null for the open-ended last one. */
  blockWeeks: number | null
  skill: string | null
  lightsOut: string
  note: string | null
  /** An estimate. See KHEL. */
  registrationEst: string
  /** The estimate in prose, e.g. "late Aug 2027". */
  registrationWhen: string
  daysToRegistration: number
  /** Every block, in order, for drawing the road. */
  blocks: { id: string; name: string; from: string; to: string | null }[]
}

export function blockFor(day: string): Block | null {
  return [...BLOCKS].reverse().find((b) => day >= b.from) ?? null
}

export function lightsOutFor(day: string): string {
  const rung = [...LIGHTS_OUT].reverse().find((r) => day >= r.from)
  return (rung ?? LIGHTS_OUT[0]!).at
}

export function skillFor(day: string): string | null {
  return SKILL_WEEKS.find((w) => day >= w.from && day <= w.to)?.skill ?? null
}

export function dayNoteFor(day: string): string | null {
  return DAY_NOTES.find((n) => day >= n.from && day <= n.to)?.text ?? null
}

export function roadFor(day: string): Road {
  const block = blockFor(day)
  const next = BLOCKS[block ? BLOCKS.indexOf(block) + 1 : 0] ?? null
  return {
    block,
    next,
    blockWeek: block ? Math.floor(daysBetween(block.from, day) / 7) + 1 : null,
    blockWeeks: block?.to ? Math.ceil((daysBetween(block.from, block.to) + 1) / 7) : null,
    skill: skillFor(day),
    lightsOut: lightsOutFor(day),
    note: dayNoteFor(day),
    registrationEst: KHEL.registrationEst,
    registrationWhen: KHEL.when,
    daysToRegistration: Math.max(0, daysBetween(day, KHEL.registrationEst)),
    blocks: BLOCKS.map(({ id, name, from, to }) => ({ id, name, from, to })),
  }
}

/**
 * Fill the per-day tokens in a habit's `time` and `sub`. `label` and `points`
 * are left as stored: the halve flow writes those back to the database, and a
 * filled-in token written back would freeze this week's value forever.
 */
export function dressHabit<T extends { time: string; sub: string }>(h: T, day: string): T {
  if (!h.time.includes('{') && !h.sub.includes('{')) return h
  const fill = (s: string) => s
    .replaceAll('{lights}', lightsOutFor(day))
    .replaceAll('{skill}', skillFor(day) ?? 'whatever the last check-in set')
  return { ...h, time: fill(h.time), sub: fill(h.sub) }
}

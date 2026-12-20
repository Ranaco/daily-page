/**
 * Every string the bot can say lives here.
 *
 * House rules for this file, and they are load-bearing:
 *   - Never express disappointment. Shame is the fastest route to a muted bot.
 *   - Never reset anything to zero for a single bad day.
 *   - Offer to make a habit smaller before ever suggesting trying harder.
 *   - No question needs typing. Buttons for everything except the three lines.
 */

import type { AppState } from './store.js'
import type { HabitRow, TopicRow } from './store.js'
import type { Button } from './telegram.js'
import { KHEL, LADDER, MODES, PHASE_GATE, PHASE_MAX_WEEKS, TALK, WEEK_TARGET } from './config.js'
import { rungText } from './plan.js'
import type { Road } from './plan.js'
import { esc } from './telegram.js'
import { prettyDay } from './time.js'

const tickBtn = (h: HabitRow, day: string): Button => ({
  text: `${h.label} · ${h.points}`,
  data: `t:${h.id}:${day}`,
})

/** "Restart, week 1 of 4" — or nothing before the plan starts. */
export function blockLine(r: Road): string | null {
  if (!r.block) return null
  return r.blockWeeks
    ? `${r.block.name}, week ${r.blockWeek} of ${r.blockWeeks}`
    : `${r.block.name}, week ${r.blockWeek}`
}

export function morning(state: AppState, list: HabitRow[]) {
  const r = state.road
  const n = list.length
  const where = blockLine(r)
  const lines = [
    `<b>${esc(where ? `Morning. ${where}.` : `Morning. ${n} ${n === 1 ? 'thing' : 'things'} now.`)}</b>`,
  ]
  if (r.note) lines.push('', `<b>${esc(r.note)}</b>`)

  // The rest of the day, so the morning push is the whole plan at a glance.
  const listed = new Set(list.map((h) => h.id))
  const later = state.tasks.filter((t) => !t.done && !listed.has(t.id))
  if (later.length) lines.push('', `Later: ${later.map((t) => esc(t.label)).join(' · ')}`)

  if (r.skill) lines.push(`Skill this week: ${esc(r.skill)}.`)
  lines.push(`Lights out tonight by ${esc(r.lightsOut)}, phone outside the bedroom.`)

  if (state.week.pct >= 80) lines.push('', `Week's at ${state.week.pct}% so far. It counts at 80.`)

  const rows: Button[][] = list.map((h) => [tickBtn(h, state.today)])

  // The first hour needs a declared mode before it needs a tick.
  if (list.some((h) => h.id === 'mine') && !state.mode) {
    rows.unshift(...MODES.map((m) => [{
      text: m.id === 'project' && state.projectLeft === 0 ? `${m.label} · used up` : m.label,
      data: m.id === 'project' && state.projectLeft === 0 ? 'noop' : `mode:${m.id}`,
    }]))
  }

  return { text: lines.join('\n'), rows }
}

/** The declared mode, and the one line that says what it means. */
export function modeSet(modeId: string, projectLeft: number) {
  const m = MODES.find((x) => x.id === modeId)
  if (!m) return 'Noted.'
  const tail = modeId === 'project'
    ? `\n\n<i>${projectLeft} project morning${projectLeft === 1 ? '' : 's'} left this week.</i>`
    : ''
  return [`<b>${esc(m.label)}.</b>`, '', esc(m.prompt), tail].join('\n')
}

/** 12:15. Nothing in the plan lives here now; a made task can. */
export function lunch(state: AppState, list: HabitRow[]) {
  if (!list.length) return null
  return {
    text: '<b>Before lunch.</b>',
    rows: [...list.map((h) => [tickBtn(h, state.today)]), [{ text: 'Later', data: 'noop' }]],
  }
}

/** 13:20, inside the midday strength block on Tuesdays and Thursdays. */
export function midday(state: AppState, list: HabitRow[]) {
  if (!list.length) return null
  const lifting = list.some((h) => h.id === 'strength')
  return {
    text: lifting
      ? ['<b>Strength + HIIT.</b>', '', 'Done? Tick it. Not started? There is still an hour before the office.'].join('\n')
      : '<b>Midday.</b> Anything to tick?',
    rows: [...list.map((h) => [tickBtn(h, state.today)]), [{ text: 'Later', data: 'noop' }]],
  }
}

/**
 * 21:00, the evening push. Kept the `draw` slot name because the scheduler's
 * URLs carry it; it is the training push now.
 *
 * It offers the minimum in the same breath as the session, because the promise
 * is the minimum. A push that only names the full session makes a tired night
 * look like a lost one.
 */
export function draw(state: AppState, list: HabitRow[]) {
  if (!list.length) return null
  const training = list.some((h) => h.id === 'box' || h.id === 'run' || h.id === 'wraps')
  const text = training
    ? [
        '<b>Wraps on.</b>',
        '',
        'The full session if you can. If not, the minimum: 2 minutes of rope and 2 rounds of shadowboxing. Both keep the promise.',
        ...(state.road.skill ? ['', `Skill this week: ${esc(state.road.skill)}.`] : []),
      ].join('\n')
    : '<b>Evening.</b> Anything to tick?'
  return {
    text,
    rows: [...list.map((h) => [tickBtn(h, state.today)]), [{ text: 'Later', data: 'noop' }]],
  }
}

export function evening(state: AppState, remaining: HabitRow[]) {
  const lines = [
    `<b>Wrap-up.</b> ${esc(prettyDay(state.today))}`,
    '',
    remaining.length
      ? 'Tick what actually happened:'
      : 'Everything is already ticked. Good day.',
  ]
  if (remaining.some((h) => h.id === 'lights')) {
    lines.push('', `Lights out by ${esc(state.road.lightsOut)}. Phone outside the bedroom, and tick it on the way.`)
  }
  const rows = remaining.map((h) => [tickBtn(h, state.today)])
  rows.push([{ text: '📝 Three lines', data: `note:${state.today}` }])
  return { text: lines.join('\n'), rows }
}

/** Instant response to a tick. This is the whole dopamine loop. */
export function ticked(h: HabitRow, state: AppState, done: boolean) {
  if (!done) return `Un-ticked <b>${esc(h.label)}</b>. −${h.points}.`

  const bits = [`<b>+${h.points}.</b>`]
  if (h.spine) bits.push("That's a spine habit.")
  const left = state.tasks.filter((t) => !t.done).length
  bits.push(left === 0 ? 'Everything done today.' : `${left} left today.`)
  bits.push(`Week ${state.week.banked}/${state.week.available} — ${state.week.pct}%.`)
  return bits.join(' ')
}

export function levelUp(level: number) {
  return `<b>Level ${level}.</b> That's ${level * 100} points of days that mostly felt like nothing. They added up anyway.`
}

/**
 * The week's result and its consequences, stated as facts.
 *
 * The house rule at the top of this file still holds: no disappointment, no
 * zeroing out. A cost is not a scolding — say what happened and what follows,
 * then stop. Every sentence here should be readable at 07:00 without flinching.
 */
export function weekClosed(
  state: AppState,
  held: { advance: boolean; reason: string; from: number; holds: number },
  /** Whether any habit waits behind the tier gate. If none does, it has nothing to say. */
  tiers = true,
) {
  const lines = [
    state.week.counts
      ? `<b>Week ${state.weekIndex + 1} counts.</b> ${state.week.banked}/${state.week.available} — ${state.week.pct}%.`
      : `<b>Week ${state.weekIndex + 1}: ${state.week.pct}%.</b> ${state.week.banked}/${state.week.available}, against ${Math.round(WEEK_TARGET * 100)}%.`,
  ]

  if (!state.week.counts) {
    lines.push('', `The shelf is locked until Sunday. Points still bank — you just cannot spend them this week.`)
  }

  if (!tiers) return lines.join('\n')

  if (held.advance && held.reason === 'earned') {
    lines.push('', `Phase ${held.from} cleared at the gate. Phase ${held.from + 1} opens today.`)
  } else if (held.advance && held.reason === 'elapsed') {
    lines.push('', `Third week in phase ${held.from}, so it opens anyway. That was always the deal — the gate can hold you back, it cannot strand you.`)
  } else {
    lines.push(
      '',
      `<b>Phase ${held.from} stays.</b> The gate is ${Math.round(PHASE_GATE * 100)}% and this week came in under it.`,
      held.holds === 1
        ? 'One more held week and it opens regardless.'
        : `${held.holds} held weeks left before it opens regardless.`,
      '',
      'Same habits, one more run at them. Nothing new arrives on top.',
    )
  }

  return lines.join('\n')
}

export function shelfLocked(until: string) {
  return [
    `<b>Shelf locked until ${esc(prettyDay(until))}.</b>`,
    '',
    `Last week came in under ${Math.round(WEEK_TARGET * 100)}%. Points keep banking; spending resumes Monday.`,
  ].join('\n')
}

/** Once per training block, from the first morning push inside it. */
export function blockStarted(r: Road): string | null {
  if (!r.block) return null
  const span = r.block.to
    ? `${r.blockWeeks} weeks, to ${prettyDay(r.block.to)}.`
    : 'Open-ended.'
  return [
    `<b>${esc(r.block.name)} starts today.</b> ${esc(span)}`,
    '',
    esc(r.block.focus),
    '',
    `<i>${r.daysToRegistration} days to ${esc(KHEL.label)} (est. ${esc(KHEL.when)}).</i>`,
  ].join('\n')
}

export function phaseUnlocked(phase: number, names: string[]) {
  return [
    `<b>Tier ${phase} open.</b>`,
    '',
    'New habits unlocked:',
    ...names.map((n) => `· ${esc(n)}`),
    '',
    'Keep the old ones running. These are additions, not replacements.',
    '',
    `<i>Earned it, or ran out of holds — either way it is open. ${PHASE_MAX_WEEKS} weeks maximum per phase.</i>`,
  ].join('\n')
}

/** The only message that ever pushes back. */
export function missedTwice(h: HabitRow) {
  return {
    text: [
      `Second miss in a row on <b>${esc(h.label)}</b>.`,
      '',
      'Not a problem yet — but two is the line. A smaller version you actually keep beats the full one you abandon.',
    ].join('\n'),
    rows: [
      [{ text: 'Halve it for a week', data: `shrink:${h.id}` }],
      [{ text: "Keep it, I'll do it", data: 'noop' }],
      [{ text: 'Pause this habit', data: `pause:${h.id}` }],
    ] as Button[][],
  }
}

export function shrunk(h: HabitRow) {
  return `<b>${esc(h.label)}</b> halved for now. Worth ${h.points} points. Put it back whenever you want with /habits.`
}

export function paused(h: HabitRow) {
  return `<b>${esc(h.label)}</b> paused. It stops appearing and stops counting against the week. /habits to bring it back.`
}

export const notePrompt = [
  '<b>Three lines.</b> Send them in one message:',
  '',
  '1 · What actually happened today',
  '2 · What you felt, and where in your body',
  '3 · One thing you\'ll do tomorrow',
  '',
  '<i>"Nothing" is a valid answer to line two. It changes over the weeks.</i>',
].join('\n')

export function noteSaved(day: string) {
  return `Logged for ${esc(prettyDay(day))}.`
}

/**
 * Asked after the lines are saved, never as a fourth line. `felt` is prose and
 * prose is not a series; this is the number you will actually plot in week ten.
 */
export function moodPrompt(day: string) {
  return {
    text: ['<b>One number.</b> Today, overall.', '', '<i>1 flat · 3 ordinary · 5 genuinely good</i>'].join('\n'),
    rows: [[1, 2, 3, 4, 5].map((n) => ({ text: String(n), data: `mood:${day}:${n}` }))] as Button[][],
  }
}

export function moodSaved(n: number) {
  return `${n} logged. Nothing to do about it — it is just on the record now.`
}

export function status(state: AppState) {
  const bar = (pct: number) => '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10))
  const gate = Math.round(state.phaseGate * 100)
  const r = state.road
  const lines: string[] = [
    `<b>Level ${state.level}</b> · ${state.into}/${state.per} XP`,
    `${bar(Math.round((state.into / state.per) * 100))}`,
    '',
    blockLine(r) ?? `Week ${state.weekIndex + 1}`,
    `${state.week.banked}/${state.week.available} points — ${state.week.pct}%`,
    `${Math.round(WEEK_TARGET * 100)}% and the week counts`,
  ]
  if (state.nextTier > 0) {
    lines.push(`${gate}% opens tier ${state.phase + 1} · ${state.holdsLeft} hold${state.holdsLeft === 1 ? '' : 's'} left`)
  }
  lines.push(
    `Lights out by ${esc(r.lightsOut)} · ${r.daysToRegistration} days to registration (est. ${esc(KHEL.when)})`,
    '',
    state.shelfLockedUntil
      ? `<b>${state.bank}</b> points banked · shelf locked until ${esc(prettyDay(state.shelfLockedUntil))}`
      : `<b>${state.bank}</b> points to spend`,
  )
  return lines.join('\n')
}

export function shelf(state: AppState) {
  if (state.shelfLockedUntil) return { text: shelfLocked(state.shelfLockedUntil), rows: [] as Button[][] }
  const rows: Button[][] = state.rewards
    .filter((r) => !r.claimed)
    .map((r) => [{
      text: r.affordable ? `✅ ${r.name} · ${r.cost}` : `${r.name} · ${r.cost - state.bank} to go`,
      data: r.affordable ? `claim:${r.id}` : 'noop',
    }])
  return { text: `<b>${state.bank} points to spend.</b>`, rows }
}

export function claimed(name: string, left: number) {
  return `<b>Claimed: ${esc(name)}.</b> ${left} points left.\n\nGo and actually take it. An unclaimed reward teaches you the points are fake.`
}

// ------------------------------------------------------- the Saturday talk

/**
 * Stage 1 of three. Ten minutes of reading, and explicitly nothing written yet —
 * transcribing while reading feels productive and trains nothing.
 *
 * There is no timer here and there cannot be: serverless has no way to wake
 * itself up in ten minutes without another cron. The stages advance on button
 * taps instead, which is better anyway — each tap is a commitment, and the whole
 * thing works whenever you actually start rather than only at 11:00.
 */
export function talkStart(topic: TopicRow) {
  return {
    text: [
      '<b>Saturday. Here is the topic.</b>',
      '',
      `<b>${esc(topic.text)}</b>`,
      `<i>${esc(topic.domain)}</i>`,
      '',
      `<b>Stage 1 — ${TALK.readMinutes} minutes, screen on.</b>`,
      'Read. Two or three sources. Websites are fine.',
      '',
      '<b>No AI. Not at any stage.</b> No model, no summariser, no explain-it-simply.',
      'The struggle is the whole point — it is the exact thing that got automated',
      'out of the rest of your week.',
      '',
      'Write nothing yet. Set a timer and tap when the ten minutes are up.',
    ].join('\n'),
    rows: [[{ text: `Read for ${TALK.readMinutes} min — done`, data: 'talk:1' }]] as Button[][],
  }
}

export function talkWrite(topic: TopicRow) {
  return {
    text: [
      '<b>Close the tabs. All of them.</b>',
      '',
      `<b>Stage 2 — ${TALK.writeMinutes} minutes, screen off.</b>`,
      `Now write, by hand, in ${esc(TALK.notebook)}.`,
      '',
      '<b>From memory only.</b> Not a transcript — a reconstruction. What you cannot',
      'remember is the part you did not actually learn, and finding that out is',
      'the point of doing it this way round.',
      '',
      `<i>${esc(topic.text)}</i>`,
    ].join('\n'),
    rows: [[{ text: 'Notes written', data: 'talk:2' }]] as Button[][],
  }
}

export function talkSpeak(topic: TopicRow) {
  return {
    text: [
      '<b>Now say it.</b>',
      '',
      `<b>Stage 3 — ${TALK.speakMinutes} minutes minimum, one take.</b>`,
      'From your notes, to camera. A second take makes it a reading exercise.',
      '',
      'Save it dated, in order, with the others. Nothing posted, nothing deleted —',
      'in three months you will want to watch week one and hear the difference.',
      '',
      `<i>${esc(topic.text)}</i>`,
      '',
      'Ten minutes of reading gives you a shallow two minutes. That is correct.',
      'The skill is being fluent on thin material, not being an expert.',
    ].join('\n'),
    rows: [[{ text: 'Recorded — tick it', data: 'talk:3' }]] as Button[][],
  }
}

/**
 * The talk is a weekly habit, so it never appears in a daily list — which means
 * the only place it can be ticked is here, at the end of its own flow.
 */
export function talkDone(day: string) {
  return {
    text: [
      '<b>On the record.</b>',
      '',
      'Notebook closed, video saved, one line typed from memory. That is the whole loop.',
    ].join('\n'),
    rows: [[{ text: 'Tick the talk · 6', data: `t:talk:${day}` }]] as Button[][],
  }
}

export const talkLine = [
  '<b>One line.</b> The single most interesting thing you learned.',
  '',
  '<i>Typed from memory, notebook closed. Second recall test of the day.</i>',
].join('\n')

// ------------------------------------------------------------- week valve

/**
 * The aggregate relief valve. missedTwice() only sees one habit missed on two
 * consecutive days, so it is blind to the likelier failure: everything at 65%,
 * scattered, nothing ever missed twice, nothing ever offered, the plan rotting
 * politely. Same rules as every other push — offer smaller, never harder.
 */
export function weekValve(pcts: number[], candidates: HabitRow[]) {
  return {
    text: [
      `<b>Two weeks under the line.</b> ${pcts.map((p) => `${p}%`).join(' then ')}.`,
      '',
      'Not a verdict — a load reading. Nothing here was missed twice in a row, which',
      'means nothing is broken; there is just more of it than fits in your week.',
      '',
      'Drop the cheapest things until it fits. They come back with /habits.',
    ].join('\n'),
    rows: [
      ...candidates.map((h) => [{ text: `Pause ${h.label} · ${h.points}`, data: `pause:${h.id}` }]),
      [{ text: 'Leave it, the load is fine', data: 'noop' }],
    ] as Button[][],
  }
}

// ----------------------------------------------------------------- ladder

export function ladder(rung: number) {
  return [
    `<b>Rung ${rung} of ${LADDER.length}.</b>`,
    '',
    `<b>${esc(rungText(rung))}</b>`,
    '',
    ...LADDER.map((l, i) => {
      const n = i + 1
      const mark = n < rung ? '·' : n === rung ? '→' : ' '
      return `${mark} ${n}. ${esc(l)}`
    }),
    '',
    '<i>Three clears move you up. Two misses move you down one. Rung 1 is the floor.</i>',
  ].join('\n')
}

export const help = [
  '<b>The Daily Page</b> · the road to Khel Mahakumbh',
  '',
  '/today — today\'s list',
  '/week — the grid',
  '/status — the block, the week, points, the countdown',
  '/rewards — spend points',
  '/note — the three lines, then the number',
  '/proof — pick a task, then send the file',
  '/newtask — add a task of your own',
  '/habits — pause or restore habits',
  '/topic — this week\'s talk, and where you are in it',
  '',
  'Pushes: the morning list, strength at midday on Tue and Thu, the session',
  'in the evening, and the wrap after midnight. Silence the rest of the time.',
].join('\n')

// ------------------------------------------------------------------ journal

const KIND_WORD: Record<string, string> = {
  photo: 'Photo', video: 'Video', voice: 'Voice note',
  audio: 'Audio', file: 'File',
}

/**
 * Said the moment a file lands. Deliberately flat: the artifact is the reward,
 * and celebrating here would be celebrating an upload rather than the work.
 */
export function captured(kind: string): string {
  const word = KIND_WORD[kind] ?? 'Saved'
  return [`<b>${word} saved.</b>`, '', 'What was it for?'].join('\n')
}

export function attached(label: string | null): string {
  return label ? `Filed against <b>${esc(label)}</b>.` : 'Filed under today.'
}

/**
 * The proof gate. It refuses and then says exactly what clears it — a refusal
 * with no route forward is just a wall.
 */
export function needsProof(label: string): string {
  return [
    `<b>${esc(label)}</b> needs something attached first.`,
    '',
    'Send the video, a photo of the page, or a screenshot — then tick it. This is '
    + 'the one habit that is worth nothing as a tick and everything as a record.',
  ].join('\n')
}

/**
 * Duolingo's one transferable insight: forgiveness that has to be claimed never
 * reaches the person who needed it, because someone who missed a day is not
 * opening the app. So the cover is applied silently at the time, and reported
 * afterwards — here, at the week close, when it is news rather than pressure.
 */
export function covered(labels: string[]): string | null {
  if (!labels.length) return null
  const list = labels.map((l) => esc(l)).join(', ')
  return labels.length === 1
    ? `One miss was covered this week: <b>${list}</b>. Nothing lost.`
    : `Misses covered this week: <b>${list}</b>. Nothing lost.`
}

/** /proof — choose the task before sending the file. */
export const pickTask = [
  '<b>What are you filing proof for?</b>',
  '',
  'Pick one, then send the photo, video or screenshot. It lands attached.',
].join('\n')

export function armed(label: string): string {
  return [
    `<b>${esc(label)}</b> — send it now.`,
    '',
    'Photo, video, voice note or file. The next thing you send gets attached to this.',
  ].join('\n')
}

export function attachedTo(kind: string, label: string): string {
  const word = (KIND_WORD[kind] ?? 'File').toLowerCase()
  return `Filed that ${word} against <b>${esc(label)}</b>.`
}

/** /journal — what has been filed today, without opening the site. */
export function journalToday(
  items: { kind: string; caption: string | null; habitId: string | null }[],
  day: string,
): string {
  if (!items.length) {
    return [
      `<b>Nothing filed for ${esc(prettyDay(day))}.</b>`,
      '',
      'Send a photo, video or voice note and it lands here. /proof picks the task first.',
    ].join('\n')
  }
  const lines = items.map((i) => {
    const word = (KIND_WORD[i.kind] ?? 'Entry')
    const tail = i.caption ? ` — ${esc(i.caption.slice(0, 60))}${i.caption.length > 60 ? '…' : ''}` : ''
    const tag = i.habitId ? ` <i>[${esc(i.habitId)}]</i>` : ''
    return `· ${word}${tag}${tail}`
  })
  return [
    `<b>${esc(prettyDay(day))}</b> — ${items.length} filed`,
    '',
    ...lines,
    '',
    'daily.ranax.co → Journal for the full month.',
  ].join('\n')
}

// ----------------------------------------------------------- making a task

export const newTaskName = [
  '<b>New task.</b> What is it called?',
  '',
  'Short and concrete — the words you would use to tell someone what you did.',
].join('\n')

const cancelRow: Button[] = [{ text: 'Cancel', data: 'nt:cancel' }]

export function newTaskSchedule(label: string) {
  return {
    text: `<b>${esc(label)}</b>\n\nHow often?`,
    rows: [
      [{ text: 'Every day', data: 'nt:sched:daily' }],
      [{ text: 'Weekdays', data: 'nt:sched:weekdays' },
       { text: 'Weekends', data: 'nt:sched:weekends' }],
      [{ text: 'Mon', data: 'nt:sched:mon' }, { text: 'Tue', data: 'nt:sched:tue' },
       { text: 'Wed', data: 'nt:sched:wed' }, { text: 'Thu', data: 'nt:sched:thu' }],
      [{ text: 'Fri', data: 'nt:sched:fri' }, { text: 'Sat', data: 'nt:sched:sat' },
       { text: 'Sun', data: 'nt:sched:sun' }],
      cancelRow,
    ] as Button[][],
  }
}

/**
 * Points are the difficulty weight, not a score. Flat scoring across habits
 * means the easy ones get farmed and the total stops meaning anything, so the
 * question asked here is how hard it is on a bad day.
 */
export function newTaskPoints(label: string) {
  return {
    text: `<b>${esc(label)}</b>\n\nHow hard is it on a bad day?`,
    rows: [
      [{ text: '1 · trivial', data: 'nt:pts:1' },
       { text: '2 · easy', data: 'nt:pts:2' },
       { text: '3 · real', data: 'nt:pts:3' }],
      [{ text: '4 · hard', data: 'nt:pts:4' },
       { text: '5 · very hard', data: 'nt:pts:5' },
       { text: '6 · the worst', data: 'nt:pts:6' }],
      cancelRow,
    ] as Button[][],
  }
}

export function newTaskSlot(label: string) {
  return {
    text: `<b>${esc(label)}</b>\n\nWhich push should mention it first?`,
    rows: [
      [{ text: 'Morning · 09:15', data: 'nt:slot:morning' }],
      [{ text: 'Before lunch · 12:15', data: 'nt:slot:lunch' }],
      [{ text: 'After lunch · 13:20', data: 'nt:slot:midday' }],
      [{ text: 'Evening · 21:00', data: 'nt:slot:draw' }],
      [{ text: 'Wrap-up · 00:20', data: 'nt:slot:wrap' }],
      cancelRow,
    ] as Button[][],
  }
}

export function newTaskProof(label: string) {
  return {
    text: [
      `<b>${esc(label)}</b>`,
      '',
      'Require proof? If yes, it cannot be ticked until you attach a photo, '
      + 'video or screenshot to it. Worth it for anything easy to claim and hard to verify.',
    ].join('\n'),
    rows: [
      [{ text: 'No', data: 'nt:proof:0' }, { text: 'Yes, require proof', data: 'nt:proof:1' }],
      cancelRow,
    ] as Button[][],
  }
}

export function newTaskDone(label: string, when: string, points: number, proof: boolean): string {
  return [
    `<b>${esc(label)}</b> — added.`,
    '',
    `${esc(when)} · ${points} ${points === 1 ? 'point' : 'points'}${proof ? ' · proof required' : ''}`,
    '',
    'Live from today. /habits to pause it, /today to see it.',
  ].join('\n')
}

/**
 * The plan, as data. Editing this file and re-running the seed is how you
 * change habits — nothing else reads a hardcoded list.
 */

/**
 * The daily pushes, and the local time each one fires.
 *
 * A habit's `slot` decides which push is the first to mention it; the wrap-up
 * always lists whatever is still unticked, so nothing can fall through.
 *
 * These are DISPLAY ONLY. The real times are whatever the external scheduler
 * hits /api/cron/tick at, and the keys are baked into those URLs: rename one
 * and that job starts getting 400s. `draw` kept its name from the old drawing
 * block; it is the evening training push now.
 *
 * Wake is fixed at 08:30 and the phone sleeps outside the bedroom, so the
 * morning push is the first thing on the phone, not an alarm.
 */
export const SLOTS = {
  morning: '09:10',  // the day's list, the block, tonight's lights-out time
  lunch:   '12:15',  // silent unless something is slotted here
  midday:  '13:20',  // strength + HIIT, Tue and Thu
  draw:    '21:00',  // the evening session: boxing, the run, wraps on
  wrap:    '00:20',  // three lines, the mood number, lights out, anything open
} as const

export type Slot = keyof typeof SLOTS

export type Habit = {
  id: string
  phase: 1 | 2 | 3 | 4
  /** Display time. Also decides which push mentions it first. */
  time: string
  slot: Slot
  label: string
  sub: string
  points: number
  spine: boolean
  /**
   * Scored once per week rather than once per day. A weekly habit still needs
   * `days`: that is the day it becomes AVAILABLE in the week's denominator, so
   * a Saturday habit does not drag Tuesday's percentage down.
   */
  weekly?: boolean
  /** 0 = Sun … 6 = Sat. Omit for every day. */
  days?: number[]
  /**
   * Cannot be ticked until something is attached to it in the journal.
   *
   * For the talk this is the difference between a record and a claim. It is the
   * habit most easily reduced to a tick — nobody sees the video, and "I mostly
   * did it" is always available — and it is also the one whose artifacts are
   * worth the most in six months, when the question is whether the speaking
   * actually changed. Proof is what stops it decaying into a checkbox.
   */
  needsProof?: boolean
}

/**
 * The plan since 21 Dec 2026: boxing, aimed at Gujarat's Khel Mahakumbh.
 *
 * Every habit sits in tier 1. The tier gate further down still runs, but
 * nothing waits behind it, so it has nothing to hold back. The training
 * calendar lives in BLOCKS instead, because a tournament does not move when a
 * week goes badly.
 *
 * The August plan (first hour, drawing, the social ladder, calling home) is
 * deactivated by the seed, not deleted: its check-ins are history and XP never
 * resets. It had thirteen daily habits and earned 15 points in sixteen weeks.
 * This one is deliberately short.
 *
 * Two promises carry it, and both are spine habits:
 *   1. Wraps on: at least the minimum on every training day, never two misses
 *      running. Sunday is rest and rest counts, so it is not scheduled.
 *   2. The clock: phone out of the bedroom, lights out on the LIGHTS_OUT
 *      ladder, up at 08:30.
 *
 * `time` and `sub` may carry {lights} and {skill}; plan.ts fills them in per
 * day at read time. `label` and `points` never do, because the halve flow
 * rewrites those in the database.
 */
export const HABITS: Habit[] = [
  { id: 'wake',     phase: 1, time: '8:30',     slot: 'morning', points: 4, spine: true,
    label: 'Up at 8:30',            sub: 'The phone slept outside the bedroom. Feet on the floor inside a minute.' },
  { id: 'read',     phase: 1, time: 'Any',      slot: 'morning', points: 3, spine: false,
    label: 'Read, 15 minutes',      sub: 'Paper book. Phone in another room.' },
  { id: 'strength', phase: 1, time: '12:30',    slot: 'midday',  points: 5, spine: true,
    days: [2, 4],
    label: 'Strength + HIIT',       sub: 'Tue: Strength A. Thu: Strength B. Chin-ups for the biceps, then the HIIT finisher.' },
  { id: 'wraps',    phase: 1, time: 'Mon–Sat',  slot: 'draw',    points: 4, spine: true,
    days: [1, 2, 3, 4, 5, 6],
    label: 'Wraps on',              sub: 'The promise. At least 2 min skipping and 2 rounds of shadowboxing. A full session counts.' },
  { id: 'box',      phase: 1, time: '8:00 pm',  slot: 'draw',    points: 6, spine: true,
    days: [1, 3, 5],
    label: 'Boxing session',        sub: 'Skill: {skill}. Bag at half power, 3 rounds max, until the gloves come. Mon/Fri finish with arms, Wed with abs.' },
  { id: 'run',      phase: 1, time: 'Sat',      slot: 'draw',    points: 5, spine: true,
    days: [6],
    label: 'Riverfront run + abs',  sub: 'Sabarmati Riverfront, on the watch. Run-walk is fine. Abs after.' },
  { id: 'log',      phase: 1, time: '12:30',    slot: 'wrap',    points: 2, spine: false,
    label: 'Three lines',           sub: 'What happened. What you felt, and where. One thing tomorrow.' },
  { id: 'lights',   phase: 1, time: '{lights}', slot: 'wrap',    points: 5, spine: true,
    label: 'Lights out, phone outside', sub: 'By {lights} this week. Phone goes outside the bedroom first; ticking this is the last thing you do on it.' },

  // ---- Weekly ----------------------------------------------------------
  { id: 'film',     phase: 1, time: 'Fri',      slot: 'draw',    points: 3, spine: false,
    weekly: true, days: [5], needsProof: true,
    label: 'Film one round',        sub: 'Phone on a stand, side-on, whole body in frame. Send it here as proof, and keep the file on the PC for the form review.' },
  { id: 'talk',     phase: 1, time: 'Sat',      slot: 'morning', points: 6, spine: false,
    weekly: true, days: [6], needsProof: true,
    label: 'The Saturday talk',     sub: '10 min reading, 5 min writing by hand, then say it to camera.' },
  { id: 'checkin',  phase: 1, time: 'Sun',      slot: 'morning', points: 3, spine: false,
    weekly: true, days: [0],
    label: 'Sunday check-in',       sub: "Weigh in, waist, and the watch's week (sleep, resting HR) into the sheet. Then the check-in with Claude." },
]

// -------------------------------------------------------- the first hour

/**
 * The morning block has a declared mode, chosen at the morning push and logged.
 * A fixed rota gets resented by week two; free choice at 09:15 while depleted
 * defaults to whichever mode is easiest. Declaring it costs one tap and makes
 * the distribution visible at the end of the week.
 */
export type Mode = { id: string; label: string; prompt: string }

export const MODES: Mode[] = [
  { id: 'write', label: '✍ Writing',
    prompt: 'A page of prose. Not a journal entry, not documentation — a page about anything, written to be read by nobody. Longhand or typed, your call.' },
  { id: 'learn', label: '📖 Learning',
    prompt: 'One thing you do not know, followed far enough to explain it. Not the Saturday topic — pick this one yourself.' },
  { id: 'project', label: '🔧 Project',
    prompt: 'The personal project. No deadline, no user, no architecture document — if it has invariants it is work, and work does not get this hour.' },
]

/**
 * Personal-project mornings are capped. The failure mode is specific and
 * predictable: "personal project" becomes work with a different repo name,
 * done for free, at 09:15, and it eats the block whole.
 */
export const PROJECT_MODE_CAP = 2

// ----------------------------------------------------- the Saturday talk

/**
 * Three stages, and the order is the whole design:
 *   read (screen on)  →  write (screen off, from memory)  →  speak (from notes)
 *
 * Stage 2 is the one that does the work. Transcribing while reading feels
 * productive and trains nothing; reconstructing from memory is the recall test.
 *
 * Rules that live in the message rather than in code, because nothing can
 * enforce them and nothing needs to: no AI, at any stage. Websites are fine.
 * The struggle is the point — it is the exact thing that got automated out of
 * the rest of the week.
 */
export const TALK = {
  readMinutes: 10,
  writeMinutes: 5,
  speakMinutes: 2,
  notebook: 'the topic notebook — dated, in order, nothing torn out',
} as const

/**
 * The topic pool. A topic is used once and then never again until the pool is
 * exhausted, and there are no re-rolls — the failure mode is rolling until you
 * land on something adjacent to what you already know, at which point the whole
 * habit becomes a comfort exercise.
 */
export const TOPICS: Record<string, string[]> = {
  space: [
    'Why Venus spins backwards',
    'What a pulsar actually is',
    'Why we have never been back to the Moon',
    'How the Voyager probes still phone home',
    'What happens at the edge of the heliosphere',
    'Why Saturn has rings and Jupiter barely does',
    'The Fermi paradox, and the best objection to it',
    'How a gravity assist steals speed from a planet',
    'What dark matter evidence actually looks like',
    'Why Mars lost its atmosphere',
  ],
  bodies: [
    'What actually happens during an orgasm',
    'Why the clitoris was left out of anatomy textbooks until recently',
    'How hormonal contraception works, mechanically',
    'Why human sperm competition is unusual among primates',
    'What the refractory period is for',
    'How HIV became survivable',
    'Why menstrual cycles synchronise, or do not',
    'The history of the vibrator as a medical device',
    'What intersex means biologically',
    'Why humans are among the few animals that have sex for pleasure',
  ],
  food: [
    'Why bread needs gluten and cake does not',
    'What umami is, chemically',
    'How fish sauce is made and why it is not rotten',
    'Why Maillard browning is not caramelisation',
    'The economics of the global banana monoculture',
    'How coffee decaffeination works',
    'Why Indian food uses asafoetida',
    'What ageing does to beef',
    'How MSG got its reputation and whether it deserved it',
    'Why fermentation preserves instead of spoiling',
  ],
  history: [
    'How the Bengal famine of 1943 happened',
    'What the Bronze Age collapse was',
    'Why the Ottoman Empire declined so slowly',
    'The Partition of India in the words of people who walked it',
    'How Genghis Khan organised an army',
    'What the Haitian Revolution changed',
    'Why the Roman concrete recipe was lost',
    'The Great Emu War',
    'How the Silk Road actually functioned as a trade network',
    'What happened at Jallianwala Bagh and what followed',
  ],
  money: [
    'What a central bank actually does when it prints money',
    'How index funds took over investing',
    'Why hyperinflation ends the way it does',
    'What happened in 2008, in one clean explanation',
    'How insurance companies price risk',
    'Why the Indian rupee is not fully convertible',
    'What short selling is and why it is legal',
    'How UPI made India cashless faster than anyone predicted',
    'What a sovereign default looks like from inside the country',
    'Why gold, of all things',
  ],
  mind: [
    'What actually happens when you form a memory',
    'Why sleep deprivation looks like depression',
    'How EMDR is supposed to work, and the case against it',
    'What the replication crisis broke in psychology',
    'Why grief has physical symptoms',
    'How anaesthesia turns consciousness off',
    'What alexithymia is',
    'Why habits form in the basal ganglia and not the cortex',
    'The Stanford prison experiment, and why it fell apart',
    'What burnout does to the body, measurably',
  ],
  earth: [
    'How plate tectonics was proven',
    'Why the Sahara was green 8,000 years ago',
    'What causes the Indian monsoon',
    'How lightning actually forms',
    'Why the ocean has layers that do not mix',
    'What happened at Lake Nyos in 1986',
    'How a river changes course, and what that did to Bihar',
    'Why deserts form where they do',
    'What the Great Oxygenation Event was',
    'How groundwater depletion is measured from orbit',
  ],
  life: [
    'How octopus cognition works without a central brain',
    'Why trees share nutrients through fungal networks',
    'What tardigrades survive and how',
    'How migratory birds navigate',
    'Why cancer is many diseases and not one',
    'What CRISPR actually cuts',
    'How antibiotics stopped working',
    'Why mitochondria have their own DNA',
    'What eusociality is and how it evolved separately',
    'How viruses shaped the human genome',
  ],
  art: [
    'What perspective did to European painting',
    'Why Japanese woodblock printing changed Impressionism',
    'How pigments were made before synthetics',
    'What the Bauhaus was actually arguing for',
    'Why Indian miniature painting has no vanishing point',
    'How comics developed a grammar of panels',
    'What makes a typeface readable',
    'Why brutalism is hated and defended',
    'How animation cel work was done before computers',
    'What Warli painting is, and who paints it now',
  ],
  music: [
    'Why the octave sounds like the same note',
    'What a raga is, structurally',
    'How auto-tune works and what it replaced',
    'Why the blues scale sounds sad',
    'What equal temperament gave up',
    'How the 808 drum machine changed popular music',
    'Why some people cannot hold a tune',
    'What a sampler did to copyright law',
    'How Gregorian chant was notated before staves',
    'Why bass frequencies travel further',
  ],
  language: [
    'How writing was invented, more than once',
    'Why English spelling is broken',
    'What happened to Sanskrit as a spoken language',
    'How sign languages develop grammar independently',
    'Why some languages have no words for numbers',
    'What Devanagari inherited from Brahmi',
    'How a creole forms',
    'Why Basque is related to nothing',
    'What linguistic tone actually is',
    'How Hindi and Urdu split',
  ],
  law: [
    'What habeas corpus protects',
    'How the Indian Constitution was drafted, and by whom',
    'Why jury trials were abolished in India',
    'What the right to repair fight is about',
    'How extradition treaties work',
    'What a patent troll does',
    'Why defamation law differs so much between countries',
    'How the Nuremberg trials invented a category of crime',
    'What the Aadhaar judgment actually decided',
    'How international waters are governed',
  ],
  physics: [
    'What entropy really means, without the metaphors',
    'Why nothing can go faster than light',
    'How a transistor switches',
    'What superconductivity is for',
    'Why quantum tunnelling lets the Sun burn',
    'How MRI machines see inside you',
    'What the double-slit experiment shows and does not show',
    'Why glass is not a liquid',
    'How lasers produce one colour',
    'What the second law has to do with time',
  ],
  people: [
    'Srinivasa Ramanujan, and what he did without proofs',
    'Ada Lovelace and the first program',
    'Hedy Lamarr and frequency hopping',
    'B. R. Ambedkar as an economist',
    'Ignaz Semmelweis and why nobody believed him',
    'Grace Hopper and the case for compilers',
    'Mary Anning and the fossils she was not credited for',
    'Fritz Haber, who fed and gassed the world',
    'Savitribai Phule and the first schools',
    'Norman Borlaug and the Green Revolution in Punjab',
  ],
  world: [
    'Why Singapore is not a democracy in the usual sense',
    'What the Belt and Road actually built',
    'How Petrozavodsk ended up where it is, and who founded it',
    'Why Bihar was the richest region in ancient India',
    'What happened to the Aral Sea',
    'How Dubai works, economically',
    'Why Switzerland has so many referendums',
    'What sanctions do to an ordinary household',
    'How Ahmedabad grew around its mills',
    'Why the Russian Far East is nearly empty',
  ],
}

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)

export type Topic = { id: string; domain: string; text: string }

export const ALL_TOPICS: Topic[] = Object.entries(TOPICS).flatMap(([domain, list]) =>
  list.map((text) => ({ id: slugify(text), domain, text })))

// ------------------------------------------------------- the social ladder

/**
 * `rung` used to read "Current rung on the ladder" with no ladder anywhere in
 * the repo — the highest-friction habit in the plan pointing at a document that
 * did not exist. Rung 1 is deliberately small enough to be embarrassing; that
 * is what makes it happen.
 *
 * Three clears move you up. Two misses move you down one. The bot tracks it.
 */
export const LADDER: string[] = [
  'Order at a counter instead of on an app. Say the order out loud.',
  'Ask one shop person one real question — what they recommend, and why.',
  'Sit in a café for thirty minutes. No laptop, no earphones. Just sit.',
  'Small talk with one stranger: the barista, the guard, the man at the stall. Two exchanges minimum.',
  'Say one unprompted thing in a work call that is not about the work.',
  'Go to a public thing alone — a screening, a talk, a gig, a match.',
  'Have one conversation with someone new that lasts past the first exit ramp.',
  'Make a plan with someone who is not Madhav, Vatsal, Kunal, or your brother — and keep it.',
]

export const LADDER_UP_AFTER = 3
export const LADDER_DOWN_AFTER = 2

// --------------------------------------------------------------- rewards

/**
 * The shelf only holds things you would otherwise defer indefinitely.
 *
 * An earlier version listed "one evening, zero rules" and "order whatever you
 * want" — both of which you can simply take, which teaches the points are
 * decoration. If a reward is available without the points, it is not a reward.
 *
 * Safety kit is never on the shelf. Bag gloves, the mouthguard, headgear, a
 * groin guard and the medical check get bought when the plan needs them, not
 * when the points allow. Priced against ~167 points a week (~134 at 80%), so
 * the rope lands inside Restart and the shorts around its end.
 */
export const REWARDS = [
  { id: 'rope',    cost: 250,  name: 'A proper speed rope',          note: 'Bearings and a steel cable. The one that whips, not the one that flops.' },
  { id: 'shorts',  cost: 500,  name: 'Fight shorts in your colours', note: 'For bout day. You wear what you earned.' },
  { id: 'game',    cost: 900,  name: 'A game you have been eyeing',  note: 'Full price, no waiting for a sale.' },
  { id: 'shoes',   cost: 1100, name: 'Boxing shoes',                 note: 'Real ones, for the pivots. Not needed to start, which is why they are up here.' },
  { id: 'dayoff',  cost: 1200, name: 'A whole day off',              note: 'No office, no obligations, phone on silent. Claim it and then actually take it.' },
  { id: 'weekend', cost: 2000, name: 'Weekend out of Ahmedabad',     note: 'Two nights somewhere new.' },
  { id: 'visit',   cost: 6000, name: 'The flight to Petrozavodsk',   note: 'The big one. Delete this line if it is the wrong big one.' },
]

// --------------------------------------------------------------- the road

/**
 * The road to Khel Mahakumbh, by the calendar.
 *
 * Separate from the tier gate on purpose. Tiers unlock habits and are earned a
 * week at a time; blocks are training periods months long, fixed to a
 * tournament that will not wait for a good week. Nothing here is stored:
 * plan.ts reads it as a pure function of the date.
 */
export type Block = { id: string; name: string; from: string; to: string | null; focus: string }

export const BLOCKS: Block[] = [
  { id: 'restart',    name: 'Restart',    from: '2026-12-21', to: '2027-01-17',
    focus: 'Four weeks to get the habit back: the two promises, the basics, and a burst of conditioning.' },
  { id: 'foundation', name: 'Foundation', from: '2027-01-18', to: '2027-04-11',
    focus: 'Gloves on. Technique and a fitness base, with full bag rounds.' },
  { id: 'build',      name: 'Build',      from: '2027-04-12', to: '2027-07-25',
    focus: 'Supervised sparring starts: drop-in sessions, about two a month.' },
  { id: 'prep',       name: 'Fight prep', from: '2027-07-26', to: '2027-10-31',
    focus: 'Register. Pick the weight class at natural weight, no cut. Practice bouts.' },
  { id: 'compete',    name: 'Compete',    from: '2027-11-01', to: null,
    focus: 'Khel Mahakumbh. Bouts are expected between Dec 2027 and Mar 2028.' },
]

/** One skill block a week through Restart. After that it is set at a check-in. */
export const SKILL_WEEKS: { from: string; to: string; skill: string }[] = [
  { from: '2026-12-21', to: '2026-12-27', skill: 'stance, guard, footwork and the jab' },
  { from: '2026-12-28', to: '2027-01-03', skill: 'the cross, jab-cross and the back-foot pivot' },
  { from: '2027-01-04', to: '2027-01-10', skill: 'the lead hook and slips' },
  { from: '2027-01-11', to: '2027-01-17', skill: 'uppercuts and rolls' },
]

/**
 * Lights out moves 30 minutes earlier each week while wake stays at 08:30.
 * Read as "from this day on", so the last rung holds. 01:00 gives seven and a
 * half hours; the first rungs give less, which is why it is a ladder.
 */
export const LIGHTS_OUT: { from: string; at: string }[] = [
  { from: '2026-12-21', at: '2:30' },
  { from: '2026-12-28', at: '2:00' },
  { from: '2027-01-04', at: '1:30' },
  { from: '2027-01-11', at: '1:00' },
]

/** Days that need a line of their own in the morning push. */
export const DAY_NOTES: { from: string; to: string; text: string }[] = [
  { from: '2027-01-16', to: '2027-01-16', text: 'Retest day: the 2 km run and the max tests, same order as the baseline. Fill the Tests tab.' },
  { from: '2027-01-17', to: '2027-01-17', text: 'Restart ends today. Final check-in: the baseline against day 28.' },
  { from: '2027-02-22', to: '2027-02-28', text: 'Wedding week. Twenty-minute sessions count as full ones; the promises still stand.' },
]

/**
 * The next edition's registration window is NOT published yet. This is the
 * 2026 pattern (registration reportedly opened 29 Aug) carried forward a year,
 * and everything that shows it says "est.". Replace it once the portal
 * (khelmahakumbh.gujarat.gov.in) announces the real date.
 */
export const KHEL = {
  registrationEst: '2027-08-29',
  /** How the estimate reads in prose. Keep the vagueness honest. */
  when: 'late Aug 2027',
  label: 'Khel Mahakumbh registration',
}

/**
 * The fallback phase clock: one week per phase. Used only to seed the stored
 * phase on first read — after that, progression is earned (see PHASE_GATE).
 *
 * Phases must never unlock EARLY on performance: "I had a great week so I'll
 * add five habits" is starting everything at once wearing a reward hat. Being
 * held BACK is the opposite move, and is what the gate below does.
 */
export function phaseForWeek(weekIndex: number): 1 | 2 | 3 | 4 {
  if (weekIndex < 1) return 1
  if (weekIndex < 2) return 2
  if (weekIndex < 3) return 3
  return 4
}

/** A week counts if you bank at least this share of the points available. */
export const WEEK_TARGET = 0.8

/**
 * The share needed to open the next phase. Deliberately BELOW WEEK_TARGET.
 *
 * At 80% the slack is 1.4 days of total collapse per week, in every phase:
 *
 *   phase 1  105 pts/wk   slack@80% = 21 (1.4 days)   slack@70% = 31 (2.1 days)
 *   phase 2  238 pts/wk   slack@80% = 47 (1.4 days)   slack@70% = 71 (2.1 days)
 *   phase 3  328 pts/wk   slack@80% = 65 (1.4 days)   slack@70% = 98 (2.1 days)
 *   phase 4  347 pts/wk   slack@80% = 69 (1.5 days)   slack@70% = 104 (2.3 days)
 *
 * Gating at 80% keys progression to a single wrecked weekend — which is, right
 * now, the most broken part of the week. Two lines doing two different jobs:
 * 80% is whether the week counted, 70% is whether the next phase opens.
 */
export const PHASE_GATE = 0.7

/**
 * Weeks in one phase before it opens regardless. The gate can hold you back
 * twice; it cannot strand you.
 *
 * Without this, the habits aimed at the actual complaint — the ladder, new
 * places, the talk, calling home — sit in phases 3 and 4 and become the least
 * reachable things in the plan. And a repeated phase means the same handful of
 * habits for a month, which is the monotony this is meant to break.
 */
export const PHASE_MAX_WEEKS = 3

/**
 * An under-target week locks the reward shelf for the following week.
 *
 * The phase hold is the consequence that bites immediately; this is the one
 * that starts mattering later, once the phases have all opened and there is
 * nothing left to withhold. Nothing here scolds — messages.ts forbids
 * expressing disappointment, and that rule stands. Costs, not shame.
 */
export const SHELF_LOCK_ON_MISS = true

/**
 * Consecutive under-target weeks before the bot offers to shrink the load.
 *
 * missedTwice() only sees a SPECIFIC habit missed on two consecutive days, so
 * it is blind to the likeliest failure here: fifteen habits, 65% every week,
 * scattered differently each time, no habit ever missed twice. The valve never
 * fires, nothing is ever offered, and the plan rots politely.
 */
export const WEEK_VALVE_AFTER = 2

/** XP needed per level. XP only ever goes up. */
export const XP_PER_LEVEL = 100

/** The website warns if no cron has fired in this long — see /api/state. */
export const STALE_TICK_HOURS = 26

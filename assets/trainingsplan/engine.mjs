const EQUIPMENT = ['bodyweight', 'dumbbells', 'band', 'gym'];
const LEVELS = ['beginner', 'experienced'];
const GOALS = ['muscle', 'strength', 'fitness'];
const MINUTES = [25, 35, 45, 60];
const WARMUP_SECONDS = 5 * 60;
const SETUP_SECONDS = 60;
const PLAN_ERROR = 'Für diese Kombination sind zu wenige passende Übungen verfügbar.';
const SLOT_ERROR = 'Diese Übung lässt sich in dieser Einheit nicht ersetzen.';

const PUSH = ['horizontalPush', 'verticalPush'];
const PULL = ['horizontalPull', 'verticalPull', 'delts', 'biceps'];
const ACCESSORIES = ['core', 'delts', 'biceps', 'triceps', 'calves'];
const PATTERNS = ['knee', 'hip', ...PUSH, 'horizontalPull', 'verticalPull', ...ACCESSORIES];

const fullBody = [
  {
    title: 'Full Body A',
    required: [['knee'], PUSH, PULL, ['hip']],
    optional: ['core', 'verticalPush', 'verticalPull', 'calves', 'knee'],
  },
  {
    title: 'Full Body B',
    required: [['hip'], PULL, PUSH, ['knee']],
    optional: ['core', 'calves', 'verticalPull', 'verticalPush', 'hip'],
  },
  {
    title: 'Full Body C',
    required: [['knee'], PUSH, PULL, ['hip']],
    optional: ['core', 'delts', 'verticalPush', 'verticalPull', 'calves'],
  },
];

const threeDays = [
  {
    title: 'Push',
    required: [PUSH, ['verticalPush', 'delts', 'triceps']],
    optional: ['delts', 'triceps', 'horizontalPush', 'verticalPush', 'core', 'horizontalPush'],
  },
  {
    title: 'Pull',
    required: [PULL],
    optional: ['verticalPull', 'horizontalPull', 'delts', 'biceps', 'horizontalPull', 'core'],
  },
  {
    title: 'Legs',
    required: [['knee'], ['hip']],
    optional: ['calves', 'core', 'knee', 'hip', 'calves'],
  },
];

const upperLower = [
  {
    title: 'Upper Body A',
    required: [PUSH, PULL],
    optional: ['verticalPush', 'verticalPull', 'horizontalPull', 'delts', 'triceps', 'biceps'],
  },
  {
    title: 'Lower Body A',
    required: [['knee'], ['hip']],
    optional: ['calves', 'core', 'knee', 'hip', 'calves'],
  },
  {
    title: 'Upper Body B',
    required: [
      ['verticalPush', 'horizontalPush'],
      ['verticalPull', 'horizontalPull', 'delts', 'biceps'],
    ],
    optional: ['horizontalPush', 'horizontalPull', 'delts', 'biceps', 'triceps', 'verticalPush'],
  },
  {
    title: 'Lower Body B',
    required: [['hip'], ['knee']],
    optional: ['core', 'calves', 'hip', 'knee', 'core'],
  },
];

const SPLITS = { full: fullBody, three: threeDays, four: upperLower };

const notes = [
  'Wähle für jede Übung eine Belastung, bei der du alle Sätze sauber und mit etwas Reserve abschliesst.',
  'Wenn die Sätze gut kontrollierbar waren, ergänze einzelne Wiederholungen oder halte etwas länger. Bleib im angegebenen Bereich.',
  'Wenn du den oberen Bereich in allen Sätzen sicher erreichst, steigere den Widerstand oder die Schwierigkeit leicht.',
  'Festige den erreichten Stand. Behalte die Belastung bei oder reduziere sie etwas, wenn du mehr Erholung brauchst.',
];

function dateAfter(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().split('T')[0];
}

function normalizeSettings(settings) {
  if (!settings || !Object.hasOwn(SPLITS, settings.split)) {
    throw new Error('Wähle eine Trainingsaufteilung.');
  }
  if (!EQUIPMENT.includes(settings.equipment)) throw new Error('Wähle deine Ausrüstung.');
  if (!LEVELS.includes(settings.level)) throw new Error('Wähle deine Trainingserfahrung.');
  if (!GOALS.includes(settings.goal)) throw new Error('Wähle dein Trainingsziel.');
  if (!MINUTES.includes(settings.minutes)) throw new Error('Wähle eine gültige Trainingsdauer in Minuten.');
  if (![1, 4].includes(settings.weeks)) throw new Error('Wähle eine oder vier Wochen.');

  const start = new Date(`${settings.start}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(settings.start) || !Number.isFinite(start.getTime()) ||
      dateAfter(start, 0) !== settings.start || dateAfter(start, settings.weeks * 7 - 1).length !== 10) {
    throw new Error('Wähle ein gültiges Datum für den Start.');
  }
  if (start.getUTCDay() !== 1) throw new Error('Der Trainingsplan startet an einem Montag.');

  const { days, split } = settings;
  if (!Array.isArray(days) || new Set(days).size !== days.length ||
      !Array.from(days).every((day) => Number.isInteger(day) && day >= 1 && day <= 7)) {
    throw new Error('Wähle unterschiedliche Wochentage als Trainingstage.');
  }
  if (split === 'full' && ![2, 3].includes(days.length)) {
    throw new Error('Wähle zwei oder drei Trainingstage für den Ganzkörperplan.');
  }
  if (split === 'three' && days.length !== 3) {
    throw new Error('Wähle drei Trainingstage für den 3er-Split.');
  }
  if (split === 'four' && days.length !== 4) {
    throw new Error('Wähle vier Trainingstage für den 4er-Split.');
  }
  return { ...settings, days: [...days].sort((left, right) => left - right) };
}

function catalogIndex(exercises) {
  if (!Array.isArray(exercises) || exercises.length === 0) {
    throw new Error('Der Übungskatalog ist leer oder fehlt.');
  }

  const index = new Map();
  for (const exercise of exercises) {
    if (!exercise || typeof exercise.id !== 'string' || exercise.id.length === 0 ||
        !PATTERNS.includes(exercise.pattern) || !Array.isArray(exercise.equipment) ||
        !exercise.equipment.some((item) => EQUIPMENT.includes(item)) ||
        !LEVELS.includes(exercise.level) || index.has(exercise.id)) {
      throw new Error('Der Übungskatalog enthält einen ungültigen oder doppelten Eintrag.');
    }
    index.set(exercise.id, exercise);
  }
  return index;
}

function compatible(exercise, settings) {
  return (exercise.level === 'beginner' || settings.level === 'experienced') &&
    (exercise.equipment.includes(settings.equipment) || exercise.equipment.includes('bodyweight'));
}

function choiceOrder(left, right, settings, usage) {
  const equipmentRank = (exercise) => Number(!exercise.equipment.includes(settings.equipment));
  const experienceRank = (exercise) => Number(exercise.level !== settings.level);
  return equipmentRank(left) - equipmentRank(right) ||
    (usage?.get(left.id) ?? 0) - (usage?.get(right.id) ?? 0) ||
    experienceRank(left) - experienceRank(right);
}

function repetitionRange(pattern, { goal, level }) {
  const accessory = ACCESSORIES.includes(pattern);
  if (goal === 'strength') {
    if (accessory) return [8, 12, 75];
    return level === 'experienced' ? [5, 8, 120] : [6, 10, 90];
  }
  if (goal === 'fitness') return accessory ? [12, 15, 45] : [10, 15, 60];
  return accessory ? [10, 15, 60] : [8, 12, 75];
}

function doseFor(exercise, settings) {
  const hold = exercise.dose === 'hold' || exercise.dose === 'holdEachSide';
  const perSide = exercise.dose === 'repsEachSide' || exercise.dose === 'holdEachSide';
  const [minimum, maximum, restSeconds] = hold
    ? [settings.level === 'experienced' ? 20 : 15, settings.level === 'experienced' ? 35 : 25,
      settings.goal === 'fitness' ? 45 : 60]
    : repetitionRange(exercise.pattern, settings);
  const workSeconds = hold ? maximum : Math.max(30, 3 * maximum);
  return {
    reps: `${minimum}–${maximum}${hold ? ' Sek.' : ''}${perSide ? ' pro Seite' : ''}`,
    restSeconds,
    workSeconds: perSide ? 2 * workSeconds + 8 : workSeconds,
  };
}

function toSlot(exercise, sets, settings) {
  const { reps, restSeconds } = doseFor(exercise, settings);
  return { id: exercise.id, sets, reps, restSeconds, pattern: exercise.pattern };
}

function workoutSeconds(slots, index, settings) {
  return slots.reduce((duration, slot) => {
    const exercise = index.get(slot.id) ?? slot;
    const { workSeconds } = doseFor(exercise, settings);
    return duration + SETUP_SECONDS + slot.sets * workSeconds + (slot.sets - 1) * slot.restSeconds;
  }, WARMUP_SECONDS);
}

function buildWorkout(template, compatibleExercises, index, settings, usage) {
  const slots = [];
  const budget = settings.minutes * 60;
  const choices = (pattern) => compatibleExercises
    .filter((exercise) => exercise.pattern === pattern && !slots.some(({ id }) => id === exercise.id))
    .sort((left, right) => choiceOrder(left, right, settings, usage));
  const fits = (candidate) => workoutSeconds(candidate, index, settings) <= budget;
  const hasSwap = (planned) => {
    const used = new Set(planned.map(({ id }) => id));
    return planned.some((slot) => compatibleExercises.some((candidate) =>
      isUnusedAlternative(slot, candidate, used) &&
      updatedWorkout(slot, candidate, { exercises: planned }, settings, index)));
  };

  for (const patterns of template.required) {
    const exercise = patterns.flatMap(choices)[0];
    if (!exercise) throw new Error(PLAN_ERROR);
    slots.push(toSlot(exercise, 1, settings));
  }

  if (!fits(slots)) throw new Error(PLAN_ERROR);
  const addSets = (maxSets) => {
    for (let target = 2; target <= maxSets; target += 1) {
      for (const slot of slots) {
        if (slot.sets >= target) continue;
        const preserveSwap = slots.length >= 3 && hasSwap(slots);
        slot.sets += 1;
        if (!fits(slots) || (preserveSwap && !hasSwap(slots))) slot.sets -= 1;
      }
    }
  };
  addSets(2);

  const maxExercises = MINUTES.indexOf(settings.minutes) + 4;
  for (const pattern of template.optional) {
    if (slots.length >= maxExercises) break;
    const variants = choices(pattern);
    // Optional work should leave a viable substitute once the workout has enough exercises.
    const preserveSwap = slots.length >= 3 && hasSwap(slots);
    const canAdd = (slot) => {
      const next = [...slots, slot];
      return fits(next) && (!preserveSwap || hasSwap(next));
    };
    const extraSlot = variants.map((exercise) => toSlot(exercise, 2, settings)).find(canAdd);
    const shortSlot = slots.length < 3
      ? variants.map((exercise) => toSlot(exercise, 1, settings)).find(canAdd)
      : undefined;
    if (extraSlot ?? shortSlot) slots.push(extraSlot ?? shortSlot);
  }

  if (slots.length < 3) throw new Error(PLAN_ERROR);
  const maxSets = settings.minutes < 35 ? 2 : settings.level === 'beginner' || settings.minutes < 45 ? 3 : 4;
  addSets(maxSets);
  for (const slot of slots) usage.set(slot.id, (usage.get(slot.id) ?? 0) + 1);

  return {
    title: template.title,
    estimatedMinutes: Math.ceil(workoutSeconds(slots, index, settings) / 60),
    exercises: slots,
  };
}

export function generatePlan(settings, exercises) {
  const selection = normalizeSettings(settings);
  const index = catalogIndex(exercises);
  const available = exercises.filter((exercise) => compatible(exercise, selection));
  const usage = new Map();
  const workouts = selection.days.map((_, position) =>
    buildWorkout(SPLITS[selection.split][position], available, index, selection, usage));

  return {
    settings: selection,
    weeks: Array.from({ length: selection.weeks }, (_, week) => {
      const start = dateAfter(selection.start, 7 * week);
      return {
        index: week + 1,
        start,
        note: notes[week],
        days: selection.days.map((weekday, day) => ({
          ...workouts[day],
          date: dateAfter(start, weekday - 1),
          weekday,
          exercises: workouts[day].exercises.map((slot) => ({ ...slot })),
        })),
      };
    }),
  };
}

function restoreWorkout(day, expected, settings, index) {
  if (day?.date !== expected.date || day.weekday !== expected.weekday ||
      typeof day.title !== 'string' || !Number.isInteger(day.estimatedMinutes) ||
      day.estimatedMinutes <= 0 || !Array.isArray(day.exercises) || day.exercises.length === 0) return null;

  const valid = day.exercises.every((slot) => {
    if (typeof slot?.id !== 'string' || !slot.id || !PATTERNS.includes(slot.pattern)) return false;
    const exercise = index.get(slot.id);
    return (!exercise || exercise.pattern === slot.pattern) && Number.isInteger(slot.sets) &&
      slot.sets > 0 && typeof slot.reps === 'string' &&
      Number.isInteger(slot.restSeconds) && slot.restSeconds >= 0;
  });
  if (!valid) return null;

  const remaining = day.exercises.filter(({ id }) => index.has(id));
  if (remaining.length === 0) return expected;
  const estimatedMinutes = remaining.length === day.exercises.length
    ? day.estimatedMinutes
    : Math.ceil(workoutSeconds(remaining, index, settings) / 60);
  return { ...day, title: expected.title, exercises: remaining, estimatedMinutes };
}

export function restoreSavedPlan(candidate, exercises) {
  if (!Array.isArray(candidate?.weeks)) return null;
  const baseline = generatePlan(candidate.settings, exercises);
  if (candidate.weeks.length !== baseline.weeks.length) return null;

  const index = catalogIndex(exercises);
  const weeks = [];
  for (const [weekIndex, week] of candidate.weeks.entries()) {
    const expected = baseline.weeks[weekIndex];
    if (week?.index !== expected.index || week.start !== expected.start ||
        typeof week.note !== 'string' || !Array.isArray(week.days) ||
        week.days.length !== expected.days.length) return null;

    const days = week.days.map((day, dayIndex) =>
      restoreWorkout(day, expected.days[dayIndex], baseline.settings, index));
    if (days.includes(null)) return null;
    weeks.push({ ...week, days });
  }
  return { settings: baseline.settings, weeks };
}

function updatedWorkout(slot, candidate, day, settings, index) {
  for (let sets = slot.sets; sets >= 1; sets -= 1) {
    const nextSlot = toSlot(candidate, sets, settings);
    const exercises = day.exercises.map((entry) => entry.id === slot.id ? nextSlot : entry);
    const estimatedMinutes = Math.ceil(workoutSeconds(exercises, index, settings) / 60);
    if (estimatedMinutes <= settings.minutes) return { ...day, exercises, estimatedMinutes };
  }
  return null;
}

function isUnusedAlternative(slot, candidate, used) {
  return candidate.pattern === slot.pattern && !used.has(candidate.id);
}

export function eligibleReplacements(slot, day, settings, exercises) {
  if (!slot || !Array.isArray(day?.exercises) || !settings) return [];
  const used = new Set(day.exercises.map(({ id }) => id));
  if (!used.has(slot.id)) return [];

  const index = catalogIndex(exercises);
  return exercises
    .filter((candidate) => isUnusedAlternative(slot, candidate, used) &&
      compatible(candidate, settings) && updatedWorkout(slot, candidate, day, settings, index))
    .sort((left, right) => choiceOrder(left, right, settings));
}

export function replaceExercise(slot, replacement, day, settings, exercises) {
  const candidate = eligibleReplacements(slot, day, settings, exercises)
    .find(({ id }) => id === replacement?.id);
  if (!candidate) throw new Error(SLOT_ERROR);
  return updatedWorkout(slot, candidate, day, settings, catalogIndex(exercises));
}

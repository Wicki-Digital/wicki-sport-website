import assert from 'node:assert/strict';
import test from 'node:test';
import { exercises as realCatalog } from '../assets/trainingsplan/catalog.mjs';
import { eligibleReplacements, generatePlan, replaceExercise, restoreSavedPlan } from '../assets/trainingsplan/engine.mjs';

const patterns = [
  'knee', 'hip', 'horizontalPush', 'verticalPush', 'horizontalPull',
  'verticalPull', 'core', 'delts', 'biceps', 'triceps', 'calves',
];
const equipmentOptions = ['bodyweight', 'dumbbells', 'band', 'gym'];
const exercise = (id, pattern, equipment, level = 'beginner', dose) => ({
  id, title: id, pattern, equipment: [equipment], level, dose,
  instructions: 'Kontrolliert ausführen.', youtubeId: null,
});
const catalog = equipmentOptions.flatMap((equipment) =>
  patterns
    .filter((pattern) => pattern !== 'verticalPull' || equipment === 'gym')
    .map((pattern) => exercise(
      `${equipment}-${pattern}`, pattern, equipment, 'beginner',
      pattern === 'core' ? 'hold' : pattern === 'hip' ? 'repsEachSide' : undefined,
    )),
);
const base = {
  split: 'full', days: [6, 2], start: '2026-12-28', weeks: 4,
  equipment: 'bodyweight', level: 'beginner', goal: 'muscle', minutes: 25,
};

test('retains the selected weekdays and advances dates across the year', () => {
  const { settings, weeks } = generatePlan(base, catalog);
  assert.deepEqual(base.days, [6, 2]);
  assert.deepEqual(settings.days, [2, 6]);
  assert.deepEqual(weeks.map(({ index, start, days }) => ({
    index, start, dates: days.map(({ date, weekday }) => [date, weekday]),
  })), [
    { index: 1, start: '2026-12-28', dates: [['2026-12-29', 2], ['2027-01-02', 6]] },
    { index: 2, start: '2027-01-04', dates: [['2027-01-05', 2], ['2027-01-09', 6]] },
    { index: 3, start: '2027-01-11', dates: [['2027-01-12', 2], ['2027-01-16', 6]] },
    { index: 4, start: '2027-01-18', dates: [['2027-01-19', 2], ['2027-01-23', 6]] },
  ]);
});

test('training sessions use English titles for every split', () => {
  const schedules = [
    ['full', [1, 3, 5], ['Full Body A', 'Full Body B', 'Full Body C']],
    ['three', [1, 3, 5], ['Push', 'Pull', 'Legs']],
    ['four', [1, 2, 4, 6], ['Upper Body A', 'Lower Body A', 'Upper Body B', 'Lower Body B']],
  ];
  for (const [split, days, expectedTitles] of schedules) {
    const { weeks } = generatePlan({ ...base, split, days }, catalog);
    for (const week of weeks) {
      assert.deepEqual(week.days.map(({ title }) => title), expectedTitles);
    }
  }
});

test('four-week progression keeps exercises stable and provides distinct weekly guidance', () => {
  const { weeks } = generatePlan(base, catalog);
  const firstWeek = weeks[0].days.map(({ exercises }) => exercises.map(({ id }) => id));
  assert.equal(new Set(weeks.map(({ note }) => note)).size, 4);
  for (const week of weeks) {
    assert.ok(week.note.length > 20);
    assert.deepEqual(week.days.map(({ exercises }) => exercises.map(({ id }) => id)), firstWeek);
  }
  weeks[0].days[0].exercises[0].id = 'replacement';
  assert.equal(weeks[1].days[0].exercises[0].id, firstWeek[0][0]);
});

test('each short full-body session covers the four primary patterns', () => {
  const { weeks } = generatePlan(base, catalog);
  for (const { exercises } of weeks[0].days) {
    const scheduled = new Set(exercises.map(({ pattern }) => pattern));
    for (const pattern of ['knee', 'hip', 'horizontalPush', 'horizontalPull']) {
      assert.ok(scheduled.has(pattern), `Missing ${pattern}`);
    }
  }
});

test('every split, level, goal and equipment can fill all supported time budgets', () => {
  const schedules = [
    ['full', [1, 4]], ['full', [1, 3, 5]], ['three', [1, 3, 5]], ['four', [1, 2, 4, 6]],
  ];
  const byId = new Map(catalog.map((item) => [item.id, item]));
  for (const [split, days] of schedules) {
    for (const equipment of equipmentOptions) {
      for (const level of ['beginner', 'experienced']) {
        for (const goal of ['muscle', 'strength', 'fitness']) {
          for (const minutes of [25, 35, 45, 60]) {
            const { weeks } = generatePlan({
              ...base, split, days, equipment, level, goal, minutes, weeks: 1,
            }, catalog);
            assert.equal(weeks.length, 1);
            assert.equal(weeks[0].days.length, days.length);
            for (const { estimatedMinutes, exercises } of weeks[0].days) {
              assert.ok(estimatedMinutes > 5 && estimatedMinutes <= minutes);
              assert.ok(exercises.length >= 3);
              assert.equal(new Set(exercises.map(({ id }) => id)).size, exercises.length);
              for (const { id, sets, reps, restSeconds } of exercises) {
                assert.ok(['bodyweight', equipment].includes(byId.get(id).equipment[0]));
                assert.ok(Number.isInteger(sets) && sets >= 1);
                assert.ok(reps.length && restSeconds >= 45);
              }
            }
          }
        }
      }
    }
  }
});

test('prefers the selected equipment and guards beginner-specific exercise suitability', () => {
  const experiencedOnly = exercise('gym-confident-knee', 'knee', 'gym', 'experienced');
  const settings = { ...base, equipment: 'gym', level: 'beginner' };
  const { weeks } = generatePlan(settings, [experiencedOnly, ...catalog]);
  const day = weeks[0].days[0];
  assert.ok(day.exercises.some(({ id }) => id === 'gym-knee'));
  assert.ok(day.exercises.every(({ id }) => id !== experiencedOnly.id));
});

test('changes the prescribed dose and rest for different goals', () => {
  const firstKnee = (goal) => generatePlan({ ...base, goal }, catalog)
    .weeks[0].days[0].exercises.find(({ pattern }) => pattern === 'knee');
  assert.ok(firstKnee('strength').restSeconds > firstKnee('fitness').restSeconds);
  assert.notEqual(firstKnee('muscle').reps, firstKnee('fitness').reps);
});

test('offers replacements with the same pattern, suitable level and available equipment', () => {
  const settings = { ...base, equipment: 'band' };
  const slot = { id: 'band-knee', pattern: 'knee', sets: 2, reps: '8–12', restSeconds: 75 };
  const duplicate = { ...slot, id: 'already-in-day' };
  const otherExercises = [
    exercise('already-in-day', 'knee', 'band'),
    exercise('beginner-alt', 'knee', 'band'),
    exercise('bodyweight-alt', 'knee', 'bodyweight'),
    exercise('advanced-alt', 'knee', 'band', 'experienced'),
    exercise('unavailable-alt', 'knee', 'dumbbells'),
    exercise('different-pattern', 'hip', 'band'),
  ];
  const day = { exercises: [slot, duplicate] };
  const replacements = eligibleReplacements(slot, day, settings, [...otherExercises, ...catalog]);
  assert.deepEqual(new Set(replacements.map(({ id }) => id)),
    new Set(['beginner-alt', 'bodyweight-alt', 'bodyweight-knee']));
});

test('replacing an exercise adapts the dose and keeps the workout within the time budget', () => {
  const upgradedCatalog = [
    exercise('single-leg-knee', 'knee', 'bodyweight', 'beginner', 'repsEachSide'),
    ...catalog,
  ];
  const { weeks } = generatePlan(base, catalog);
  const day = weeks[0].days[0];
  const original = day.exercises.find(({ pattern }) => pattern === 'knee');
  const replacement = eligibleReplacements(original, day, base, upgradedCatalog)
    .find(({ id }) => id === 'single-leg-knee');
  assert.ok(replacement);
  const updatedDay = replaceExercise(original, replacement, day, base, upgradedCatalog);
  const changed = updatedDay.exercises.find(({ id }) => id === replacement.id);
  assert.match(changed.reps, /pro Seite/);
  assert.ok(changed.sets <= original.sets && changed.sets >= 1);
  assert.ok(updatedDay.estimatedMinutes >= day.estimatedMinutes);
  assert.ok(updatedDay.estimatedMinutes <= base.minutes);
  assert.ok(day.exercises.some(({ id }) => id === original.id));
});

test('rejects invalid calendar dates and training-day choices with clear messages', () => {
  const cases = [
    [{ ...base, start: '2027-02-29' }, /Datum|Start/],
    [{ ...base, start: '2026-12-29' }, /Montag/],
    [{ ...base, days: [1, 1] }, /Trainingstage/],
    [{ ...base, split: 'four', days: [1, 3, 5] }, /vier Trainingstage/],
    [{ ...base, days: [0, 4] }, /Trainingstage/],
    [{ ...base, equipment: 'treadmill' }, /Ausrüstung/],
    [{ ...base, minutes: 26 }, /Minuten|Trainingsdauer/],
    [{ ...base, weeks: 2 }, /Wochen|Woche/],
    [{ ...base, level: undefined }, /Trainingserfahrung/],
  ];
  for (const [settings, error] of cases) {
    assert.throws(() => generatePlan(settings, catalog), error);
  }
});

test('rejects missing catalog data and combinations missing required coverage', () => {
  assert.throws(() => generatePlan(base, undefined), /Übungskatalog/);
  assert.throws(() => generatePlan(base, [exercise('knee', 'knee', 'bodyweight')]),
    /passende Übungen|Trainingsplan erstellen/);
});


test('bodyweight push and pull workouts leave a catalog variant available for substitution', () => {
  for (const level of ['beginner', 'experienced']) {
    const settings = {
      ...base, split: 'three', days: [1, 3, 5], weeks: 1, minutes: 35, level,
    };
    const { weeks } = generatePlan(settings, realCatalog);
    for (const day of weeks[0].days.slice(0, 2)) {
      const alternative = day.exercises.find((slot) =>
        eligibleReplacements(slot, day, settings, realCatalog).length > 0);
      assert.ok(alternative, `No swap for ${day.title} (${level})`);
      assert.ok(day.exercises.length >= 3);
      assert.ok(day.estimatedMinutes <= settings.minutes);
    }
  }
});

test('the kneeling pike push-up is absent from the public catalog', () => {
  assert.ok(!realCatalog.some(({ id }) => id === 'bodyweight-kneeling-pike-push-up'));
});

test('restoring a saved plan drops the retired exercise and keeps the other entries', () => {
  const retired = exercise('bodyweight-kneeling-pike-push-up', 'verticalPush', 'bodyweight');
  const currentCatalog = realCatalog.filter(({ id }) => id !== retired.id);
  const legacyCatalog = [...currentCatalog, retired];
  const settings = { ...base, split: 'three', days: [1, 3, 5], weeks: 1, minutes: 45 };
  const stored = generatePlan(settings, legacyCatalog);
  const [push, ...otherDays] = stored.weeks[0].days;
  assert.ok(push.exercises.some(({ id }) => id === retired.id));
  const swapped = push.exercises.find((slot) => slot.id !== retired.id &&
    eligibleReplacements(slot, push, settings, legacyCatalog).length > 0);
  assert.ok(swapped);
  const [alternative] = eligibleReplacements(swapped, push, settings, legacyCatalog);
  const edited = replaceExercise(swapped, alternative, push, settings, legacyCatalog);
  stored.weeks[0].days[0] = { ...edited, title: 'Drücken' };

  const restored = restoreSavedPlan(stored, currentCatalog);
  const [restoredPush, ...restoredOtherDays] = restored.weeks[0].days;
  assert.equal(restoredPush.title, 'Push');
  assert.deepEqual(restoredPush.exercises, edited.exercises.filter(({ id }) => id !== retired.id));
  assert.ok(restoredPush.estimatedMinutes < edited.estimatedMinutes);
  assert.deepEqual(restoredOtherDays, otherDays);
});

import { exercises } from './catalog.mjs';
import { eligibleReplacements, generatePlan, replaceExercise } from './engine.mjs?v=20261212-2';

const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
const storageKey = 'wicki-sport-trainingsplan-v1';
const splits = {
  full: { label: 'Ganzkörper', help: 'Wähle zwei oder drei Trainingstage pro Woche.' },
  three: { label: '3er-Split', help: 'Ein 3er-Split braucht drei Trainingstage pro Woche.' },
  four: { label: '4er-Split', help: 'Ein 4er-Split braucht vier Trainingstage pro Woche.' },
};
const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const compactDate = new Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('de-CH', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});

const element = (id) => document.getElementById(id);
const form = element('planner-form');
const submit = form.querySelector('button[type="submit"]');
const result = element('planner-result');
const calendarDays = element('planner-calendar-days');
const calendarStatus = element('planner-calendar-status');
const saveStatus = element('planner-save-status');
const previous = element('planner-previous');
const next = element('planner-next');
const forget = element('planner-forget');
const error = element('planner-error');

let plan;
let selectedWeek = 0;
let selectedDay = 1;

function node(tag, { text, className, type } = {}) {
  const child = document.createElement(tag);
  if (text !== undefined) child.textContent = text;
  if (className) child.className = className;
  if (type) child.type = type;
  return child;
}

function nextMonday() {
  const date = new Date();
  date.setDate(date.getDate() + ((8 - date.getDay()) % 7 || 7));
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function shiftDate(start, offset) {
  const date = new Date(start);
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
}

function settingsFromForm() {
  const fields = new FormData(form);
  return {
    split: fields.get('split'),
    days: fields.getAll('days').map(Number),
    start: fields.get('start'),
    weeks: Number(fields.get('weeks')),
    equipment: fields.get('equipment'),
    level: fields.get('level'),
    goal: fields.get('goal'),
    minutes: Number(fields.get('minutes')),
  };
}

function fillForm(settings) {
  for (const name of Object.keys(settingsFromForm())) {
    if (name !== 'days') form.elements.namedItem(name).value = settings[name];
  }
  for (const day of form.elements.namedItem('days')) {
    day.checked = settings.days.includes(Number(day.value));
  }
  updateSplitHelp();
}

function updateSplitHelp() {
  element('planner-days-help').textContent = splits[form.elements.namedItem('split').value].help;
}

function showError(message) {
  error.textContent = message;
  error.hidden = !message;
}

function prescription({ sets, reps, restSeconds }) {
  return `${sets} × ${reps}${sets > 1 ? ` · ${restSeconds} s Pause` : ''}`;
}

function videoFor(exercise) {
  const { youtubeId, title } = exercise;
  if (typeof youtubeId !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) return null;

  const video = node('div', { className: 'planner-video' });
  const controls = node('div', { className: 'planner-video-controls' });
  const load = node('button', { type: 'button', className: 'planner-control', text: 'YouTube-Video laden' });
  const external = node('a', { text: 'Auf YouTube ansehen' });
  const notice = node('p', { className: 'planner-help', text: 'Beim Laden des Videos kontaktiert dein Browser YouTube.' });
  external.href = `https://www.youtube.com/watch?v=${youtubeId}`;
  external.target = '_blank';
  external.rel = 'noopener noreferrer';
  controls.append(load, external);
  video.append(controls, notice);

  load.addEventListener('click', () => {
    const player = node('iframe');
    player.src = `https://www.youtube-nocookie.com/embed/${youtubeId}?playsinline=1`;
    player.title = `Übungsvideo: ${title}`;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.allow = 'encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    video.append(player);
    load.hidden = true;
    notice.hidden = true;
    player.focus();
  });

  return video;
}

function alternativeFor(slot, day, index) {
  const available = eligibleReplacements(slot, day, plan.settings, exercises);
  if (available.length === 0) return null;

  const container = node('div', { className: 'planner-alternative' });
  const select = node('select');
  const label = node('label', { text: 'Übung tauschen' });
  const placeholder = new Option('Alternative wählen', '', true, true);
  placeholder.disabled = true;
  select.add(placeholder);
  for (const exercise of available) select.add(new Option(exercise.title, exercise.id));
  label.append(select);
  const apply = node('button', { type: 'button', className: 'planner-control', text: 'Für diesen Tag übernehmen' });
  apply.disabled = true;
  select.addEventListener('change', () => { apply.disabled = !select.value; });
  const status = node('p', { className: 'planner-help' });
  status.setAttribute('role', 'status');
  status.hidden = true;
  container.append(label, apply, status);

  apply.addEventListener('click', () => {
    const replacement = exerciseById.get(select.value);
    try {
      const updatedDay = replaceExercise(slot, replacement, day, plan.settings, exercises);
      const week = plan.weeks[selectedWeek];
      week.days[week.days.indexOf(day)] = updatedDay;
      renderDay(index);
      saveStatus.textContent = 'Speichere deinen Plan erneut, um den Tausch auf diesem Gerät zu behalten.';
      calendarStatus.textContent = `Übung ersetzt durch ${replacement.title}.`;
    } catch (failure) {
      status.hidden = false;
      status.textContent = failure.message;
    }
  });
  return container;
}

function exerciseCard(slot, day, index) {
  const exercise = exerciseById.get(slot.id);
  const card = node('details', { className: 'planner-exercise' });
  const summary = node('summary');
  summary.append(node('strong', { text: exercise.title }), node('span', { className: 'planner-help', text: prescription(slot) }));
  const body = node('div', { className: 'planner-exercise-body' });
  body.append(node('p', { text: exercise.instructions }));
  const video = videoFor(exercise);
  const alternative = alternativeFor(slot, day, index);
  if (video) body.append(video);
  if (alternative) body.append(alternative);
  card.append(summary, body);
  return card;
}

function renderDay(openIndex) {
  const week = plan.weeks[selectedWeek];
  const date = shiftDate(week.start, selectedDay - 1);
  const day = week.days.find((item) => item.weekday === selectedDay);
  element('planner-day-label').textContent = fullDate.format(date);
  const title = element('planner-day-title');
  title.textContent = day?.title ?? 'Trainingsfrei';
  title.lang = day ? 'en' : 'de-CH';
  element('planner-day-time').textContent = day ? `Ca. ${day.estimatedMinutes} Min. inkl. Aufwärmen` : '';
  const container = element('planner-exercises');
  container.replaceChildren();
  if (!day) return;

  const list = node('div', { className: 'planner-exercise-list' });
  day.exercises.forEach((slot, index) => list.append(exerciseCard(slot, day, index)));
  container.append(list);
  if (openIndex !== undefined) {
    list.children[openIndex].open = true;
    list.children[openIndex].querySelector('summary').focus();
  }
}

function renderCalendar() {
  const week = plan.weeks[selectedWeek];
  const { settings } = plan;
  element('planner-overview').textContent = `${splits[settings.split].label} · ${settings.days.length} Trainingstage · bis ${settings.minutes} Min.`;
  element('planner-week-label').textContent = `Woche ${week.index} von ${plan.weeks.length}`;
  element('planner-week-range').textContent = `${compactDate.format(new Date(week.start))} – ${compactDate.format(shiftDate(week.start, 6))}`;
  element('planner-week-note').textContent = week.note;
  element('planner-empty').hidden = true;
  element('planner-calendar').hidden = false;
  previous.disabled = selectedWeek === 0;
  next.disabled = selectedWeek === plan.weeks.length - 1;

  calendarDays.replaceChildren();
  weekdays.forEach((name, index) => {
    const date = shiftDate(week.start, index);
    const weekday = index + 1;
    const training = week.days.some((day) => day.weekday === weekday);
    const button = node('button', { type: 'button', className: 'planner-control' });
    button.classList.toggle('planner-training-date', training);
    button.setAttribute('aria-pressed', String(weekday === selectedDay));
    button.setAttribute('aria-label', `${fullDate.format(date)}, ${training ? 'Training' : 'trainingsfrei'}`);
    button.append(node('span', { text: name }), node('small', { text: String(date.getUTCDate()) }));
    button.addEventListener('click', () => {
      selectedDay = weekday;
      for (const choice of calendarDays.children) choice.setAttribute('aria-pressed', String(choice === button));
      renderDay();
      calendarStatus.textContent = `${fullDate.format(date)}. ${element('planner-day-title').textContent}.`;
    });
    calendarDays.append(button);
  });
  renderDay();
}

function openPlan(newPlan) {
  plan = newPlan;
  selectedWeek = 0;
  selectedDay = plan.settings.days[0];
  renderCalendar();
}

function restoredPlan(candidate) {
  if (!candidate?.weeks || !Array.isArray(candidate.weeks)) return null;
  const baseline = generatePlan(candidate.settings, exercises);
  if (candidate.weeks.length !== baseline.weeks.length) return null;

  const valid = candidate.weeks.every((week, index) => {
    const expected = baseline.weeks[index];
    return week?.index === expected.index && week.start === expected.start &&
      typeof week.note === 'string' && Array.isArray(week.days) &&
      week.days.length === expected.days.length && week.days.every((day, dayIndex) =>
        day?.date === expected.days[dayIndex].date && day.weekday === expected.days[dayIndex].weekday &&
        typeof day.title === 'string' && Number.isInteger(day.estimatedMinutes) && day.estimatedMinutes > 0 &&
        Array.isArray(day.exercises) && day.exercises.length > 0 && day.exercises.every((slot) =>
          exerciseById.get(slot?.id)?.pattern === slot?.pattern && typeof slot?.pattern === 'string' &&
          Number.isInteger(slot.sets) && slot.sets > 0 && typeof slot.reps === 'string' &&
          Number.isInteger(slot.restSeconds) && slot.restSeconds >= 0));
  });
  if (!valid) return null;

  // Use current session labels while preserving the saved exercises and any swaps.
  const weeks = candidate.weeks.map((week, weekIndex) => ({
    ...week,
    days: week.days.map((day, dayIndex) => ({
      ...day,
      title: baseline.weeks[weekIndex].days[dayIndex].title,
    })),
  }));
  return { settings: baseline.settings, weeks };
}

function renderPrintPlan() {
  if (!plan) return;
  const target = element('planner-print-plan');
  const heading = node('h2', { text: 'Wicki Sport · Dein Trainingsplan', className: 'planner-print-title' });
  target.replaceChildren(heading, node('p', { text: element('planner-overview').textContent }));
  for (const week of plan.weeks) {
    target.append(node('h2', { text: `Woche ${week.index} · ${compactDate.format(new Date(week.start))}` }),
      node('p', { text: week.note }));
    for (const day of week.days) {
      const section = node('section', { className: 'planner-print-day' });
      const sessionTitle = node('span', { text: day.title });
      sessionTitle.lang = 'en';
      const dayHeading = node('h3', { text: `${fullDate.format(new Date(day.date))} · ` });
      dayHeading.append(sessionTitle);
      section.append(dayHeading,
        node('p', { text: `Ca. ${day.estimatedMinutes} Min. inkl. Aufwärmen` }));
      const list = node('ul');
      for (const slot of day.exercises) {
        list.append(node('li', { text: `${exerciseById.get(slot.id).title} · ${prescription(slot)}` }));
      }
      section.append(list);
      target.append(section);
    }
  }
}

form.addEventListener('change', () => {
  updateSplitHelp();
  showError('');
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    openPlan(generatePlan(settingsFromForm(), exercises));
    showError('');
    saveStatus.textContent = '';
    element('planner-title').focus({ preventScroll: true });
    result.scrollIntoView({ block: 'start' });
  } catch (failure) {
    showError(failure.message);
  }
});

function changeWeek(offset) {
  selectedWeek += offset;
  renderCalendar();
  if (offset === -1 && previous.disabled) next.focus();
  if (offset === 1 && next.disabled) previous.focus();
  calendarStatus.textContent = `Woche ${plan.weeks[selectedWeek].index} von ${plan.weeks.length}.`;
}

previous.addEventListener('click', () => changeWeek(-1));
next.addEventListener('click', () => changeWeek(1));
element('planner-save').addEventListener('click', () => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(plan));
    forget.hidden = false;
    saveStatus.textContent = 'Dein Plan ist in diesem Browser gespeichert.';
  } catch {
    saveStatus.textContent = 'Dieser Browser konnte den Plan nicht speichern. Über «Drucken / PDF» kannst du ihn sichern.';
  }
});
forget.addEventListener('click', () => {
  try {
    localStorage.removeItem(storageKey);
    element('planner-save').focus();
    forget.hidden = true;
    saveStatus.textContent = 'Der gespeicherte Plan wurde von diesem Gerät gelöscht.';
  } catch {
    saveStatus.textContent = 'Dieser Browser konnte den gespeicherten Plan nicht löschen.';
  }
});
element('planner-print').addEventListener('click', () => window.print());
window.addEventListener('beforeprint', renderPrintPlan);

form.elements.namedItem('start').value = nextMonday();
updateSplitHelp();
let savedPlan;
try {
  const saved = localStorage.getItem(storageKey);
  forget.hidden = !saved;
  savedPlan = saved ? restoredPlan(JSON.parse(saved)) : null;
} catch {
  // Storage can be unavailable or contain an incompatible plan.
}
if (savedPlan) {
  fillForm(savedPlan.settings);
  openPlan(savedPlan);
  saveStatus.textContent = 'Gespeicherten Plan von diesem Gerät geladen.';
}
submit.disabled = false;

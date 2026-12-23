import { exercises } from './catalog.mjs?v=20261212-3';
import { eligibleReplacements, generatePlan, replaceExercise, restoreSavedPlan } from './engine.mjs?v=20261212-3';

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
const overview = element('planner-overview');
const emptyOverview = overview.textContent;
const calendarDays = element('planner-calendar-days');
const calendarStatus = element('planner-calendar-status');
const saveStatus = element('planner-save-status');
const previous = element('planner-previous');
const next = element('planner-next');
const reset = element('planner-reset');
const restore = element('planner-restore');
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
      saveStatus.textContent = 'Speichere deinen Plan im Browser, um den Tausch zu behalten.';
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
  overview.textContent = `${splits[settings.split].label} · ${settings.days.length} Trainingstage · bis ${settings.minutes} Min.`;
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
  reset.hidden = false;
  restore.hidden = true;
  selectedWeek = 0;
  selectedDay = plan.settings.days[0];
  renderCalendar();
}

function focusResult() {
  element('planner-title').focus({ preventScroll: true });
  result.scrollIntoView({ block: 'start' });
}

function showCopyActions(hasCopy) {
  forget.hidden = !hasCopy;
  restore.hidden = !hasCopy || !!plan;
}

function loadCopy() {
  let saved;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    saveStatus.textContent = 'Dieser Browser lässt keinen Zugriff auf gespeicherte Pläne zu. Du kannst trotzdem einen Plan erstellen.';
    return;
  }
  showCopyActions(saved !== null);
  if (saved === null) {
    saveStatus.textContent = '';
    return;
  }
  let savedPlan;
  try {
    savedPlan = restoreSavedPlan(JSON.parse(saved), exercises);
  } catch {
    // Malformed or incompatible copies must remain removable.
  }
  if (!savedPlan) {
    restore.hidden = true;
    saveStatus.textContent = 'Die gespeicherte Kopie lässt sich nicht öffnen. Du kannst sie löschen oder einen neuen Plan erstellen.';
    return;
  }
  fillForm(savedPlan.settings);
  showError('');
  openPlan(savedPlan);
  saveStatus.textContent = 'Gespeicherte Kopie aus diesem Browserprofil geöffnet.';
}

function resetView() {
  let saved;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    // If we cannot verify a saved copy, protect the open plan.
  }
  if (saved !== JSON.stringify(plan) && !window.confirm(
    'Ansicht zurücksetzen? Du verlierst den ungespeicherten Stand. Eine gespeicherte Kopie bleibt erhalten.'
  )) return;

  plan = undefined;
  form.reset();
  form.elements.namedItem('start').value = nextMonday();
  updateSplitHelp();
  showError('');
  reset.hidden = true;
  element('planner-calendar').hidden = true;
  element('planner-empty').hidden = false;
  overview.textContent = emptyOverview;
  calendarDays.replaceChildren();
  calendarStatus.textContent = '';
  for (const id of ['week-label', 'week-range', 'week-note', 'day-label', 'day-title', 'day-time', 'exercises', 'print-plan']) {
    element(`planner-${id}`).replaceChildren();
  }
  showCopyActions(saved === undefined ? !forget.hidden : saved !== null);
  focusResult();
  saveStatus.textContent = forget.hidden
    ? 'Ansicht und Einstellungen zurückgesetzt.'
    : 'Ansicht und Einstellungen zurückgesetzt. Beim nächsten Besuch öffnet sich die gespeicherte Kopie wieder.';
}

function renderPrintPlan() {
  if (!plan) return;
  const target = element('planner-print-plan');
  const heading = node('h2', { text: 'Wicki Sport · Dein Trainingsplan', className: 'planner-print-title' });
  target.replaceChildren(heading, node('p', { text: overview.textContent }));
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
    saveStatus.textContent = forget.hidden ? '' : 'Deine gespeicherte Kopie bleibt unverändert, bis du den neuen Plan speicherst.';
    focusResult();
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
reset.addEventListener('click', resetView);
restore.addEventListener('click', () => {
  loadCopy();
  focusResult();
});
element('planner-save').addEventListener('click', () => {
  try {
    const current = JSON.stringify(plan);
    const saved = localStorage.getItem(storageKey);
    if (saved !== null && saved !== current && !window.confirm('Möchtest du die bisherige Kopie in diesem Browserprofil durch den offenen Plan ersetzen?')) return;
    localStorage.setItem(storageKey, current);
    showCopyActions(true);
    saveStatus.textContent = 'Dein Plan ist in diesem Browserprofil gespeichert.';
  } catch {
    saveStatus.textContent = 'Dieser Browser konnte den Plan nicht speichern. Über «Drucken / PDF» kannst du ihn sichern.';
  }
});
forget.addEventListener('click', () => {
  if (!window.confirm(plan
    ? 'Gespeicherte Kopie aus diesem Browserprofil löschen? Der offene Plan bleibt sichtbar.'
    : 'Gespeicherte Kopie aus diesem Browserprofil löschen? Du kannst sie danach nicht mehr öffnen.')) return;
  try {
    localStorage.removeItem(storageKey);
    showCopyActions(false);
    if (plan) reset.focus();
    else focusResult();
    saveStatus.textContent = plan
      ? 'Gespeicherte Kopie gelöscht. Der Plan ist noch sichtbar. Mit «Ansicht zurücksetzen» schliesst du ihn.'
      : 'Gespeicherte Kopie aus diesem Browserprofil gelöscht.';
  } catch {
    saveStatus.textContent = 'Dieser Browser konnte den gespeicherten Plan nicht löschen.';
  }
});
window.addEventListener('storage', (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  showCopyActions(event.newValue !== null);
  saveStatus.textContent = 'Der Speicher für deinen Plan hat sich in einem anderen Tab geändert. Diese Ansicht bleibt unverändert.';
});
element('planner-print').addEventListener('click', () => window.print());
window.addEventListener('beforeprint', renderPrintPlan);

form.elements.namedItem('start').value = nextMonday();
updateSplitHelp();
loadCopy();
submit.disabled = false;

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.17.0/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
} from "https://www.gstatic.com/firebasejs/12.17.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBqmuWnB9ZytXzhXNJ0t6sYVfMBmECu_ug",
  authDomain: "jovanstosic-workout-tracker.firebaseapp.com",
  projectId: "jovanstosic-workout-tracker",
  storageBucket: "jovanstosic-workout-tracker.firebasestorage.app",
  messagingSenderId: "188462753990",
  appId: "1:188462753990:web:e910f46bfe3f099f0a8fc7",
};

// Restricted by Firestore rules to only this document ID — see project README.
const SYNC_DOC_ID = "workout-sync-7893a1c5d0cf884aa6f03017ba582d6a";

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);
const syncDocRef = doc(db, "syncData", SYNC_DOC_ID);

const STORAGE_KEY = "workouts";
const PROGRAM_KEY = "program";

// Indexed by Date.getDay() (0 = Sunday), per the JS spec — do not reorder.
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Display/iteration order for the program table, starting the week on Monday.
const DISPLAY_DAY_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function dayNameForDate(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return WEEKDAY_NAMES[new Date(year, month - 1, day).getDay()];
}

function loadWorkouts() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveWorkouts(workouts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
}

function loadProgram() {
  const raw = localStorage.getItem(PROGRAM_KEY);
  return raw ? JSON.parse(raw) : {};
}

function saveProgram(program) {
  localStorage.setItem(PROGRAM_KEY, JSON.stringify(program));
}

function renderProgramTable() {
  const body = document.getElementById("program-body");
  body.innerHTML = "";
  const program = loadProgram();

  DISPLAY_DAY_ORDER.forEach((day) => {
    const row = document.createElement("tr");

    const dayCell = document.createElement("td");
    dayCell.textContent = day;

    const labelInput = document.createElement("input");
    labelInput.type = "text";
    labelInput.placeholder = "e.g. Push Day";
    labelInput.className = "program-label";
    labelInput.dataset.day = day;
    labelInput.value = program[day]?.label || "";
    const labelCell = document.createElement("td");
    labelCell.appendChild(labelInput);

    const exercisesInput = document.createElement("input");
    exercisesInput.type = "text";
    exercisesInput.placeholder = "Bench Press, Overhead Press, ...";
    exercisesInput.className = "program-exercises";
    exercisesInput.dataset.day = day;
    exercisesInput.value = (program[day]?.exercises || []).join(", ");
    const exercisesCell = document.createElement("td");
    exercisesCell.appendChild(exercisesInput);

    row.appendChild(dayCell);
    row.appendChild(labelCell);
    row.appendChild(exercisesCell);
    body.appendChild(row);
  });
}

function programForDay(day) {
  const program = loadProgram();
  return program[day] || { label: "", exercises: [] };
}

function updateTodayFocus() {
  const day = dayNameForDate(dateInput.value);
  const entry = programForDay(day);
  const focusEl = document.getElementById("today-focus");

  if (entry.label || entry.exercises.length) {
    const exercisesText = entry.exercises.length ? `: ${entry.exercises.join(", ")}` : "";
    focusEl.textContent = `${day} — ${entry.label || "No focus set"}${exercisesText}`;
  } else {
    focusEl.textContent = `${day} — no program set`;
  }
}

function updateExerciseSuggestions() {
  const day = dayNameForDate(dateInput.value);
  const entry = programForDay(day);
  const datalist = document.getElementById("exercise-suggestions");
  datalist.innerHTML = "";

  entry.exercises.forEach((exercise) => {
    const option = document.createElement("option");
    option.value = exercise;
    datalist.appendChild(option);
  });
}

function renderWorkouts() {
  const list = document.getElementById("workout-list");
  list.innerHTML = "";

  loadWorkouts().forEach((workout, index) => {
    const row = document.createElement("tr");

    const cells = [
      workout.date,
      dayNameForDate(workout.date),
      workout.exercise,
      workout.set1 ?? "—",
      workout.set2 ?? "—",
      workout.weight ? `${workout.weight}kg` : "—",
    ];

    cells.forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    });

    const removeCell = document.createElement("td");
    const removeButton = document.createElement("button");
    removeButton.textContent = "Remove";
    removeButton.addEventListener("click", () => removeWorkout(index));
    removeCell.appendChild(removeButton);
    row.appendChild(removeCell);

    list.appendChild(row);
  });
}

function addWorkout(workout) {
  const workouts = loadWorkouts();
  workouts.push(workout);
  saveWorkouts(workouts);
  renderWorkouts();
  pushStateToCloud();
}

function removeWorkout(index) {
  const workouts = loadWorkouts();
  workouts.splice(index, 1);
  saveWorkouts(workouts);
  renderWorkouts();
  pushStateToCloud();
}

function pushStateToCloud() {
  setDoc(syncDocRef, {
    workouts: loadWorkouts(),
    program: loadProgram(),
    updatedAt: Date.now(),
  }).catch((error) => console.error("Failed to sync to cloud:", error));
}

function applyCloudState(data) {
  saveWorkouts(data.workouts || []);
  saveProgram(data.program || {});
  renderProgramTable();
  updateTodayFocus();
  updateExerciseSuggestions();
  renderWorkouts();
}

function isEmptyState(workouts, program) {
  const hasWorkouts = Boolean(workouts && workouts.length);
  const hasProgram = Boolean(
    program && Object.values(program).some((day) => day.label || (day.exercises && day.exercises.length))
  );
  return !hasWorkouts && !hasProgram;
}

async function initSync() {
  const snapshot = await getDoc(syncDocRef);
  const localIsEmpty = isEmptyState(loadWorkouts(), loadProgram());

  if (snapshot.exists() && !(isEmptyState(snapshot.data().workouts, snapshot.data().program) && !localIsEmpty)) {
    // Cloud has real data (or this device has none of its own to protect) — adopt it.
    applyCloudState(snapshot.data());
  } else {
    // Cloud is empty but this device already has local data — keep it and push it up instead.
    renderProgramTable();
    updateTodayFocus();
    updateExerciseSuggestions();
    renderWorkouts();
    pushStateToCloud();
  }

  onSnapshot(syncDocRef, (snap) => {
    if (snap.exists()) {
      applyCloudState(snap.data());
    }
  });
}

function csvEscape(value) {
  const str = String(value);
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function exportCSV() {
  const header = ["Date", "Day", "Exercise", "Set 1", "Set 2", "Weight"];
  const rows = loadWorkouts().map((workout) => [
    workout.date,
    dayNameForDate(workout.date),
    workout.exercise,
    workout.set1 ?? "",
    workout.set2 ?? "",
    workout.weight ?? "",
  ]);

  const csv = [header, ...rows].map((row) => row.map(csvEscape).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "workouts.csv";
  link.click();
  URL.revokeObjectURL(url);
}

const dateInput = document.getElementById("date");
dateInput.value = new Date().toISOString().slice(0, 10);

dateInput.addEventListener("change", () => {
  updateTodayFocus();
  updateExerciseSuggestions();
});

document.getElementById("save-program").addEventListener("click", () => {
  const program = {};

  DISPLAY_DAY_ORDER.forEach((day) => {
    const label = document.querySelector(`.program-label[data-day="${day}"]`).value.trim();
    const exercises = document
      .querySelector(`.program-exercises[data-day="${day}"]`)
      .value.split(",")
      .map((exercise) => exercise.trim())
      .filter(Boolean);
    program[day] = { label, exercises };
  });

  saveProgram(program);
  updateTodayFocus();
  updateExerciseSuggestions();
  pushStateToCloud();
});

document.getElementById("export-csv").addEventListener("click", exportCSV);

document.getElementById("workout-form").addEventListener("submit", (event) => {
  event.preventDefault();

  const date = dateInput.value;
  const exercise = document.getElementById("exercise").value.trim();
  const set1 = document.getElementById("set1").value.trim();
  const set2 = document.getElementById("set2").value.trim() || null;
  const weight = Number(document.getElementById("weight").value) || null;

  addWorkout({ date, exercise, set1, set2, weight });
  event.target.reset();
  dateInput.value = date;
});

initSync();

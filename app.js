const STORAGE_KEY = "workouts";
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function dayNameForDate(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return DAY_NAMES[new Date(year, month - 1, day).getDay()];
}

function loadWorkouts() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveWorkouts(workouts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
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
      workout.sets,
      workout.reps,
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
}

function removeWorkout(index) {
  const workouts = loadWorkouts();
  workouts.splice(index, 1);
  saveWorkouts(workouts);
  renderWorkouts();
}

const dateInput = document.getElementById("date");
dateInput.value = new Date().toISOString().slice(0, 10);

document.getElementById("workout-form").addEventListener("submit", (event) => {
  event.preventDefault();

  const date = dateInput.value;
  const exercise = document.getElementById("exercise").value.trim();
  const sets = Number(document.getElementById("sets").value);
  const reps = Number(document.getElementById("reps").value);
  const weight = Number(document.getElementById("weight").value) || null;

  addWorkout({ date, exercise, sets, reps, weight });
  event.target.reset();
  dateInput.value = date;
});

renderWorkouts();

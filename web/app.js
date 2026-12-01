const POLL_INTERVAL_MS = 2000;

const statusEl = document.getElementById("status");
const countEl = document.getElementById("count");
const totalEl = document.getElementById("total");
const listEl = document.getElementById("entries");
const emptyEl = document.getElementById("empty");
const formEl = document.getElementById("entry-form");
const inputEl = document.getElementById("plate-input");
const messageEl = document.getElementById("message");

function setStatus(online) {
  statusEl.textContent = online ? "live" : "connection lost";
  statusEl.className = "status " + (online ? "online" : "offline");
}

// Builds one <li> for a vehicle. textContent (not innerHTML) keeps
// plate text from ever being interpreted as HTML.
function renderEntry(entry) {
  const li = document.createElement("li");

  const plate = document.createElement("span");
  plate.className = "plate";
  plate.textContent = entry.plate;

  const time = document.createElement("span");
  time.className = "time";
  time.textContent = "entered " + new Date(entry.entered_at * 1000).toLocaleTimeString();

  li.append(plate, time);
  return li;
}

function render(data) {
  countEl.textContent = data.count;
  totalEl.textContent = data.total_entries;
  listEl.replaceChildren(...data.entries.map(renderEntry));
  emptyEl.hidden = data.count > 0;
}

async function refresh() {
  try {
    const response = await fetch("/api/entries");
    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }
    render(await response.json());
    setStatus(true);
  } catch (error) {
    console.error("Failed to load entries:", error);
    setStatus(false);
  }
}

function showMessage(text, isError) {
  messageEl.textContent = text;
  messageEl.className = "message " + (isError ? "error" : "ok");
  messageEl.hidden = false;
}

// Sends the typed plate to the API, the same call the camera would make.
async function addVehicle(event) {
  event.preventDefault();
  const plate = inputEl.value.trim();
  if (!plate) {
    return;
  }

  try {
    const response = await fetch("/api/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plate }),
    });
    const data = await response.json();
    if (!response.ok) {
      showMessage(data.error || "Could not add vehicle", true);
      return;
    }
    showMessage("Added " + data.plate, false);
    inputEl.value = "";
    refresh();
  } catch (error) {
    console.error("Failed to add vehicle:", error);
    showMessage("Could not reach the server", true);
  }
}

formEl.addEventListener("submit", addVehicle);

refresh();
setInterval(refresh, POLL_INTERVAL_MS);

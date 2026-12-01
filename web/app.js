const POLL_INTERVAL_MS = 2000;

const statusEl = document.getElementById("status");
const countEl = document.getElementById("count");
const totalEl = document.getElementById("total");
const listEl = document.getElementById("entries");
const emptyEl = document.getElementById("empty");
const formEl = document.getElementById("entry-form");
const inputEl = document.getElementById("plate-input");
const messageEl = document.getElementById("message");

let lastEntries = "";  // used to skip re-drawing the list when nothing changed

function setStatus(online) {
  statusEl.textContent = online ? "live" : "connection lost";
  statusEl.className = "status " + (online ? "online" : "offline");
}

function showMessage(text, isError) {
  messageEl.textContent = text;
  messageEl.className = "message " + (isError ? "error" : "ok");
  messageEl.hidden = false;
}

function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return hours + "h " + minutes + "m";
  }
  if (minutes > 0) {
    return minutes + "m " + seconds + "s";
  }
  return seconds + "s";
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

  const button = document.createElement("button");
  button.className = "release";
  button.textContent = "Release";
  button.addEventListener("click", () => releaseVehicle(entry.plate, button));

  const right = document.createElement("div");
  right.className = "right";
  right.append(time, button);

  li.append(plate, right);
  return li;
}

function render(data) {
  countEl.textContent = data.count;
  totalEl.textContent = data.total_entries;
  emptyEl.hidden = data.count > 0;

  // Only rebuild the list when it changed, so buttons don't get replaced
  // under the mouse while someone is clicking them.
  const snapshot = JSON.stringify(data.entries);
  if (snapshot !== lastEntries) {
    listEl.replaceChildren(...data.entries.map(renderEntry));
    lastEntries = snapshot;
  }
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

// Releases a vehicle from the lot (DELETE /api/entries/<plate>).
async function releaseVehicle(plate, button) {
  button.disabled = true;
  try {
    const response = await fetch("/api/entries/" + encodeURIComponent(plate), {
      method: "DELETE",
    });
    const data = await response.json();
    if (!response.ok) {
      showMessage(data.error || "Could not release vehicle", true);
    } else {
      showMessage(
        "Released " + data.plate + " after " + formatDuration(data.duration_seconds),
        false
      );
    }
  } catch (error) {
    console.error("Failed to release vehicle:", error);
    showMessage("Could not reach the server", true);
  } finally {
    button.disabled = false;
    refresh();
  }
}

formEl.addEventListener("submit", addVehicle);

refresh();
setInterval(refresh, POLL_INTERVAL_MS);

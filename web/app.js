const POLL_INTERVAL_MS = 2000;
const CURRENCY = "\u20aa";  // shekel sign

const statusEl = document.getElementById("status");
const countEl = document.getElementById("count");
const totalEl = document.getElementById("total");
const rateEl = document.getElementById("rate");
const listEl = document.getElementById("entries");
const emptyEl = document.getElementById("empty");
const formEl = document.getElementById("entry-form");
const inputEl = document.getElementById("plate-input");
const messageEl = document.getElementById("message");

let lastEntries = "";  // used to skip re-drawing the lot when nothing changed

function setStatus(online) {
  statusEl.textContent = online ? "live" : "connection lost";
  statusEl.className = "status " + (online ? "online" : "offline");
}

function showMessage(text, isError) {
  messageEl.textContent = text;
  messageEl.className = "message " + (isError ? "error" : "ok");
  messageEl.hidden = false;
}

function formatMoney(amount) {
  return CURRENCY + Number(amount).toFixed(2);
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

function describeBilling(data) {
  const step = data.billing_step_minutes;
  let unit = step + " minutes";
  if (step === 60) {
    unit = "hour";
  } else if (step === 1) {
    unit = "minute";
  }
  return formatMoney(data.hourly_rate) + " per hour, billed per started " + unit;
}

// Builds one parking spot: the car and its plate inside the painted bay,
// with the running fee, time parked and Release button underneath.
// textContent (not innerHTML) keeps plate text from being read as HTML.
function renderEntry(entry) {
  const li = document.createElement("li");

  const spot = document.createElement("div");
  spot.className = "spot";

  const plate = document.createElement("span");
  plate.className = "plate";
  plate.textContent = entry.plate;
  spot.append(plate);

  const info = document.createElement("div");
  info.className = "info";

  const fee = document.createElement("span");
  fee.className = "fee";
  fee.textContent = formatMoney(entry.fee);

  const time = document.createElement("span");
  time.className = "time";
  time.title = "Entered " + new Date(entry.entered_at * 1000).toLocaleTimeString();
  time.textContent = formatDuration(entry.duration_seconds);

  const button = document.createElement("button");
  button.className = "release";
  button.textContent = "Release";
  button.addEventListener("click", () => releaseVehicle(entry.plate, button));

  info.append(fee, time, button);
  li.append(spot, info);
  return li;
}

function render(data) {
  countEl.textContent = data.count;
  totalEl.textContent = data.total_entries;
  rateEl.textContent = "Rate: " + describeBilling(data);
  emptyEl.hidden = data.count > 0;

  // Only rebuild the lot when plates, entry times or fees changed, so buttons
  // don't get replaced under the mouse while someone is clicking them.
  const snapshot = JSON.stringify(data.entries.map((e) => [e.plate, e.entered_at, e.fee]));
  if (snapshot !== lastEntries) {
    listEl.replaceChildren(...data.entries.map(renderEntry));
    lastEntries = snapshot;
  }

  // Keep the "time parked" labels ticking without redrawing anything else
  Array.from(listEl.children).forEach((li, i) => {
    li.querySelector(".time").textContent = formatDuration(data.entries[i].duration_seconds);
  });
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

// Releases a vehicle from the lot (DELETE /api/entries/<plate>) and shows the fee.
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
        "Released " + data.plate + " after " + formatDuration(data.duration_seconds) +
          ". Fee: " + formatMoney(data.fee),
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

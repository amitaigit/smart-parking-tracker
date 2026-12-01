const POLL_INTERVAL_MS = 2000;

const statusEl = document.getElementById("status");
const countEl = document.getElementById("count");
const totalEl = document.getElementById("total");
const listEl = document.getElementById("entries");
const emptyEl = document.getElementById("empty");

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

refresh();
setInterval(refresh, POLL_INTERVAL_MS);

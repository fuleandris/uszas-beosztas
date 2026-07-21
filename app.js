// ============================================================================
//  Úszás beosztás – PWA app logika
//  Adatforrás: Google Sheets API (közös táblázat)
//  Naptárszinkron: Google Calendar API (a bejelentkezett felhasználó saját
//                  alapértelmezett naptárába)
// ============================================================================

const CFG = window.APP_CONFIG;
const SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/userinfo.email"
].join(" ");

const SHEET_RANGE_READ  = `${CFG.SHEET_NAME}!A2:L`;

// ---------------------------------------------------------------------------
// Állapot
// ---------------------------------------------------------------------------
let tokenClient = null;
let accessToken = null;
let userEmail = null;
let rows = [];          // feldolgozott sorok a Sheetből
let editingRow = null;  // szerkesztés alatt álló sor (vagy null, ha új)

// ---------------------------------------------------------------------------
// DOM referenciák
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);

const el = {
  btnSignin: $("btn-signin"),
  btnSignout: $("btn-signout"),
  userChip: $("user-chip"),
  userEmail: $("user-email"),
  signedOutState: $("signed-out-state"),
  loadingState: $("loading-state"),
  listSection: $("list-section"),
  upcomingList: $("upcoming-list"),
  pastWrapper: $("past-wrapper"),
  pastList: $("past-list"),
  emptyListMsg: $("empty-list-msg"),
  fab: $("btn-fab"),
  offlineBanner: $("offline-banner"),

  modal: $("form-modal"),
  modalBackdrop: document.querySelector(".modal-backdrop"),
  formTitle: $("form-title"),
  form: $("event-form"),
  formError: $("form-error"),
  fStart: $("f-start"),
  fEnd: $("f-end"),
  fLocation: $("f-location"),
  fNote: $("f-note"),
  participantToggles: $("participant-toggles"),
  btnCloseForm: $("btn-close-form"),
  btnCancelForm: $("btn-cancel-form"),

  toast: $("toast")
};

// ---------------------------------------------------------------------------
// Dátum segédfüggvények – "naiv" (időzóna nélküli, falióra-szerű) dátumkezelés.
// A UTC gettereket/settereket használjuk trükként, hogy elkerüljük a böngésző
// saját időzóna-eltolását: a Date objektum UTC mezői mindig a naptári/óra
// értékeket tárolják, sosem valódi UTC időpontot.
// ---------------------------------------------------------------------------

function serialToNaiveDate(serial) {
  // Google Sheets dátum-sorszám -> "naiv" JS Date (UTC mezőkben a fali óra értékekkel)
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  return new Date(ms);
}

function pad(n) { return String(n).padStart(2, "0"); }

function naiveDateToDatetimeLocalValue(date) {
  if (!date) return "";
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

function datetimeLocalValueToNaiveDate(value) {
  if (!value) return null;
  const [datePart, timePart] = value.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
}

function naiveDateToSheetsInput(date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:00`;
}

function naiveDateToRfc3339NoZone(date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:00`;
}

function formatDateLabel(date) {
  const days = ["vasárnap","hétfő","kedd","szerda","csütörtök","péntek","szombat"];
  const dayName = days[new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())).getUTCDay()];
  return `${date.getUTCFullYear()}. ${pad(date.getUTCMonth() + 1)}. ${pad(date.getUTCDate())}. (${dayName})`;
}

function formatTimeRange(start, end) {
  return `${pad(start.getUTCHours())}:${pad(start.getUTCMinutes())}–${pad(end.getUTCHours())}:${pad(end.getUTCMinutes())}`;
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------
let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 3200);
}

// ---------------------------------------------------------------------------
// Google Identity Services – bejelentkezés
// ---------------------------------------------------------------------------

function initAuth() {
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CFG.CLIENT_ID,
    scope: SCOPES,
    callback: async (resp) => {
      if (resp.error) {
        showToast("Bejelentkezési hiba: " + resp.error);
        return;
      }
      accessToken = resp.access_token;
      await onSignedIn();
    }
  });
}

el.btnSignin.addEventListener("click", () => {
  tokenClient.requestAccessToken({ prompt: "" });
});

el.btnSignout.addEventListener("click", () => {
  if (accessToken) {
    google.accounts.oauth2.revoke(accessToken, () => {});
  }
  accessToken = null;
  userEmail = null;
  rows = [];
  el.userChip.classList.add("hidden");
  el.btnSignin.classList.remove("hidden");
  el.listSection.classList.add("hidden");
  el.fab.classList.add("hidden");
  el.signedOutState.classList.remove("hidden");
});

async function onSignedIn() {
  el.btnSignin.classList.add("hidden");
  el.signedOutState.classList.add("hidden");
  el.loadingState.classList.remove("hidden");

  try {
    userEmail = await fetchUserEmail();
    el.userEmail.textContent = userEmail;
    el.userChip.classList.remove("hidden");
    el.fab.classList.remove("hidden");

    await loadSheetData();
    renderList();
    el.listSection.classList.remove("hidden");
  } catch (err) {
    console.error(err);
    showToast("Hiba az adatok betöltésekor: " + err.message);
  } finally {
    el.loadingState.classList.add("hidden");
  }
}

async function fetchUserEmail() {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) throw new Error("Nem sikerült lekérni a felhasználói adatokat.");
  const data = await res.json();
  return data.email;
}

// ---------------------------------------------------------------------------
// Sheets API
// ---------------------------------------------------------------------------

async function sheetsGet(range, valueRenderOption = "UNFORMATTED_VALUE") {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${CFG.SPREADSHEET_ID}/values/${encodeURIComponent(range)}?valueRenderOption=${valueRenderOption}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error("Sheets API hiba (olvasás): " + res.status);
  return res.json();
}

async function sheetsUpdate(range, values) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${CFG.SPREADSHEET_ID}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ range, majorDimension: "ROWS", values })
  });
  if (!res.ok) throw new Error("Sheets API hiba (írás): " + res.status);
  return res.json();
}

async function sheetsAppend(range, values) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${CFG.SPREADSHEET_ID}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ majorDimension: "ROWS", values })
  });
  if (!res.ok) throw new Error("Sheets API hiba (hozzáadás): " + res.status);
  return res.json();
}

async function loadSheetData() {
  const data = await sheetsGet(SHEET_RANGE_READ);
  const raw = data.values || [];

  rows = raw.map((r, i) => {
    const rowNumber = i + 2; // az adatok a 2. sortól kezdődnek
    const startSerial = r[1];
    const endSerial = r[3];

    let eventMap = {};
    if (r[11]) {
      try { eventMap = JSON.parse(r[11]); } catch (e) { eventMap = {}; }
    }

    return {
      rowNumber,
      heni: r[0] === true,
      start: (typeof startSerial === "number") ? serialToNaiveDate(startSerial) : null,
      end: (typeof endSerial === "number") ? serialToNaiveDate(endSerial) : null,
      location: r[4] || "",
      berni: r[5] === true,
      andris: r[6] === true,
      kata: r[7] === true,
      dani: r[8] === true,
      note: r[9] || "",
      synced: r[10] === true,
      eventMap
    };
  });

  try {
    localStorage.setItem("uszas_cache", JSON.stringify({ savedAt: Date.now(), rows: raw }));
  } catch (e) { /* ignore quota errors */ }
}

// ---------------------------------------------------------------------------
// Lista renderelés
// ---------------------------------------------------------------------------

function renderList() {
  const now = new Date(); // valós "most" — csak összehasonlításra használjuk, UTC ms alapon nagyjából jó
  const upcoming = [];
  const past = [];

  rows.forEach((r) => {
    if (!r.start || !r.end) return;
    if (r.end.getTime() >= now.getTime()) upcoming.push(r);
    else past.push(r);
  });

  upcoming.sort((a, b) => a.start - b.start);
  past.sort((a, b) => b.start - a.start);

  el.upcomingList.innerHTML = "";
  el.pastList.innerHTML = "";

  upcoming.forEach((r) => el.upcomingList.appendChild(buildCard(r)));
  past.forEach((r) => el.pastList.appendChild(buildCard(r)));

  el.pastWrapper.classList.toggle("hidden", past.length === 0);
  el.emptyListMsg.classList.toggle("hidden", rows.length > 0);
}

function buildCard(r) {
  const card = document.createElement("div");
  card.className = "event-card";

  const chipsHtml = CFG.PARTICIPANTS.map((p) => {
    const on = r[p.key];
    return `<span class="chip ${on ? "on" : ""}">${p.label}</span>`;
  }).join("");

  const isSynced = !!(r.eventMap && r.eventMap[userEmail]);

  card.innerHTML = `
    <div class="row-top">
      <span class="date-label">${formatDateLabel(r.start)}</span>
      <span class="time-range">${formatTimeRange(r.start, r.end)}</span>
    </div>
    ${r.location ? `<div class="location">📍 ${escapeHtml(r.location)}</div>` : ""}
    <div class="chips">${chipsHtml}</div>
    <div class="card-footer">
      <span class="sync-status">${isSynced ? "✓ a Te naptáradban szerepel" : "Még nincs a naptáradban"}</span>
      <button type="button" class="btn-sync ${isSynced ? "is-synced" : ""}">${isSynced ? "🔄 Frissítés" : "📅 Naptárba teszem"}</button>
    </div>
  `;

  // A kártya törzsére kattintva szerkesztés nyílik (adatok módosítása).
  card.addEventListener("click", () => openForm(r));

  // A szinkron gomb önálló, kártya-kattintástól független művelet.
  const syncBtn = card.querySelector(".btn-sync");
  syncBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    handleCardSyncClick(r, syncBtn);
  });

  return card;
}

async function handleCardSyncClick(row, btn) {
  if (!navigator.onLine) {
    showToast("Nincs internetkapcsolat — a naptárba tétel csak online lehetséges.");
    return;
  }

  const error = validateForm(row.start, row.end);
  if (error) {
    showToast(error);
    return;
  }

  const originalLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Szinkronizálás…";

  try {
    await syncCalendarForRow(row, row, row.rowNumber);
    showToast("Bekerült / frissült a naptáradban ✓");
    await loadSheetData();
    renderList();
  } catch (err) {
    console.error(err);
    showToast("Hiba a naptárba tétel közben: " + err.message);
    btn.disabled = false;
    btn.textContent = originalLabel;
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------------------------------------------------------------------------
// Form kezelés
// ---------------------------------------------------------------------------

function buildParticipantToggles(row) {
  el.participantToggles.innerHTML = "";
  CFG.PARTICIPANTS.forEach((p) => {
    const checked = row ? row[p.key] : false;
    const wrap = document.createElement("label");
    wrap.className = "toggle-pill" + (checked ? " active" : "");
    wrap.dataset.key = p.key;
    wrap.innerHTML = `<input type="checkbox" ${checked ? "checked" : ""}>${p.label}`;
    wrap.addEventListener("click", (e) => {
      e.preventDefault();
      const input = wrap.querySelector("input");
      input.checked = !input.checked;
      wrap.classList.toggle("active", input.checked);
    });
    el.participantToggles.appendChild(wrap);
  });
}

function openForm(row) {
  editingRow = row || null;
  el.formTitle.textContent = row ? "Alkalom szerkesztése" : "Új alkalom";
  el.formError.classList.add("hidden");

  el.fStart.value = row ? naiveDateToDatetimeLocalValue(row.start) : "";
  el.fEnd.value = row ? naiveDateToDatetimeLocalValue(row.end) : "";
  el.fLocation.value = row ? row.location : "";
  el.fNote.value = row ? row.note : "";

  buildParticipantToggles(row);

  el.modal.classList.remove("hidden");
}

function closeForm() {
  el.modal.classList.add("hidden");
  editingRow = null;
}

el.fab.addEventListener("click", () => openForm(null));
el.btnCloseForm.addEventListener("click", closeForm);
el.btnCancelForm.addEventListener("click", closeForm);
el.modalBackdrop.addEventListener("click", closeForm);

el.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  await handleSave();
});

function getToggleValue(key) {
  const wrap = el.participantToggles.querySelector(`[data-key="${key}"]`);
  return wrap ? wrap.querySelector("input").checked : false;
}

function validateForm(startDate, endDate) {
  if (!startDate || !endDate) {
    return "Add meg a kezdés és a befejezés időpontját is.";
  }
  if (endDate.getTime() <= startDate.getTime()) {
    return "A befejezés nem lehet korábbi vagy egyenlő, mint a kezdés.";
  }
  const durationMin = (endDate.getTime() - startDate.getTime()) / 60000;
  if (durationMin < CFG.MIN_DURATION_MIN) {
    return `Az időtartam túl rövid (${Math.round(durationMin)} perc). Legalább ${CFG.MIN_DURATION_MIN} percnek kell lennie.`;
  }
  if (durationMin > CFG.MAX_DURATION_MIN) {
    return `Az időtartam túl hosszú (${Math.round(durationMin)} perc). Legfeljebb ${CFG.MAX_DURATION_MIN} perc lehet.`;
  }
  return null;
}

async function handleSave() {
  const startDate = datetimeLocalValueToNaiveDate(el.fStart.value);
  const endDate = datetimeLocalValueToNaiveDate(el.fEnd.value);

  const error = validateForm(startDate, endDate);
  if (error) {
    el.formError.textContent = error;
    el.formError.classList.remove("hidden");
    return;
  }

  if (!navigator.onLine) {
    el.formError.textContent = "Nincs internetkapcsolat. Mentéshez internet szükséges.";
    el.formError.classList.remove("hidden");
    return;
  }

  const btnSave = $("btn-save-form");
  btnSave.disabled = true;
  btnSave.textContent = "Mentés…";

  try {
    const formRow = {
      heni: getToggleValue("heni"),
      start: startDate,
      end: endDate,
      location: el.fLocation.value.trim(),
      berni: getToggleValue("berni"),
      andris: getToggleValue("andris"),
      kata: getToggleValue("kata"),
      dani: getToggleValue("dani"),
      note: el.fNote.value.trim()
    };

    await saveRowToSheet(formRow, editingRow);

    showToast("Mentve ✓ (a naptáradba a kártyán lévő gombbal teheted be)");
    closeForm();
    await loadSheetData();
    renderList();
  } catch (err) {
    console.error(err);
    el.formError.textContent = "Hiba történt a mentés közben: " + err.message;
    el.formError.classList.remove("hidden");
  } finally {
    btnSave.disabled = false;
    btnSave.textContent = "Mentés";
  }
}

async function saveRowToSheet(formRow, existing) {
  const values = [[
    formRow.heni,
    naiveDateToSheetsInput(formRow.start),
    "",
    naiveDateToSheetsInput(formRow.end),
    formRow.location,
    formRow.berni,
    formRow.andris,
    formRow.kata,
    formRow.dani,
    formRow.note
  ]];

  if (existing) {
    await sheetsUpdate(`${CFG.SHEET_NAME}!A${existing.rowNumber}:J${existing.rowNumber}`, values);
    return existing.rowNumber;
  }

  const res = await sheetsAppend(`${CFG.SHEET_NAME}!A:J`, values);
  const updatedRange = res.updates.updatedRange; // pl. "Beosztás!A5:J5"
  const match = updatedRange.match(/![A-Z]+(\d+)/);
  return parseInt(match[1], 10);
}

async function syncCalendarForRow(formRow, existing, rowNumber) {
  const eventMap = existing ? Object.assign({}, existing.eventMap) : {};
  const existingEventId = eventMap[userEmail] || null;

  const guestEmails = CFG.PARTICIPANTS
    .filter((p) => formRow[p.key])
    .map((p) => p.email);

  const newEventId = await upsertCalendarEvent(existingEventId, formRow, guestEmails);
  eventMap[userEmail] = newEventId;

  await sheetsUpdate(`${CFG.SHEET_NAME}!K${rowNumber}:L${rowNumber}`, [[true, JSON.stringify(eventMap)]]);
}

// ---------------------------------------------------------------------------
// Calendar API
// ---------------------------------------------------------------------------

async function upsertCalendarEvent(existingEventId, formRow, guestEmails) {
  const body = {
    summary: CFG.EVENT_TITLE,
    location: formRow.location || "",
    description: formRow.note || "",
    colorId: "9", // kék (Blueberry)
    start: { dateTime: naiveDateToRfc3339NoZone(formRow.start), timeZone: CFG.TIME_ZONE },
    end: { dateTime: naiveDateToRfc3339NoZone(formRow.end), timeZone: CFG.TIME_ZONE },
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: CFG.REMINDER_MINUTES }] },
    attendees: guestEmails.map((email) => ({ email }))
  };

  let eventId = existingEventId;

  if (eventId) {
    const checkRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (checkRes.status === 404 || checkRes.status === 410) {
      eventId = null; // az esemény törölve lett a naptárból -> újat hozunk létre
    } else if (!checkRes.ok) {
      throw new Error("Calendar API hiba (ellenőrzés): " + checkRes.status);
    }
  }

  const url = eventId
    ? `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}?sendUpdates=all`
    : `https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all`;

  const res = await fetch(url, {
    method: eventId ? "PUT" : "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) throw new Error("Calendar API hiba (mentés): " + res.status);
  const data = await res.json();
  return data.id;
}

// ---------------------------------------------------------------------------
// Online / offline állapot
// ---------------------------------------------------------------------------

function updateOnlineStatus() {
  el.offlineBanner.classList.toggle("hidden", navigator.onLine);
}
window.addEventListener("online", updateOnlineStatus);
window.addEventListener("offline", updateOnlineStatus);
updateOnlineStatus();

// ---------------------------------------------------------------------------
// Service worker regisztráció
// ---------------------------------------------------------------------------

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch((err) => {
      console.warn("Service worker regisztráció sikertelen:", err);
    });
  });
}

// ---------------------------------------------------------------------------
// Indítás
// ---------------------------------------------------------------------------

window.addEventListener("load", () => {
  // A Google Identity Services script betöltése aszinkron; kis késleltetéssel
  // próbáljuk inicializálni, ha esetleg még nem érkezett volna meg.
  const tryInit = () => {
    if (window.google && google.accounts && google.accounts.oauth2) {
      initAuth();
    } else {
      setTimeout(tryInit, 200);
    }
  };
  tryInit();
});

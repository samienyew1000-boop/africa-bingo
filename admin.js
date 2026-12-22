"use strict";

const ADMIN_STATE_KEY = "mega-bingo-admin-state-v1";
const ADMIN_SETTINGS_KEY = "mega-bingo-admin-settings-v1";
const ROOM_CATALOG_KEY = "mega-bingo-room-catalog-v1";
const ROOM_LIFECYCLE_KEY = "mega-bingo-room-lifecycle-v1";
const WINNING_PATTERN_OPTIONS = Object.freeze(["1", "2", "3", "4", "full-house"]);

const ADMIN_AUTH_CONFIG = {
  validUsers: [
    "admin", "helen", "0941434534", "+251941434534", "941434534",
    "765609989", "8722398377", "5663531258", "samtesfa19", "megabingo1bot", "megabingo"
  ],
  password: "ASD12@12",
  fallbackPassword: "ASD12@12",
};

function checkAdminAuth() {
  return (
    sessionStorage.getItem("lb_admin_auth") === "true" ||
    localStorage.getItem("lb_admin_auth") === "true"
  );
}

function updateAdminUIAuth(isAuthenticated, username = "") {
  const overlay = $("admin-login-overlay");
  const shell = $("admin-shell");
  if (!overlay || !shell) return;

  if (isAuthenticated) {
    overlay.hidden = true;
    shell.style.display = "";
    document.querySelectorAll(".admin-brand-mark").forEach(bm => bm.textContent = "MB");
    document.querySelectorAll(".admin-brand strong, .admin-login-brand strong").forEach(bt => bt.textContent = "Mega Bingo");
    if (username) {
      let cleanUser = username.replace(/Africabin/gi, "Megabin").replace(/Africa/gi, "Mega").replace(/Waliyabin/gi, "Megabin").replace(/Waliya/gi, "Mega");
      const displayUser = cleanUser.startsWith("@") || /^\+?\d+$/.test(cleanUser) ? cleanUser : "@" + cleanUser;
      if ($("admin-user-name")) $("admin-user-name").textContent = displayUser;
      if ($("admin-user-role")) $("admin-user-role").textContent = `Super administrator (${displayUser})`;
      if ($("admin-user-avatar")) $("admin-user-avatar").textContent = initials(displayUser) || "AM";
    }
    syncAdminWithServer();
  } else {
    sessionStorage.removeItem("lb_admin_auth");
    sessionStorage.removeItem("lb_admin_token");
    sessionStorage.removeItem("lb_admin_password");
    sessionStorage.removeItem("lb_admin_user");
    localStorage.removeItem("lb_admin_auth");
    localStorage.removeItem("lb_admin_token");
    localStorage.removeItem("lb_admin_password");
    localStorage.removeItem("lb_admin_user");

    overlay.hidden = false;
    shell.style.display = "none";
    if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.stopAdminPoll) {
      LuckyBingoAPI.stopAdminPoll();
    }
    const userInp = $("admin-login-username");
    if (userInp) {
      if (!userInp.value) userInp.value = "admin";
      setTimeout(() => $("admin-login-password")?.focus(), 50);
    }
  }
}

const $ = (id) => document.getElementById(id);

const DEFAULT_STATE = {
  metrics: {
    totalPlayers: 0,
    verifiedPlayers: 0,
    newPlayers: 0,
    blockedPlayers: 0,
    idlePlayers: 0,
    processedToday: 0,
  },
  rooms: [
    {
      id: "10",
      stake: 10,
      players: 0,
      status: "waiting",
      enabled: true,
      roundId: "#LB-24090",
      prizePool: 0,
      lastCall: "—",
      called: [],
      color: "green",
    },
  ],
  transactions: [],
  players: [],
  activities: [
    { kind: "finance", symbol: "↗", text: "Approved a deposit request for Hana Tesfaye", time: "8 min ago" },
    { kind: "game", symbol: "◉", text: "Started round #LB-24091 in the 20 ETB room", time: "14 min ago" },
    { kind: "security", symbol: "!", text: "Blocked player account LB-00384", time: "27 min ago" },
    { kind: "finance", symbol: "↙", text: "Paid 1,800 ETB in withdrawal requests", time: "42 min ago" },
    { kind: "game", symbol: "✦", text: "The 10 ETB room reached 100 players", time: "1 hour ago" },
  ],
};

const DEFAULT_SETTINGS = {
  commission: 20,
  threshold: 10,
  countdown: 60,
  winningPattern: "2",
  startingBonus: 10,
  startingBonusEnabled: true,
  autoCall: true,
  maintenance: false,
  transactionAlerts: true,
  largeWithdrawal: true,
  timeout: "60",
  depositTelebirrPhone: "0941434534",
  depositTelebirrName: "helen",
  depositCbeBirrPhone: "",
  depositCbeBirrName: "",
  depositMpesaPhone: "",
  depositMpesaName: "",
};

let state = loadState();
let settings = loadSettings();
let selectedLiveRoomId = state.rooms[0]?.id || "";
let transactionFilter = "all";
let transactionQuery = "";
let transactionStatusFilter = "all";
let playerQuery = "";
let playerStatusFilter = "all";
let currentReportRange = "last7days";
let liveTimer = null;
let toastTimer = null;

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

const REAL_ROOM_PLAYERS_KEY = "lucky-bingo-real-room-players-v2";

function getRealRoomParticipants() {
  try {
    const data = JSON.parse(localStorage.getItem(REAL_ROOM_PLAYERS_KEY) || "{}");
    return typeof data === "object" && data !== null ? data : {};
  } catch (e) {
    return {};
  }
}

function sanitizeRoomCatalog(rooms) {
  if (!Array.isArray(rooms)) return copy(DEFAULT_STATE.rooms);
  const participants = getRealRoomParticipants();
  return rooms.map((room) => {
    const realList = Array.isArray(participants[String(room.id)]) ? participants[String(room.id)] : [];
    const count = realList.length;
    return {
      ...room,
      players: count,
      prizePool: count * (Number(room.stake) || 0),
      status: room.status === "paused" ? "paused" : (count > 0 ? (room.status === "waiting" ? "waiting" : room.status) : "waiting"),
    };
  });
}

function syncRoomsWithRealParticipants() {
  // Authoritative server state only: do not override rooms from local storage.
}

function loadRoomCatalog(legacyRooms = null) {
  try {
    const savedCatalog = JSON.parse(localStorage.getItem(ROOM_CATALOG_KEY) || "null");
    if (Array.isArray(savedCatalog)) {
      const sanitized = sanitizeRoomCatalog(savedCatalog);
      localStorage.setItem(ROOM_CATALOG_KEY, JSON.stringify(sanitized));
      return sanitized;
    }

    if (Array.isArray(legacyRooms)) {
      const migratedRooms = sanitizeRoomCatalog(legacyRooms);
      localStorage.setItem(ROOM_CATALOG_KEY, JSON.stringify(migratedRooms));
      return migratedRooms;
    }
  } catch (error) {
    // Fall back to the legacy admin state or defaults when storage is unavailable.
  }
  const defaults = copy(DEFAULT_STATE.rooms);
  try {
    localStorage.setItem(ROOM_CATALOG_KEY, JSON.stringify(defaults));
  } catch (e) {}
  return defaults;
}

const PLAYER_BALANCES_KEY = "mega-bingo-player-balances-v1";

function loadPlayerBalances() {
  try {
    return JSON.parse(localStorage.getItem(PLAYER_BALANCES_KEY) || localStorage.getItem("waliya-bingo-player-balances-v1") || "{}");
  } catch (e) {
    return {};
  }
}

function savePlayerBalance(playerId, newBalance) {
  try {
    const balances = loadPlayerBalances();
    balances[String(playerId)] = Number(newBalance);
    localStorage.setItem(PLAYER_BALANCES_KEY, JSON.stringify(balances));
  } catch (e) {}

  if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminUser) {
    LuckyBingoAPI.updateAdminUser(playerId, { balance: Number(newBalance) }).catch(() => {});
  }
}

function getLiveTelegramPlayers() {
  if (Array.isArray(window.LUCKY_BINGO_PLAYERS)) {
    return copy(window.LUCKY_BINGO_PLAYERS);
  }
  return [];
}

// Purge any stale legacy local transactions from previous sessions
try {
  const _rawAdmin = JSON.parse(localStorage.getItem(ADMIN_STATE_KEY) || "null");
  if (_rawAdmin && _rawAdmin.transactions) {
    delete _rawAdmin.transactions;
    localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(_rawAdmin));
  }
} catch (e) {}

function loadState() {
  let rawInitial = [];
  try {
    const cached = JSON.parse(localStorage.getItem("lb_admin_cached_players") || "[]");
    if (Array.isArray(cached) && cached.length > 0) rawInitial = cached;
  } catch (e) {}
  const initialPlayers = rawInitial.length > 0
    ? rawInitial.map((p) => {
        const uid = String(p.userId || p.id).replace(/^TG-/, "");
        const rawP = p.phone && p.phone !== "N/A" && p.phone !== "—" ? p.phone : "";
        return {
          id: uid,
          userId: uid,
          name: p.name || `Player ${uid.slice(-4)}`,
          email: p.email || "",
          phone: rawP || "—",
          rawPhone: rawP,
          username: p.username ? String(p.username).replace(/^@/, "") : "",
          password: p.password || "",
          role: p.role || "player",
          balance: Number(p.balance) || 0,
          bonusBalance: Number(p.bonusBalance || p.bonus_balance) || 0,
          games: Number(p.games) || 0,
          lastActive: p.lastActive || "Recently",
          status: p.status || "active",
          avatar: p.avatar || "blue",
          verified: Boolean(p.verified ?? true),
          joined: p.joined || "Recent",
          activeRoom: p.activeRoom || "Lobby",
          source: p.source || "telegram",
        };
      })
    : [];

  return {
    ...copy(DEFAULT_STATE),
    metrics: {
      totalPlayers: initialPlayers.length,
      verifiedPlayers: initialPlayers.length,
      newPlayers: initialPlayers.length,
      blockedPlayers: 0,
      idlePlayers: 0,
      processedToday: 0,
    },
    rooms: copy(DEFAULT_STATE.rooms),
    transactions: [],
    players: initialPlayers,
    activities: copy(DEFAULT_STATE.activities),
  };
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_SETTINGS_KEY) || "null") || {};
    const loaded = { ...DEFAULT_SETTINGS, ...saved };
    loaded.winningPattern = WINNING_PATTERN_OPTIONS.includes(String(loaded.winningPattern))
      ? String(loaded.winningPattern)
      : DEFAULT_SETTINGS.winningPattern;
    return loaded;
  } catch (error) {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveState() {
  const toSave = { ...state, transactions: [] };
  localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(toSave));
  localStorage.setItem(ROOM_CATALOG_KEY, JSON.stringify(state.rooms));
}

function saveSettings() {
  localStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify(settings));
  window.LUCKY_BINGO_PAYMENT_METHODS = {
    Telebirr: {
      accountName: settings.depositTelebirrName || "helen",
      accountNumber: settings.depositTelebirrPhone || "0941434534",
    },
    "CBE Birr": {
      accountName: settings.depositCbeBirrName || "",
      accountNumber: settings.depositCbeBirrPhone || "",
    },
  };
}

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function fmt(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function money(value) {
  return `${fmt(value)} ETB`;
}

function initials(name) {
  if (!name) return "PL";
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "PL";
  return (
    parts
      .slice(0, 2)
      .map((part) => {
        const chars = Array.from(part);
        return chars[0] || "";
      })
      .join("")
      .toUpperCase() || "PL"
  );
}

function currentRoom() {
  return state.rooms.find((room) => room.id === selectedLiveRoomId) || state.rooms[0] || null;
}

function pendingTransactions() {
  return state.transactions.filter((transaction) => transaction.status === "pending");
}

function addActivity(text, kind = "finance", symbol = "•") {
  state.activities.unshift({ kind, symbol, text, time: "just now" });
  state.activities = state.activities.slice(0, 12);
  saveState();
}

function showToast(text, kind = "success") {
  const toast = $("admin-toast");
  if (!toast) return;
  toast.textContent = text;
  toast.className = `admin-toast is-${kind}`;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2600);
}

function showSection(name, updateHash = true) {
  const isDepositShortcut = name === "deposit-accounts";
  const valid = ["overview", "live", "transactions", "players", "reports", "settings"];
  const page = isDepositShortcut ? "settings" : (valid.includes(name) ? name : "overview");
  document.querySelectorAll(".admin-section").forEach((section) => {
    section.classList.toggle("is-active", section.dataset.page === page);
  });
  document.querySelectorAll(".admin-nav-link[data-section]").forEach((link) => {
    link.classList.toggle("is-active", link.dataset.section === (isDepositShortcut ? "deposit-accounts" : page));
  });
  const label = document.querySelector(`.admin-nav-link[data-section="${isDepositShortcut ? "deposit-accounts" : page}"] span:last-child`);
  if ($("current-section-label")) $("current-section-label").textContent = label ? label.textContent : (isDepositShortcut ? "Deposit Accounts" : page);
  if (updateHash && window.location.hash !== `#${name}`) history.replaceState(null, "", `#${name}`);
  if (isDepositShortcut) {
    setTimeout(() => {
      document.getElementById("settings-deposit-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  }
  if (page === "live") {
    renderLive();
    startLiveTimer();
  } else {
    stopLiveTimer();
  }
  if (page === "reports") {
    renderReports();
  }
  $("admin-sidebar")?.classList.remove("is-open");
}

function renderDashboard() {
  syncRoomsWithRealParticipants();
  const online = state.rooms.filter((room) => room.status === "live" && room.enabled).reduce((total, room) => total + room.players, 0);
  $("stat-players").textContent = fmt(state.metrics.totalPlayers);
  $("stat-online").textContent = fmt(online);
  $("stat-revenue").innerHTML = `${fmt(state.metrics.processedToday)} <small>ETB</small>`;
  $("stat-attention").textContent = String(pendingTransactions().length);
  $("active-count").textContent = fmt(Math.max(0, state.metrics.totalPlayers - state.metrics.blockedPlayers - state.metrics.idlePlayers));
  $("idle-count").textContent = fmt(state.metrics.idlePlayers);
  $("blocked-count").textContent = fmt(state.metrics.blockedPlayers);
  $("active-percent").textContent = String(Math.round(((state.metrics.totalPlayers - state.metrics.blockedPlayers) / state.metrics.totalPlayers) * 100));
  $("player-donut").style.background = `conic-gradient(#3e8de5 0 ${Math.max(0, 100 - state.metrics.idlePlayers / state.metrics.totalPlayers * 100 - state.metrics.blockedPlayers / state.metrics.totalPlayers * 100)}%, #f2b84b ${Math.max(0, 100 - state.metrics.idlePlayers / state.metrics.totalPlayers * 100 - state.metrics.blockedPlayers / state.metrics.totalPlayers * 100)}% ${Math.max(0, 100 - state.metrics.blockedPlayers / state.metrics.totalPlayers * 100)}%, #e56a76 ${Math.max(0, 100 - state.metrics.blockedPlayers / state.metrics.totalPlayers * 100)}% 100%)`;
  $("nav-live-badge").textContent = String(state.rooms.filter((room) => room.status === "live").length);
  $("nav-transaction-badge").textContent = String(pendingTransactions().length);
  $("notification-count").textContent = String(Math.min(9, Math.max(1, pendingTransactions().length)));
  $("queue-total").textContent = String(pendingTransactions().length);
  $("queue-age").textContent = pendingTransactions().length ? "oldest 18m" : "queue clear";
  $("dashboard-round-label").textContent = currentRoom() ? `Round ${currentRoom().roundId} in progress` : "No active round";
  renderDashboardRooms();
  renderDashboardTransactions();
  renderActivity();
}

function renderDashboardRooms() {
  const container = $("dashboard-rooms");
  if (!container) return;
  container.innerHTML = state.rooms.map((room) => {
    const statusLabel = room.status === "live" ? `Calling ${room.lastCall}` : room.status === "paused" ? "Paused by admin" : "Waiting for players";
    const statusClass = room.status === "live" ? "is-live" : room.status === "waiting" ? "is-waiting" : "is-paused";
    return `<div class="admin-room-row"><i class="admin-room-color admin-room-color-${escapeHTML(room.color)}"></i><div class="admin-room-copy"><strong>${money(room.stake)} room</strong><span>${escapeHTML(statusLabel)}</span></div><div class="admin-room-players"><span>${fmt(room.players)}</span><small>players</small></div><span class="admin-room-status ${statusClass}">${room.status === "live" ? "Live" : room.status === "paused" ? "Paused" : "Waiting"}</span></div>`;
  }).join("");
}

function renderDashboardTransactions() {
  const container = $("dashboard-transactions");
  if (!container) return;
  const rows = pendingTransactions().slice(0, 4);
  container.innerHTML = rows.length ? rows.map((transaction) => `<div class="admin-mini-transaction"><span class="admin-mini-icon is-${transaction.type}">${transaction.type === "deposit" ? "↗" : "↙"}</span><div class="admin-mini-copy"><strong>${escapeHTML(transaction.player)}</strong><span>${escapeHTML(transaction.type)} · ${escapeHTML(transaction.requested)}</span></div><strong class="admin-mini-amount">${money(transaction.amount)}</strong></div>`).join("") : `<p class="admin-empty-note">No requests are waiting for review.</p>`;
}

function renderActivity() {
  const container = $("activity-list");
  if (!container) return;
  container.innerHTML = state.activities.length ? state.activities.slice(0, 5).map((activity) => `<div class="admin-activity-item"><span class="admin-activity-icon is-${escapeHTML(activity.kind)}">${escapeHTML(activity.symbol)}</span><div class="admin-activity-copy">${escapeHTML(activity.text)}</div><time>${escapeHTML(activity.time)}</time></div>`).join("") : `<p class="admin-empty-note">Activity will appear here as actions are taken.</p>`;
}

function roomStatusLabel(status) {
  if (status === "live") return "LIVE";
  if (status === "paused") return "PAUSED";
  return "WAITING";
}

function renderLive() {
  const room = currentRoom();
  const tabs = $("live-room-tabs");
  if (!room) {
    tabs.innerHTML = '<p class="admin-empty-note">Add a room to begin managing bingo rounds.</p>';
    $("live-room-management").innerHTML = '<p class="admin-empty-note">No rooms configured yet.</p>';
    return;
  }
  selectedLiveRoomId = room.id;
  tabs.innerHTML = state.rooms.map((item) => `<button type="button" class="admin-room-tab${item.id === room.id ? " is-active" : ""}" data-live-room="${escapeHTML(item.id)}">${money(item.stake)} room <span>· ${item.status === "live" ? "Live" : item.status === "paused" ? "Paused" : "Waiting"}</span></button>`).join("");
  $("live-room-title").textContent = `${room.stake} ETB room`;
  $("live-round-state").className = `admin-round-state ${room.status === "paused" ? "is-paused" : room.status === "live" ? "is-live" : "is-paused"}`;
  $("live-round-state").innerHTML = `<i></i> ${roomStatusLabel(room.status)}`;
  $("live-call-ball").textContent = room.lastCall || "—";
  $("live-call-count").textContent = String(room.called.length);
  $("live-round-progress").style.width = `${Math.min(100, Math.round(room.called.length / 75 * 100))}%`;
  $("live-round-id").textContent = room.roundId;
  $("live-prize-pool").textContent = money(room.prizePool);
  $("live-player-count").textContent = fmt(room.players);
  $("live-card-count").textContent = fmt(room.players);
  $("live-callers").textContent = String(Math.max(1, Math.round(room.players / 27)));
  $("live-average-call").textContent = room.status === "live" ? "01:42" : "—";
  $("toggle-round-button").textContent = room.status === "live" ? "Pause round" : room.status === "paused" ? "Resume round" : "Start round";
  $("toggle-round-button").disabled = room.status === "waiting" && !room.enabled;
  renderCallHistory(room);
  renderRoomManagement();
}

function renderCallHistory(room) {
  const history = $("live-call-history");
  const values = room.called.slice(-10).reverse();
  history.innerHTML = values.length ? values.map((value) => `<span class="admin-call-ball">${escapeHTML(value)}</span>`).join("") : `<p class="admin-empty-note">No numbers have been called yet.</p>`;
  $("call-history-note").textContent = values.length ? `${values.length} most recent calls · newest first` : "Most recent calls appear here.";
}

function renderRoomManagement() {
  const container = $("live-room-management");
  if (!container) return;
  container.innerHTML = state.rooms.length
    ? state.rooms.map((room) => `<div class="admin-management-row"><div class="admin-management-room-copy"><strong>${money(room.stake)} room</strong><span>${fmt(room.players)} players · ${room.status === "live" ? "Live" : room.status === "paused" ? "Paused" : "Waiting"}</span></div><button type="button" class="admin-room-toggle${room.enabled ? " is-on" : ""}" data-room-toggle="${escapeHTML(room.id)}" aria-label="${room.enabled ? "Disable" : "Enable"} ${room.stake} ETB room"></button><button type="button" class="admin-room-remove" data-room-remove="${escapeHTML(room.id)}" aria-label="Remove ${room.stake} ETB room">Remove</button></div>`).join("")
    : '<p class="admin-empty-note">No rooms configured yet.</p>';
}

function makeRoomId(stake) {
  const base = String(Math.max(1, Math.round(Number(stake) || 0)));
  if (!state.rooms.some((room) => String(room.id) === base)) return base;
  let suffix = 2;
  while (state.rooms.some((room) => String(room.id) === `${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

function addRoomFromForm(event) {
  event.preventDefault();
  const stake = Math.max(1, Math.round(Number($("room-add-stake").value) || 0));
  const players = Math.max(0, Math.floor(Number($("room-add-players").value) || 0));
  if (!stake) {
    showToast("Enter a valid room stake.", "error");
    return;
  }
  if (state.rooms.some((room) => Number(room.stake) === stake)) {
    showToast(`${stake} ETB room already exists.`, "error");
    return;
  }
  const room = {
    id: makeRoomId(stake),
    stake,
    players,
    status: "waiting",
    enabled: true,
    roundId: `#LB-${24090 + state.rooms.length + 1}`,
    lifecycleVersion: 1,
    prizePool: stake * players,
    lastCall: "—",
    called: [],
    color: ["blue", "orange", "purple", "green", "pink"][state.rooms.length % 5],
  };
  state.rooms.push(room);
  selectedLiveRoomId = room.id;
  addActivity(`Added a ${stake} ETB room`, "game", "+");
  saveState();
  event.target.reset();
  $("room-add-players").value = "0";
  renderAll();
  showSection("live");
  showToast(`${stake} ETB room added to the player lobby.`);
}

function clearRoomLifecycle(roomId) {
  try {
    const savedLifecycle = JSON.parse(localStorage.getItem(ROOM_LIFECYCLE_KEY) || "null");
    if (!savedLifecycle || typeof savedLifecycle !== "object" || Array.isArray(savedLifecycle)) return;
    delete savedLifecycle[String(roomId)];
    localStorage.setItem(ROOM_LIFECYCLE_KEY, JSON.stringify(savedLifecycle));
  } catch (error) {
    // Room removal remains authoritative even if supplemental lifecycle storage is unavailable.
  }
}

function removeRoom(roomId) {
  const room = state.rooms.find((item) => String(item.id) === String(roomId));
  if (!room) return;
  state.rooms = state.rooms.filter((item) => String(item.id) !== String(roomId));
  clearRoomLifecycle(roomId);
  if (String(selectedLiveRoomId) === String(roomId)) selectedLiveRoomId = state.rooms[0]?.id || "";
  addActivity(`Removed the ${room.stake} ETB room`, "game", "−");
  saveState();
  renderAll();
  showToast(`${room.stake} ETB room removed from the player lobby.`);
}

function randomCall(room) {
  const used = new Set(room.called);
  const letters = ["B", "I", "N", "G", "O"];
  const ranges = [[1, 15], [16, 30], [31, 45], [46, 60], [61, 75]];
  const available = [];
  ranges.forEach(([low, high], index) => {
    for (let value = low; value <= high; value++) {
      const label = `${letters[index]}-${value}`;
      if (!used.has(label)) available.push(label);
    }
  });
  const call = available[Math.floor(Math.random() * available.length)] || "—";
  if (call !== "—") {
    room.called.push(call);
    room.lastCall = call;
  }
  return call;
}

function callNext() {
  const room = currentRoom();
  if (!room || room.status !== "live") {
    showToast("Resume a live round before calling a number.", "error");
    return;
  }
  const call = randomCall(room);
  saveState();
  renderLive();
  renderDashboard();
  addActivity(`Called ${call} in the ${room.stake} ETB room`, "game", "◉");
  showToast(`${call} called in the ${room.stake} ETB room.`);
}

function startLiveTimer() {
  stopLiveTimer();
  if (!settings.autoCall) return;
  const interval = Number($("call-interval")?.value || 8) * 1000;
  liveTimer = setInterval(() => {
    const room = currentRoom();
    if (room && room.status === "live" && document.querySelector("#admin-live.is-active")) {
      randomCall(room);
      saveState();
      renderLive();
      renderDashboard();
    }
  }, interval);
}

function stopLiveTimer() {
  if (liveTimer !== null) {
    clearInterval(liveTimer);
    liveTimer = null;
  }
}

function startNewRound(room = currentRoom()) {
  if (!room) return;
  const roundNumber = Number(String(room.roundId).replace(/\D/g, "")) || 24090;
  room.roundId = `#LB-${roundNumber + 1}`;
  room.lifecycleVersion = Number(room.lifecycleVersion || 0) + 1;
  room.called = [];
  room.lastCall = "—";
  room.status = "live";
  room.prizePool = (Number(room.players) || 0) * (Number(room.stake) || 0);
  addActivity(`Started ${room.roundId} in the ${room.stake} ETB room`, "game", "◉");
  if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminRoom) {
    LuckyBingoAPI.updateAdminRoom(room.id, "force_countdown", { countdown_secs: 60 }).catch(() => {});
  }
  saveState();
  renderAll();
  showSection("live");
  showToast(`${room.stake} ETB room is live with a fresh round.`);
}

function toggleRound() {
  const room = currentRoom();
  if (!room) return;
  if (room.status === "waiting") {
    startNewRound(room);
    return;
  }
  const nextPaused = room.status === "live";
  room.status = nextPaused ? "paused" : "live";
  addActivity(`${room.status === "paused" ? "Paused" : "Resumed"} ${room.stake} ETB room ${room.roundId}`, "game", room.status === "paused" ? "Ⅱ" : "▶");
  if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminRoom) {
    LuckyBingoAPI.updateAdminRoom(room.id, nextPaused ? "pause" : "resume").catch(() => {});
  }
  saveState();
  renderAll();
  showToast(`${room.stake} ETB room ${room.status === "live" ? "resumed" : "paused"}.`);
}

function endRound() {
  const room = currentRoom();
  if (!room) return;
  room.lifecycleVersion = Number(room.lifecycleVersion || 0) + 1;
  room.status = "waiting";
  addActivity(`Ended ${room.roundId} in the ${room.stake} ETB room`, "game", "■");
  if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminRoom) {
    LuckyBingoAPI.updateAdminRoom(room.id, "reset").catch(() => {});
  }
  saveState();
  renderAll();
  showToast(`${room.stake} ETB round ended. Payout review is ready.`);
}

function renderTransactions() {
  const table = $("transactions-table");
  if (!table) return;
  const filtered = state.transactions.filter((transaction) => {
    const matchesType = transactionFilter === "all" || transactionFilter === "processed" ? transactionFilter !== "processed" || transaction.status !== "pending" : transaction.type === transactionFilter;
    const matchesStatus = transactionStatusFilter === "all" || transaction.status === transactionStatusFilter;
    const haystack = `${transaction.id} ${transaction.player} ${transaction.playerId} ${transaction.method} ${transaction.amount}`.toLowerCase();
    return matchesType && matchesStatus && (!transactionQuery || haystack.includes(transactionQuery));
  });
  document.querySelectorAll("[data-transaction-filter]").forEach((button) => button.classList.toggle("is-active", button.dataset.transactionFilter === transactionFilter));
  const pendingCount = state.transactions.filter((item) => item.status === "pending").length;
  $("filter-all-count").textContent = String(pendingCount);
  $("filter-deposit-count").textContent = String(state.transactions.filter((item) => item.type === "deposit" && item.status === "pending").length);
  $("filter-withdraw-count").textContent = String(state.transactions.filter((item) => item.type === "withdraw" && item.status === "pending").length);
  const navBadge = $("nav-transaction-badge");
  if (navBadge) {
    navBadge.textContent = String(pendingCount);
    navBadge.style.display = pendingCount > 0 ? "" : "none";
  }
  $("transaction-result-count").textContent = `Showing ${filtered.length} request${filtered.length === 1 ? "" : "s"}`;
  table.innerHTML = filtered.length ? filtered.map(transactionRow).join("") : `<tr><td colspan="7"><p class="admin-empty-note">No transactions match these filters.</p></td></tr>`;
  renderFinanceSummary();
}

function transactionRow(transaction) {
  const isPending = transaction.status === "pending";
  const statusLabel = transaction.status.charAt(0).toUpperCase() + transaction.status.slice(1);
  const action = isPending ? `<button type="button" class="admin-table-action is-approve" data-transaction-action="approve" data-id="${escapeHTML(transaction.id)}">✓ Approve</button><button type="button" class="admin-table-action is-reject" data-transaction-action="reject" data-id="${escapeHTML(transaction.id)}">× Reject</button>` : `<span class="admin-small-muted">${escapeHTML(transaction.processedAt || "Processed")}</span>`;
  return `<tr><td><div class="admin-player-cell"><span class="admin-player-avatar avatar-${escapeHTML(playerForTransaction(transaction).avatar)}">${initials(transaction.player)}</span><span><strong>${escapeHTML(transaction.player)}</strong><small>${escapeHTML(transaction.id)}</small></span></div></td><td>${transaction.type === "deposit" ? "Deposit" : "Withdrawal"}</td><td>${escapeHTML(transaction.method)}</td><td><strong class="admin-table-amount is-${transaction.type}">${transaction.type === "withdraw" ? "−" : "+"}${money(transaction.amount)}</strong></td><td>${escapeHTML(transaction.requested)}</td><td><span class="admin-status-pill is-${escapeHTML(transaction.status)}">${escapeHTML(statusLabel)}</span></td><td><div class="admin-table-actions">${action}</div></td></tr>`;
}

function playerForTransaction(transaction) {
  return state.players.find((player) => player.id === transaction.playerId) || { avatar: "blue" };
}

function renderFinanceSummary() {
  const pending = pendingTransactions();
  const deposits = pending.filter((transaction) => transaction.type === "deposit");
  const withdrawals = pending.filter((transaction) => transaction.type === "withdraw");
  $("finance-deposits").innerHTML = `${fmt(deposits.reduce((sum, transaction) => sum + transaction.amount, 0))} <small>ETB</small>`;
  $("finance-withdrawals").innerHTML = `${fmt(withdrawals.reduce((sum, transaction) => sum + transaction.amount, 0))} <small>ETB</small>`;
  $("finance-processed").innerHTML = `${fmt(state.metrics.processedToday)} <small>ETB</small>`;
  $("finance-deposit-count").textContent = `${deposits.length} request${deposits.length === 1 ? "" : "s"}`;
  $("finance-withdrawal-count").textContent = `${withdrawals.length} request${withdrawals.length === 1 ? "" : "s"}`;
}

function updateTransaction(id, nextStatus) {
  const transaction = state.transactions.find((item) => item.id === id);
  if (!transaction || transaction.status !== "pending") return;
  transaction.status = nextStatus;
  transaction.processedAt = "just now";
  const amount = Number(transaction.amount) || 0;

  // Find corresponding player record with flexible matching
  const cleanTxPhone = (transaction.phone || "").replace(/[\s\-()]+/g, "").slice(-9);
  let player = state.players.find((p) => {
    if (transaction.userId && String(p.id) === String(transaction.userId)) return true;
    if (transaction.user_id && String(p.id) === String(transaction.user_id)) return true;
    if (transaction.playerId && String(p.id) === String(transaction.playerId)) return true;
    if (cleanTxPhone && p.phone && p.phone.replace(/[\s\-()]+/g, "").endsWith(cleanTxPhone)) return true;
    if (transaction.player && p.name && p.name.toLowerCase() === transaction.player.toLowerCase()) return true;
    return false;
  });

  const curMobileUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser) ? LuckyBingoAPI.getMobileUser() : null;
  const isCurrentActiveUser = Boolean(curMobileUser && (
    (transaction.userId && String(curMobileUser.id) === String(transaction.userId)) ||
    (transaction.user_id && String(curMobileUser.id) === String(transaction.user_id)) ||
    (cleanTxPhone && curMobileUser.phone && curMobileUser.phone.replace(/[\s\-()]+/g, "").endsWith(cleanTxPhone))
  ));

  const curLocalBal = Number(localStorage.getItem("mega-bingo-balance") || localStorage.getItem("waliya-bingo-balance") || localStorage.getItem("lucky-bingo-balance") || 0);

  if (nextStatus === "approved") {
    state.metrics.processedToday = (Number(state.metrics.processedToday) || 0) + amount;

    if (transaction.type === "deposit") {
      const bonus = amount >= 100 ? Math.floor(amount * 0.2) : 0;
      const totalCredit = amount + bonus;
      if (player) {
        player.balance = (Number(player.balance) || 0) + totalCredit;
      }
      if (isCurrentActiveUser) {
        const nextBal = curLocalBal + totalCredit;
        localStorage.setItem("mega-bingo-balance", String(nextBal));
      }
    } else if (transaction.type === "withdraw") {
      if (!transaction.heldFromBalance && !transaction.deducted) {
        if (player) {
          player.balance = Math.max(0, (Number(player.balance) || 0) - amount);
        }
        if (isCurrentActiveUser) {
          const nextBal = Math.max(0, curLocalBal - amount);
          localStorage.setItem("mega-bingo-balance", String(nextBal));
        }
      }
    }
  } else if (nextStatus === "rejected") {
    if (transaction.type === "withdraw" && (transaction.heldFromBalance || transaction.deducted)) {
      if (player) {
        player.balance = (Number(player.balance) || 0) + amount;
      }
      if (isCurrentActiveUser) {
        const nextBal = curLocalBal + amount;
        localStorage.setItem("mega-bingo-balance", String(nextBal));
      }
    }
  }

  addActivity(
    `${nextStatus === "approved" ? "Approved" : "Rejected"} ${transaction.type} request ${transaction.id} for ${transaction.player} (${fmt(amount)} ETB)`,
    "finance",
    nextStatus === "approved" ? "✓" : "×"
  );
  if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminTransaction) {
    const apiAction = nextStatus === "approved" ? "approve" : "reject";
    LuckyBingoAPI.updateAdminTransaction(transaction.id, apiAction).then((res) => {
      if (res && res.error) {
        console.warn("[API] Transaction sync notice:", res.error);
      }
      if (res && res.user) {
        const uId = String(res.user.id);
        const pIdx = state.players.findIndex(p => String(p.id) === uId || (p.phone && p.phone === res.user.phone));
        if (pIdx !== -1) {
          state.players[pIdx].balance = res.user.balance;
          if (res.user.phone) state.players[pIdx].phone = res.user.phone;
          if (res.user.name) state.players[pIdx].name = res.user.name;
        } else {
          state.players.unshift({
            id: uId,
            userId: uId,
            name: res.user.first_name || res.user.name || `Player ${uId.slice(-4)}`,
            balance: Number(res.user.balance) || 0,
            phone: res.user.phone || "",
            role: res.user.role || "player",
            status: res.user.status || "active",
          });
        }
        if (isCurrentActiveUser) {
          localStorage.setItem("mega-bingo-balance", String(res.user.balance));
        }
        renderPlayers();
      populateBalanceModalPlayers();
        renderDashboard();
        renderFinanceSummary();
      }
    }).catch(() => {});
  }
  saveState();
  renderAll();
  showToast(`${transaction.type === "deposit" ? "Deposit" : "Withdrawal"} of ${fmt(amount)} ETB ${nextStatus}.`);
}

function renderPlayers() {
  const table = $("players-table");
  if (!table) return;

  const normalizePhone = (str) =>
    String(str || "")
      .toLowerCase()
      .replace(/[\s\-()]+/g, "")
      .replace(/^(\+251|251)/, "0");

  const q = (playerQuery || "").trim().toLowerCase();
  const qNorm = normalizePhone(q);
  const qClean = qNorm.replace(/^0/, "");

  const filtered = state.players.filter((player) => {
    const matchesStatus = playerStatusFilter === "all" || player.status === playerStatusFilter;
    if (!matchesStatus) return false;
    if (!q) return true;

    const pPhone = String(player.phone || "").toLowerCase();
    const pPhoneNorm = normalizePhone(pPhone);
    const pPhoneClean = pPhoneNorm.replace(/^0/, "");

    const pRawPhone = String(player.rawPhone || "").toLowerCase();
    const pRawPhoneNorm = normalizePhone(pRawPhone);
    const pRawPhoneClean = pRawPhoneNorm.replace(/^0/, "");

    const pName = String(player.name || "").toLowerCase();
    const pNameNorm = normalizePhone(pName);
    const pNameClean = pNameNorm.replace(/^0/, "");

    const pEmail = String(player.email || "").toLowerCase();
    const pId = String(player.id || "").toLowerCase();
    const pUser = String(player.username || "").toLowerCase();
    const pUserClean = pUser.replace(/^@/, "");

    return (
      pPhone.includes(q) ||
      (qNorm && pPhoneNorm.includes(qNorm)) ||
      (qClean && pPhoneClean.includes(qClean)) ||
      (qNorm && pRawPhoneNorm.includes(qNorm)) ||
      (qClean && pRawPhoneClean.includes(qClean)) ||
      pName.includes(q) ||
      (qNorm && pNameNorm.includes(qNorm)) ||
      (qClean && pNameClean.includes(qClean)) ||
      pEmail.includes(q) ||
      pId.includes(q) ||
      pUser.includes(q) ||
      pUserClean.includes(q)
    );
  });

  const total = state.players.length || state.metrics.totalPlayers || 0;
  const verified = state.players.filter((p) => p.verified).length || total;
  const blocked = state.players.filter((p) => p.status === "blocked").length;
  const thisMonth = new Date().toISOString().slice(0, 7);
  const newMonthCount = state.players.filter((p) => String(p.joined || "").startsWith(thisMonth)).length;
  const newMonth = newMonthCount > 0 ? newMonthCount : (state.metrics.newPlayers || total);

  if ($("player-total-count")) $("player-total-count").textContent = fmt(total);
  if ($("player-verified-count")) $("player-verified-count").textContent = fmt(verified);
  if ($("player-new-count")) $("player-new-count").textContent = fmt(newMonth);
  if ($("player-blocked-count")) $("player-blocked-count").textContent = fmt(blocked);
  if ($("player-result-count")) $("player-result-count").textContent = `Showing ${filtered.length} player${filtered.length === 1 ? "" : "s"}`;

  table.innerHTML = filtered.length
    ? filtered.map(playerRow).join("")
    : `<tr><td colspan="7"><p class="admin-empty-note">No players match this search.</p></td></tr>`;
}

function playerRow(player) {
  const isBlocked = player.status === "blocked";
  const statusLabel = isBlocked ? "Blocked" : "Active";
  const passDisp = player.password
    ? ` <span title="Current Password: ${escapeHTML(player.password)}" style="cursor:help; font-size:11px; color:#4f46e5; background:#eef2ff; padding:1px 5px; border-radius:4px; margin-left:4px;">🔑 ${escapeHTML(player.password)}</span>`
    : "";
  const sourceBadge = player.source === "telegram"
    ? ` <span style="font-size:10px; color:#0284c7; background:#e0f2fe; padding:1px 5px; border-radius:4px; font-weight:700;">✈️ TG</span>`
    : (player.phone && player.phone !== "—"
      ? ` <span style="font-size:10px; color:#16a34a; background:#dcfce7; padding:1px 5px; border-radius:4px; font-weight:700;">📱 App</span>`
      : "");

  const hasPhone = player.phone && player.phone !== "—";
  const phoneDisplay = hasPhone
    ? `<strong style="color:#0f172a; font-size:13.5px; font-family:monospace; font-weight:800; letter-spacing:0.3px;">📱 ${escapeHTML(player.phone)}</strong>`
    : `<span style="color:#94a3b8; font-size:12px; font-style:italic;">⚠️ ስልክ የለም</span>`;

  const phoneBtn = hasPhone
    ? `<button type="button" class="admin-chip-btn" style="padding:1px 5px; font-size:10px; margin-top:3px; align-self:flex-start;" data-player-action="phone" data-id="${escapeHTML(player.id)}" title="Edit Phone Number">✏️ ቀይር</button>`
    : `<button type="button" class="admin-chip-btn" style="padding:1px 6px; font-size:10.5px; margin-top:3px; background:#eff6ff; color:#2563eb; border-color:#bfdbfe; font-weight:800; align-self:flex-start;" data-player-action="phone" data-id="${escapeHTML(player.id)}">📱 + ስልክ ቁጥር</button>`;

  return `<tr>
    <td>
      <div class="admin-player-cell">
        <span class="admin-player-avatar avatar-${escapeHTML(player.avatar || "blue")}">${initials(player.name)}</span>
        <span>
          <strong>${escapeHTML(player.name)}${passDisp}${sourceBadge}</strong>
          <small>ID: ${escapeHTML(player.id)}</small>
        </span>
      </div>
    </td>
    <td>
      <div class="admin-contact-cell" style="display:flex; flex-direction:column; gap:2px;">
        ${phoneDisplay}
        <small style="color:#64748b;">${escapeHTML(player.username ? `@${player.username}` : (player.email || "—"))}</small>
        ${phoneBtn}
      </div>
    </td>
    <td><strong class="admin-table-amount" style="font-size:14.5px; color:#0f172a;">${money(player.balance)}</strong></td>
    <td>${fmt(player.games || 0)}</td>
    <td>${escapeHTML(player.lastActive || "Recently")}</td>
    <td><span class="admin-status-pill is-${escapeHTML(player.status || "active")}">${escapeHTML(statusLabel)}</span></td>
    <td>
      <div style="display:flex; align-items:center; gap:6px; justify-content:flex-end;">
        <button type="button" class="admin-button" style="background:#16a34a; color:#fff; border:none; padding:5px 9px; font-size:12px; font-weight:800; border-radius:6px; cursor:pointer; white-space:nowrap; box-shadow:0 1px 2px rgba(0,0,0,0.06);" data-player-action="balance" data-id="${escapeHTML(player.id)}" title="Deposit / Withdraw for ${escapeHTML(player.name)}">💰 +/-</button>
        <div class="admin-action-menu">
          <button type="button" class="admin-action-menu-button" data-player-menu="${escapeHTML(player.id)}" aria-label="Actions for ${escapeHTML(player.name)}">•••</button>
          <div class="admin-action-menu-list">
            <button type="button" data-player-action="balance" data-id="${escapeHTML(player.id)}">💰 Deposit / Withdraw</button>
            <button type="button" data-player-action="phone" data-id="${escapeHTML(player.id)}">📱 Set / Edit Phone</button>
            <button type="button" data-player-action="password" data-id="${escapeHTML(player.id)}">🔑 Change Password</button>
            <button type="button" data-player-action="edit" data-id="${escapeHTML(player.id)}">✏️ Edit Player</button>
            <button type="button" class="${isBlocked ? "" : "is-danger"}" data-player-action="${isBlocked ? "unblock" : "block"}" data-id="${escapeHTML(player.id)}">
              ${isBlocked ? "✅ Unblock Account" : "🚫 Block Account"}
            </button>
          </div>
        </div>
      </div>
    </td>
  </tr>`;
}

function renderAdminProfile() {
  const admin = window.LUCKY_BINGO_ADMIN || {};
  const nameEl = $("admin-user-name");
  const roleEl = $("admin-user-role");
  const avatarEl = $("admin-user-avatar");

  // Force brand marks and brand names
  document.querySelectorAll(".admin-brand-mark").forEach(bm => bm.textContent = "MB");
  document.querySelectorAll(".admin-brand strong, .admin-login-brand strong").forEach(bt => bt.textContent = "Mega Bingo");

  let adminName = admin.name || "Admin Mega";
  adminName = adminName.replace(/Africa/gi, "Mega").replace(/Waliya/gi, "Mega");
  let adminUname = admin.username || "@megabingo1bot";
  adminUname = adminUname.replace(/Africabin/gi, "Megabin").replace(/Waliyabin/gi, "Megabin");

  if (nameEl) nameEl.textContent = adminName;
  if (roleEl) {
    const idDisp = adminUname.startsWith("@") || /^\+?\d+$/.test(adminUname) ? adminUname : "@" + adminUname;
    roleEl.textContent = `Super administrator (${idDisp})`;
  }
  if (avatarEl) {
    if (/^\+?\d+$/.test(adminName)) {
      avatarEl.textContent = "09";
    } else {
      avatarEl.textContent = initials(adminName) || "AW";
    }
  }
}

function renderReports() {
  const rep = state.reports ? state.reports[currentReportRange] : null;
  if (!rep) return;

  // 1. Net Revenue (20% Profit)
  const netRevenueEl = $("report-net-revenue");
  if (netRevenueEl && rep.summary) {
    netRevenueEl.innerHTML = `${fmt(rep.summary.totalProfit)} <small>ETB</small>`;
  }

  // 2. Room Performance Badge & Bars
  const roomChip = $("report-room-chip");
  if (roomChip) {
    roomChip.textContent = currentReportRange === "today" ? "Daily" : (currentReportRange === "last7days" ? "Weekly" : "Monthly");
  }

  const barsContainer = $("report-room-bars");
  if (barsContainer && rep.rooms) {
    const stakes = ["10", "20", "50"];
    barsContainer.innerHTML = stakes.map((stk) => {
      const rm = rep.rooms[stk] || { name: `${stk} ETB room`, rounds: 0, totalCards: 0, turnover: 0, profit: 0, percentage: 0 };
      const pct = Math.min(100, Math.max(0, rm.percentage || 0));
      return `<div>
        <span>
          <b>${rm.name}</b>
          <small>${fmt(rm.rounds)} rounds • ድምር: ${fmt(rm.turnover)} ETB • <span style="color:#16a34a;font-weight:700">20% ትርፍ: ${fmt(rm.profit)} ETB</span></small>
        </span>
        <strong>${pct}%</strong>
        <i><em style="width:${Math.max(4, pct)}%"></em></i>
      </div>`;
    }).join("");
  }

  // 3. Room Insight Callout
  const calloutText = $("report-callout-text");
  if (calloutText && rep.rooms) {
    const r10 = rep.rooms["10"] || { profit: 0, rounds: 0 };
    const r20 = rep.rooms["20"] || { profit: 0, rounds: 0 };
    const pLabel = currentReportRange === "today" ? "ዛሬ" : (currentReportRange === "last7days" ? "በዚህ ሳምንት" : "በዚህ ወር");
    calloutText.innerHTML = `${pLabel} ከባለ 10 ብር ክፍል <b>${fmt(r10.profit)} ETB</b> ትርፍ (${fmt(r10.rounds)} rounds) እንዲሁም ከባለ 20 ብር ክፍል <b>${fmt(r20.profit)} ETB</b> ትርፍ (${fmt(r20.rounds)} rounds) ተገኝቷል።`;
  }

  // 4. Activity Summary (Rounds & Cartelas)
  const actChip = $("report-activity-chip");
  if (actChip && rep.summary) actChip.textContent = `${fmt(rep.summary.totalRounds)} rounds`;

  const totalCartelasEl = $("report-total-cartelas");
  if (totalCartelasEl && rep.summary) totalCartelasEl.textContent = fmt(rep.summary.totalCards);

  const cartelasSub = $("report-cartelas-subtitle");
  if (cartelasSub) {
    cartelasSub.textContent = currentReportRange === "today" ? "ዛሬ የተጫወቱት አጠቃላይ ካርቴላዎች" : "በተመረጠው ጊዜ የተጫወቱት አጠቃላይ ካርቴላዎች";
  }

  // 5. Activity Retention Bars (7 bars or slots)
  const retBars = $("report-retention-bars");
  const retX = $("report-retention-x");
  if (retBars && Array.isArray(rep.chart) && rep.chart.length > 0) {
    const maxCards = Math.max(...rep.chart.map((c) => c.cards || c.rounds || 1), 1);
    retBars.innerHTML = rep.chart.map((c) => {
      const val = c.cards || c.rounds || 0;
      const hPct = Math.max(12, Math.round((val / maxCards) * 100));
      return `<i style="height:${hPct}%" title="${c.label}: ${val} cartelas"></i>`;
    }).join("");

    if (retX) {
      retX.innerHTML = rep.chart.map((c) => `<span>${c.dayName || c.label}</span>`).join("");
    }
  }

  // 6. SVG Trend Chart (Turnover vs Payouts)
  renderReportSvgChart(rep);
}

function renderReportSvgChart(rep) {
  const chartPoints = rep.chart || [];
  if (chartPoints.length === 0) return;

  const svgW = 720;
  const svgH = 220;
  const padTop = 20;
  const padBottom = 194;
  const chartH = padBottom - padTop;

  let maxVal = 1000;
  chartPoints.forEach((pt) => {
    if (pt.turnover > maxVal) maxVal = pt.turnover;
    if (pt.payouts > maxVal) maxVal = pt.payouts;
  });

  const rawStep = maxVal / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep || 10)));
  const niceStep = Math.max(100, Math.ceil(rawStep / magnitude) * magnitude);
  const niceMax = niceStep * 4;

  const yAxisEl = $("report-chart-y");
  if (yAxisEl) {
    const formatY = (v) => (v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `${v}`);
    yAxisEl.innerHTML = `
      <span>${formatY(niceMax)}</span>
      <span>${formatY(niceStep * 3)}</span>
      <span>${formatY(niceStep * 2)}</span>
      <span>${formatY(niceStep * 1)}</span>
      <span>0</span>
    `;
  }

  const n = chartPoints.length;
  const bluePoints = [];
  const orangePoints = [];

  chartPoints.forEach((pt, i) => {
    const x = n > 1 ? Math.round((i / (n - 1)) * svgW) : Math.round(svgW / 2);
    const yBlue = Math.round(padBottom - (Math.min(pt.turnover, niceMax) / niceMax) * chartH);
    const yOrange = Math.round(padBottom - (Math.min(pt.payouts, niceMax) / niceMax) * chartH);
    bluePoints.push({ x, y: yBlue });
    orangePoints.push({ x, y: yOrange });
  });

  const bluePathD = generateSmoothSvgPath(bluePoints);
  const orangePathD = generateSmoothSvgPath(orangePoints);
  const fillPathD = bluePoints.length > 0
    ? `${bluePathD} L ${bluePoints[bluePoints.length - 1].x} ${svgH} L ${bluePoints[0].x} ${svgH} Z`
    : "";

  const bluePathEl = $("report-chart-blue");
  const orangePathEl = $("report-chart-orange");
  const fillPathEl = $("report-chart-fill");

  if (bluePathEl) bluePathEl.setAttribute("d", bluePathD);
  if (orangePathEl) orangePathEl.setAttribute("d", orangePathD);
  if (fillPathEl) fillPathEl.setAttribute("d", fillPathD);

  const xAxisEl = $("report-chart-x");
  if (xAxisEl) {
    xAxisEl.innerHTML = chartPoints.map((pt) => `<span>${pt.label}</span>`).join("");
  }
}

function generateSmoothSvgPath(points) {
  if (!points || points.length === 0) return "";
  if (points.length === 1) return `M 0 ${points[0].y} L 720 ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = i > 0 ? points[i - 1] : points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = i < points.length - 2 ? points[i + 2] : p2;

    const cp1x = Math.round(p1.x + (p2.x - p0.x) / 5);
    const cp1y = Math.round(p1.y + (p2.y - p0.y) / 5);
    const cp2x = Math.round(p2.x - (p3.x - p1.x) / 5);
    const cp2y = Math.round(p2.y - (p3.y - p1.y) / 5);

    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function exportCurrentReport() {
  const rep = state.reports ? state.reports[currentReportRange] : null;
  if (!rep) {
    showToast("No report data available to export.");
    return;
  }
  const rangeName = currentReportRange === "today" ? "Daily (Today)" : (currentReportRange === "last7days" ? "Weekly (Last 7 days)" : "Monthly (Last 30 days)");
  const rows = [
    ["Mega Bingo - Financial & Room Performance Report"],
    ["Generated At", new Date().toLocaleString()],
    ["Timeframe", rangeName],
    [],
    ["FINANCIAL OVERVIEW (ETB)"],
    ["Gross Turnover (Total Bet Inflow)", rep.summary.totalTurnover],
    ["Total Payouts (Derash Paid to Winners)", rep.summary.totalPayouts],
    ["Net House Profit (20% Profit)", rep.summary.totalProfit],
    ["Total Game Rounds", rep.summary.totalRounds],
    ["Total Cartelas Played", rep.summary.totalCards],
    [],
    ["ROOM BREAKDOWN"],
    ["Room", "Stake (ETB)", "Rounds", "Cartelas", "Turnover (ETB)", "Payouts (ETB)", "20% House Profit (ETB)", "Room Share %"],
  ];

  ["10", "20", "50"].forEach((stk) => {
    const rm = rep.rooms[stk] || { name: `${stk} ETB room`, stake: Number(stk), rounds: 0, totalCards: 0, turnover: 0, payouts: 0, profit: 0, percentage: 0 };
    rows.push([
      rm.name,
      rm.stake,
      rm.rounds,
      rm.totalCards,
      rm.turnover,
      rm.payouts,
      rm.profit,
      `${rm.percentage}%`,
    ]);
  });

  if (Array.isArray(rep.chart) && rep.chart.length > 0) {
    rows.push([]);
    rows.push(["TIMELINE TREND"]);
    rows.push(["Period / Time", "Turnover (ETB)", "Payouts (ETB)", "20% Profit (ETB)", "Rounds", "Cartelas"]);
    rep.chart.forEach((pt) => {
      rows.push([pt.label, pt.turnover, pt.payouts, pt.profit, pt.rounds || 0, pt.cards || 0]);
    });
  }

  downloadCSV(`mega-bingo-report-${currentReportRange}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  showToast("Report exported successfully!");
}

function renderAll() {
  syncRoomsWithRealParticipants();
  renderAdminProfile();
  renderDashboard();
  renderLive();
  renderTransactions();
  renderPlayers();
  renderReports();
}

function openModal(id) {
  const modal = $(id);
  if (modal) modal.hidden = false;
}

function closeModal(id) {
  const modal = $(id);
  if (modal) modal.hidden = true;
}

function openPlayerForm(player = null) {
  $("player-modal-title").textContent = player ? "Edit player" : "Add player";
  $("player-form-id").value = player?.id || "";
  $("player-form-name").value = player?.name || "";
  $("player-form-username").value = player?.id || "Generated after save";
  $("player-form-email").value = player?.email || "";
  $("player-form-phone").value = player?.phone || "";
  $("player-form-balance").value = player?.balance ?? 0;
  $("player-form-status").value = player?.status || "active";
  $("player-form-note").value = player?.note || "";
  openModal("player-modal");
  setTimeout(() => $("player-form-name").focus(), 40);
}

function openPasswordForm(player) {
  $("password-form-id").value = player.id;
  $("password-player-name").textContent = `${player.name} (${player.phone || player.id})`;
  $("password-form-value").value = player.password || "";
  $("password-notify").checked = true;
  openModal("password-modal");
  setTimeout(() => $("password-form-value").focus(), 40);
}

function savePlayerFromForm(event) {
  event.preventDefault();
  const id = $("player-form-id").value;
  const existing = state.players.find((player) => player.id === id);
  const nextStatus = $("player-form-status").value;
  if (existing) {
    const previousStatus = existing.status;
    Object.assign(existing, {
      name: $("player-form-name").value.trim(),
      email: $("player-form-email").value.trim(),
      phone: $("player-form-phone").value.trim(),
      balance: Number($("player-form-balance").value) || 0,
      status: nextStatus,
      note: $("player-form-note").value.trim(),
    });
    if (previousStatus !== "blocked" && nextStatus === "blocked") state.metrics.blockedPlayers += 1;
    if (previousStatus === "blocked" && nextStatus !== "blocked") state.metrics.blockedPlayers = Math.max(0, state.metrics.blockedPlayers - 1);
    addActivity(`Updated the profile for ${existing.name}`, "security", "✎");
    const targetUid = existing.userId || (existing.id && existing.id.startsWith("TG-") ? Number(existing.id.replace("TG-", "")) : null);
    if (targetUid && typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminUser) {
      LuckyBingoAPI.updateAdminUser(targetUid, {
        balance: existing.balance,
        status: existing.status,
      }).catch(() => {});
    }
    showToast("Player profile updated.");
  } else {
    const nextId = makePlayerId();
    const newPlayer = {
      id: nextId,
      name: $("player-form-name").value.trim(),
      email: $("player-form-email").value.trim(),
      phone: $("player-form-phone").value.trim(),
      balance: Number($("player-form-balance").value) || 0,
      games: 0,
      lastActive: "Never",
      status: nextStatus,
      avatar: ["blue", "purple", "orange", "green", "pink"][state.players.length % 5],
      note: $("player-form-note").value.trim(),
    };
    state.players.unshift(newPlayer);
    state.metrics.totalPlayers += 1;
    state.metrics.newPlayers += 1;
    if (nextStatus === "blocked") state.metrics.blockedPlayers += 1;
    addActivity(`Added new player ${newPlayer.name}`, "security", "+");
    showToast(`${newPlayer.name} was added to the player directory.`);
  }
  closeModal("player-modal");
  renderAll();
}

function makePlayerId() {
  const ids = state.players.map((player) => Number(player.id.replace(/\D/g, ""))).filter(Number.isFinite);
  return `LB-${String(Math.max(10000, ...ids, 0) + 1).padStart(5, "0")}`;
}

let currentBalanceMode = "deposit";

function updateBalanceModalPreview() {
  const idInput = $("balance-form-player-id");
  if (!idInput) return;
  const playerId = idInput.value;
  const player = state.players.find((p) => String(p.id) === String(playerId));
  const curBal = player ? Number(player.balance || 0) : 0;
  const inputAmt = parseFloat($("balance-form-amount")?.value) || 0;

  if ($("balance-modal-current-bal")) {
    $("balance-modal-current-bal").textContent = `${curBal.toFixed(2)} ETB`;
  }
  let newBal = curBal;
  if (currentBalanceMode === "deposit") {
    newBal = curBal + inputAmt;
  } else {
    newBal = Math.max(0, curBal - inputAmt);
  }
  const newBalEl = $("balance-modal-new-bal");
  if (newBalEl) {
    newBalEl.textContent = `${newBal.toFixed(2)} ETB`;
    if (currentBalanceMode === "withdraw" && inputAmt > curBal) {
      newBalEl.style.color = "#dc2626";
    } else {
      newBalEl.style.color = currentBalanceMode === "deposit" ? "#15803d" : "#ea580c";
    }
  }
}

function setBalanceMode(mode) {
  currentBalanceMode = mode;
  const btnDep = $("btn-type-deposit");
  const btnWth = $("btn-type-withdraw");
  const labelEl = $("balance-amount-label");
  const submitBtn = $("balance-form-submit-btn");

  if (mode === "deposit") {
    if (btnDep) {
      btnDep.style.background = "#16a34a";
      btnDep.style.color = "#fff";
      btnDep.style.borderColor = "#16a34a";
    }
    if (btnWth) {
      btnWth.style.background = "#f1f5f9";
      btnWth.style.color = "#475569";
      btnWth.style.borderColor = "#cbd5e1";
    }
    if (labelEl) labelEl.textContent = "Deposit Amount (የሚጨመረው መጠን - ETB)";
    if (submitBtn) {
      submitBtn.textContent = "✅ Confirm Deposit (ገንዘብ አስገባ)";
      submitBtn.style.background = "#16a34a";
      submitBtn.style.borderColor = "#16a34a";
    }
  } else {
    if (btnDep) {
      btnDep.style.background = "#f1f5f9";
      btnDep.style.color = "#475569";
      btnDep.style.borderColor = "#cbd5e1";
    }
    if (btnWth) {
      btnWth.style.background = "#ea580c";
      btnWth.style.color = "#fff";
      btnWth.style.borderColor = "#ea580c";
    }
    if (labelEl) labelEl.textContent = "Withdraw Amount (የሚቀነሰው መጠን - ETB)";
    if (submitBtn) {
      submitBtn.textContent = "📤 Confirm Withdraw (ገንዘብ ቀንስ)";
      submitBtn.style.background = "#ea580c";
      submitBtn.style.borderColor = "#ea580c";
    }
  }
  updateBalanceModalPreview();
}

function syncPlayersFromOverview(data) {
  if (!data) return state.players;
  const playerList = Array.isArray(data.players) && data.players.length > 0
    ? data.players
    : (Array.isArray(data.users) && data.users.length > 0 ? data.users : []);

  if (playerList.length > 0) {
    // Deduplicate by clean phone number or ID
    const byIdentity = new Map();
    for (const u of playerList) {
      if (!u) continue;
      let rawPhone = String(u.phone || u.phone_number || "").trim();
      let pClean = "";
      if (rawPhone) {
        let p = rawPhone.replace(/[\s\-()]+/g, "");
        if (p.startsWith("+251")) p = "0" + p.slice(4);
        else if (p.startsWith("251")) p = "0" + p.slice(3);
        else if ((p.startsWith("9") || p.startsWith("7")) && p.length === 9) p = "0" + p;
        if (/^0[79]\d{8}$/.test(p)) pClean = p;
      }
      if (!pClean && u.username && /^0?[79]\d{8}$/.test(u.username)) {
        pClean = u.username.length === 9 ? "0" + u.username : u.username;
      }

      const key = pClean || String(u.id);
      const curBal = Number(u.balance) || 0;
      if (!byIdentity.has(key)) {
        byIdentity.set(key, { ...u, balance: curBal, phone: pClean || rawPhone });
      } else {
        const existing = byIdentity.get(key);
        if (curBal > existing.balance) existing.balance = curBal;
        if (!existing.phone && (pClean || rawPhone)) existing.phone = pClean || rawPhone;
        const curName = u.first_name || u.name;
        if (curName && !String(curName).startsWith("Player ") && !String(curName).startsWith("@")) {
          existing.first_name = curName;
          existing.name = curName;
        }
      }
    }

    state.players = Array.from(byIdentity.values()).map((u) => {
      let rawPhone = String(u.phone || u.phone_number || "").trim();
      // If rawPhone equals Telegram chat ID and is not an Ethiopian mobile phone, clear it
      if (rawPhone && rawPhone === String(u.id)) {
        const cleanP = rawPhone.replace(/[\s\-()]+/g, "");
        if (!/^(\+251|251|0)?[79]\d{8}$/.test(cleanP)) {
          rawPhone = "";
        }
      }
      let dispPhone = "—";
      if (rawPhone) {
        let pClean = rawPhone.replace(/[\s\-()]+/g, "");
        if (pClean.startsWith("+251")) pClean = "0" + pClean.slice(4);
        else if (pClean.startsWith("251")) pClean = "0" + pClean.slice(3);
        else if ((pClean.startsWith("9") || pClean.startsWith("7")) && pClean.length === 9) pClean = "0" + pClean;
        dispPhone = pClean;
      } else if (u.username && /^0?[79]\d{8}$/.test(u.username)) {
        let pClean = u.username;
        if (pClean.length === 9 && (pClean.startsWith("9") || pClean.startsWith("7"))) pClean = "0" + pClean;
        dispPhone = pClean;
        rawPhone = pClean;
      }

      const dispName = [u.first_name, u.last_name].filter(Boolean).join(" ") ||
        (u.first_name ? u.first_name : (u.username ? (u.username.startsWith("@") ? u.username : `@${u.username}`) : `Player ${String(u.id).slice(-4)}`));
      return {
        id: String(u.id),
        userId: String(u.id),
        name: dispName,
        email: u.email || (u.username ? `@${u.username}` : `${dispPhone !== "—" ? dispPhone : u.id}@t.me`),
        phone: dispPhone,
        rawPhone: rawPhone,
        username: u.username || "",
        password: u.password || "",
        role: u.role || "player",
        balance: Number(u.balance) || 0,
        bonusBalance: Number(u.bonus_balance) || 0,
        games: Number(u.games) || 0,
        lastActive: u.updated_at
          ? new Date(u.updated_at).toLocaleDateString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
          : (u.created_at ? new Date(u.created_at).toLocaleDateString([], { month: "short", day: "numeric" }) : "Recently"),
        status: u.status || "active",
        avatar: u.source === "telegram" ? "purple" : "blue",
        source: u.source || (u.phone ? "mobile" : "guest"),
        verified: Boolean(u.is_verified ?? true),
        joined: u.created_at || u.createdAt || "Recent",
        activeRoom: u.active_room || "Lobby",
        note: u.note || (u.source === "telegram" ? `Telegram Player (ID: ${u.id})` : `Registered Player (ID: ${u.id})`),
      };
    });
    try {
      localStorage.setItem("lb_admin_cached_players", JSON.stringify(state.players));
    } catch (e) {}
  }
  return state.players;
}

function populateBalanceModalPlayers() {
  const selectPlayerEl = $("balance-modal-select-player");
  if (!selectPlayerEl) return;
  const playerPool = (state.players && state.players.length > 0)
    ? state.players
    : (() => {
        try {
          return JSON.parse(localStorage.getItem("lb_admin_cached_players") || "[]");
        } catch (_) { return []; }
      })();

  if (playerPool.length === 0) {
    selectPlayerEl.innerHTML = '<option value="">-- ተጫዋቾች እየተጫኑ ነው (Loading players...) --</option>';
    return;
  }

  const currentSelected = String(selectPlayerEl.value || $("balance-form-player-id")?.value || "");
  selectPlayerEl.innerHTML = `<option value="">-- ወይም ከተጫዋቾች ዝርዝር ይምረጡ (${playerPool.length} ተጫዋቾች) --</option>` +
    playerPool.map(p => {
      const ph = p.phone && p.phone !== "—" ? p.phone : (p.username ? `@${p.username}` : `ID: ${p.id}`);
      const isSel = String(p.id) === currentSelected ? " selected" : "";
      return `<option value="${p.id}"${isSel}>${escapeHTML(p.name)} (${ph}) - Bal: ${Number(p.balance||0).toFixed(2)} ETB</option>`;
    }).join("");
}

function selectBalancePlayer(player) {
  if (!player) return;
  const idInput = $("balance-form-player-id");
  const nameEl = $("balance-modal-player-name");
  const phoneEl = $("balance-modal-player-phone");
  const searchInput = $("balance-modal-player-search");
  const resultsDiv = $("balance-modal-search-results");
  const selectPlayerEl = $("balance-modal-select-player");

  // Ensure this player exists and is updated in state.players
  let existing = state.players.find(p => String(p.id) === String(player.id));
  if (!existing) {
    state.players.unshift(player);
    populateBalanceModalPlayers();
    renderPlayers();
  } else {
    if (player.balance !== undefined) existing.balance = Number(player.balance);
    if (player.name) existing.name = player.name;
    if (player.phone) existing.phone = player.phone;
  }

  if (idInput) idInput.value = player.id;
  if (nameEl) nameEl.textContent = player.name || `Player ${String(player.id).slice(-4)}`;
  if (phoneEl) {
    phoneEl.textContent = player.phone && player.phone !== "—" ? player.phone : (player.username ? "@" + player.username : "ID: " + player.id);
  }
  if (searchInput) {
    const ph = player.phone && player.phone !== "—" ? player.phone : player.id;
    searchInput.value = `${player.name || "Player"} (${ph})`;
  }
  if (selectPlayerEl) selectPlayerEl.value = String(player.id);
  if (resultsDiv) resultsDiv.style.display = "none";
  updateBalanceModalPreview();
}

function setupBalanceModalSearch() {
  const searchInput = $("balance-modal-player-search");
  const resultsDiv = $("balance-modal-search-results");
  if (!searchInput || !resultsDiv) return;

  const normalizePhone = (str) =>
    String(str || "")
      .trim()
      .toLowerCase()
      .replace(/[\s\-()]+/g, "")
      .replace(/^(\+251|251)/, "0");

  function runSearch() {
    const rawVal = searchInput.value.trim();
    const q = rawVal.toLowerCase();
    if (!q) {
      resultsDiv.style.display = "none";
      return;
    }

    const qNorm = normalizePhone(q);
    const qClean = qNorm.replace(/^0/, "");

    const playerPool = (state.players && state.players.length > 0)
      ? state.players
      : (() => {
          try {
            return JSON.parse(localStorage.getItem("lb_admin_cached_players") || "[]");
          } catch (_) { return []; }
        })();

    const matches = playerPool.filter((p) => {
      const pPhone = normalizePhone(p.phone || p.rawPhone || "");
      const pClean = pPhone.replace(/^0/, "");
      const pName = String(p.name || "").toLowerCase();
      const pId = String(p.id || "");
      const pUname = String(p.username || "").toLowerCase();
      return (
        (qNorm && pPhone.includes(qNorm)) ||
        (qClean && pClean.includes(qClean)) ||
        (q && pName.includes(q)) ||
        (q && pId.includes(q)) ||
        (q && pUname.includes(q))
      );
    });

    let html = "";

    // Candidate phone creation check
    const looksLikePhone = (/^0[79]\d{2,8}$/.test(qNorm) || /^[79]\d{2,8}$/.test(qClean)) && qNorm.length >= 4;
    const hasExactPhoneMatch = matches.some(p => normalizePhone(p.phone || p.rawPhone) === qNorm);

    if (looksLikePhone && !hasExactPhoneMatch) {
      const candidatePhone = qNorm.startsWith("0") ? qNorm : "0" + qClean;
      html += `
        <div class="balance-search-result-row create-new-player-btn" data-create-phone="${escapeHTML(candidatePhone)}" style="padding:12px; background:#eff6ff; border-bottom:1.5px dashed #3b82f6; cursor:pointer; display:flex; align-items:center; gap:10px;">
          <span style="font-size:20px; line-height:1;">➕</span>
          <div style="flex:1;">
            <strong style="color:#1d4ed8; font-size:13.5px; display:block;">ለ ${escapeHTML(candidatePhone)} አዲስ አካውንት ክፈትና ብር አስገባ</strong>
            <span style="font-size:11.5px; color:#64748b; display:block; margin-top:2px;">ይህ ስልክ በሲስተሙ የለም፤ ጠቅ አድርገው ወዲያውኑ ብር ማስገባት ይችላሉ</span>
          </div>
          <span style="background:#2563eb; color:#fff; font-size:11px; font-weight:800; padding:4px 8px; border-radius:6px;">ይምረጡ</span>
        </div>
      `;
    }

    if (matches.length > 0) {
      html += matches.slice(0, 15).map((p) => {
        const ph = p.phone && p.phone !== "—" ? p.phone : (p.username ? `@${p.username}` : `ID: ${p.id}`);
        return `
          <div class="balance-search-result-row" data-search-id="${escapeHTML(p.id)}" style="padding:10px 12px; border-bottom:1px solid #f1f5f9; cursor:pointer; display:flex; justify-content:space-between; align-items:center;">
            <div>
              <strong style="color:#0f172a; font-size:14px;">${escapeHTML(p.name)}</strong>
              <span style="font-family:monospace; font-weight:800; color:#2563eb; margin-left:8px; font-size:13px; background:#eff6ff; padding:2px 6px; border-radius:4px;">📱 ${escapeHTML(ph)}</span>
            </div>
            <span style="color:#16a34a; font-weight:800; font-size:13px; font-family:monospace;">${Number(p.balance || 0).toFixed(2)} ETB</span>
          </div>
        `;
      }).join("");
    } else if (!looksLikePhone) {
      html += `<div style="padding:12px; color:#94a3b8; font-size:13px; text-align:center;">ተጫዋች አልተገኘም (No player found)</div>`;
    }

    resultsDiv.innerHTML = html;
    resultsDiv.style.display = "block";
  }

  searchInput.addEventListener("input", runSearch);
  searchInput.addEventListener("focus", () => {
    if (searchInput.value.trim()) runSearch();
  });

  resultsDiv.addEventListener("click", (e) => {
    const createBtn = e.target.closest("[data-create-phone]");
    if (createBtn) {
      const ph = createBtn.dataset.createPhone;
      const newPlayer = {
        id: ph,
        userId: ph,
        name: `Player ${ph.slice(-4)}`,
        phone: ph,
        rawPhone: ph,
        username: ph,
        balance: 0,
        status: "active",
        verified: true,
        role: "player",
        source: "mobile",
        games: 0,
      };
      selectBalancePlayer(newPlayer);
      return;
    }

    const row = e.target.closest("[data-search-id]");
    if (row) {
      const pid = row.dataset.searchId;
      const playerPool = (state.players && state.players.length > 0)
        ? state.players
        : (() => {
            try {
              return JSON.parse(localStorage.getItem("lb_admin_cached_players") || "[]");
            } catch (_) { return []; }
          })();
      const found = playerPool.find((p) => String(p.id) === String(pid));
      if (found) {
        selectBalancePlayer(found);
      }
    }
  });
}

function openBalanceModal(player = null) {
  const selectorWrap = $("balance-modal-player-selector");
  const searchInput = $("balance-modal-player-search");
  const resultsDiv = $("balance-modal-search-results");
  const amtInput = $("balance-form-amount");

  if (amtInput) amtInput.value = "";
  if (resultsDiv) resultsDiv.style.display = "none";

  if (player) {
    if (selectorWrap) selectorWrap.style.display = "none";
    selectBalancePlayer(player);
  } else {
    if (selectorWrap) selectorWrap.style.display = "block";
    if (searchInput) searchInput.value = "";
    populateBalanceModalPlayers();

    // Fetch fresh players from server to ensure modal is 100% up-to-date
    if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getAdminOverview) {
      LuckyBingoAPI.getAdminOverview().then((data) => {
        if (data && (data.players || data.users)) {
          syncPlayersFromOverview(data);
          populateBalanceModalPlayers();
          renderPlayers();
          if (searchInput && searchInput.value.trim()) {
            searchInput.dispatchEvent(new Event("input"));
          }
          const activeId = $("balance-form-player-id")?.value;
          if (activeId) {
            const freshP = state.players.find((p) => String(p.id) === String(activeId));
            if (freshP) {
              selectBalancePlayer(freshP);
            }
          }
        }
      }).catch(() => {});
    }

    if (state.players.length > 0) {
      selectBalancePlayer(state.players[0]);
    }
  }

  setBalanceMode("deposit");
  openModal("balance-modal");
  if (!player && searchInput) {
    setTimeout(() => searchInput.focus(), 150);
  } else if (amtInput) {
    setTimeout(() => amtInput.focus(), 150);
  }
}

function adjustPlayerBalance(player) {
  openBalanceModal(player);
}

let isSavingBalanceTx = false;

async function saveBalanceTransaction(event) {
  event.preventDefault();
  if (isSavingBalanceTx) return;
  const id = $("balance-form-player-id")?.value;
  const amount = parseFloat($("balance-form-amount")?.value);
  let player = state.players.find((p) => String(p.id) === String(id));

  if (!id) {
    alert("Please select a player or enter a phone number");
    return;
  }
  if (isNaN(amount) || amount <= 0) {
    alert("Please enter a valid amount greater than 0");
    return;
  }

  isSavingBalanceTx = true;
  const submitBtn = $("balance-form-submit-btn");
  const prevBtnText = submitBtn ? submitBtn.textContent : "";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "⏳ በመፈጸም ላይ...";
  }

  try {
    if (!player) {
      // If not in state.players yet, create temporary entry
      player = {
        id: id,
        userId: id,
        name: `Player ${id.slice(-4)}`,
        phone: id,
        rawPhone: id,
        username: id,
        balance: 0,
        status: "active",
        verified: true,
        role: "player",
      };
      state.players.unshift(player);
    }

    const curBal = Number(player.balance || 0);
    if (currentBalanceMode === "withdraw" && amount > curBal) {
      if (!confirm(`Warning: Withdrawal amount (${amount} ETB) exceeds player balance (${curBal} ETB). Current balance will become 0. Proceed?`)) {
        return;
      }
    }

    const prevBal = curBal;
    const newBal = currentBalanceMode === "deposit" ? prevBal + amount : Math.max(0, prevBal - amount);
    player.balance = Math.round(newBal * 100) / 100;

    addActivity(
      `${currentBalanceMode === "deposit" ? "Deposited +" : "Withdrew -"}${amount.toFixed(2)} ETB for ${player.name} (${player.phone || player.id})`,
      "finance",
      "💰"
    );

    // Record transaction locally in state.transactions
    const nowTs = Date.now();
    const txId = `${currentBalanceMode === "deposit" ? "DEP" : "WTH"}-${nowTs.toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;
    const newTx = {
      id: txId,
      playerId: player.id,
      userId: player.id,
      user_id: player.id,
      player: player.name || `Player ${String(player.id).slice(-4)}`,
      phone: player.phone && player.phone !== "—" ? player.phone : (player.rawPhone || "—"),
      type: currentBalanceMode,
      method: "Admin Manual",
      amount: amount,
      requested: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      date: new Date().toISOString(),
      status: "approved",
      approved_at: nowTs,
      processed_timestamp: nowTs,
      timestamp: nowTs,
    };
    if (!Array.isArray(state.transactions)) state.transactions = [];
    state.transactions.unshift(newTx);

    const targetUid = String(player.userId || player.id);
    if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminUser) {
      try {
        const res = await LuckyBingoAPI.updateAdminUser(targetUid, {
          action: currentBalanceMode,
          amount: amount,
          balance: player.balance,
          phone: player.phone || player.rawPhone || targetUid,
          request_id: txId,
        });
        if (res && res.error) {
          showToast("Error updating on server: " + res.error);
        } else if (res && res.user) {
          player.balance = Number(res.user.balance) || player.balance;
          if (res.transaction && res.transaction.id) {
            newTx.id = res.transaction.id;
          }
        }
      } catch (err) {
        console.error("Failed to update user balance on server:", err);
      }
    }

    saveState();
    closeModal("balance-modal");
    renderAll();
    renderTransactions();
    renderFinanceSummary();
    renderReports();
    renderDashboard();
    populateBalanceModalPlayers();
    showToast(`✅ ${currentBalanceMode === "deposit" ? "ተቀማጭ" : "ወጪ"} ${amount.toFixed(2)} ETB በተሳካ ሁኔታ ተከናውኗል! (${player.name})`);
  } finally {
    isSavingBalanceTx = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = prevBtnText || (currentBalanceMode === "deposit" ? "✅ Confirm Deposit (ገንዘብ አስገባ)" : "✅ Confirm Withdraw (ገንዘብ ቀንስ)");
    }
  }
}

function openPhoneModal(player) {
  const idInput = $("phone-form-player-id");
  const nameEl = $("phone-modal-player-name");
  const phoneInput = $("phone-form-value");

  if (idInput) idInput.value = player.id;
  if (nameEl) nameEl.textContent = player.name;
  if (phoneInput) {
    phoneInput.value = (player.rawPhone || (player.phone !== "—" ? player.phone : "")).replace(/^\+251/, "0");
  }
  openModal("phone-modal");
  if (phoneInput) phoneInput.focus();
}

async function savePhoneFromForm(event) {
  event.preventDefault();
  const id = $("phone-form-player-id")?.value;
  const newPhone = $("phone-form-value")?.value.trim();
  const player = state.players.find((p) => p.id === id);
  if (!player || !newPhone) return;

  player.phone = newPhone;
  player.rawPhone = newPhone;
  addActivity(`Updated phone number for ${player.name} to ${newPhone}`, "support", "📱");

  const targetUid = String(player.userId || player.id);
  if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminUser) {
    try {
      const res = await LuckyBingoAPI.updateAdminUser(targetUid, { phone: newPhone });
      if (res && res.error) {
        showToast("Error updating phone: " + res.error);
        return;
      }
    } catch (e) {
      console.error("Error updating phone on server:", e);
    }
  }

  saveState();
  closeModal("phone-modal");
  renderPlayers();
  showToast(`✅ Phone number updated to ${newPhone} for ${player.name}`);
}

async function togglePlayerStatus(id) {
  const player = state.players.find((item) => item.id === id);
  if (!player) return;
  const wasBlocked = player.status === "blocked";
  const nextStatus = wasBlocked ? "active" : "blocked";
  player.status = nextStatus;

  addActivity(`${wasBlocked ? "Unblocked" : "Blocked"} account ${player.phone || player.name}`, "security", wasBlocked ? "✓" : "!");

  const targetUid = String(player.userId || player.id);
  if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminUser) {
    try {
      await LuckyBingoAPI.updateAdminUser(targetUid, { status: nextStatus });
    } catch (e) {
      console.error("Error updating user status on server:", e);
    }
  }

  renderAll();
  showToast(`${player.name} (${player.phone}) is now ${nextStatus.toUpperCase()}`);
}

async function savePassword(event) {
  event.preventDefault();
  const id = $("password-form-id").value;
  const newPass = $("password-form-value").value.trim();
  const player = state.players.find((item) => item.id === id);
  if (!player || !newPass) return;

  if (newPass.length < 4) {
    alert("Password must be at least 4 characters");
    return;
  }

  player.password = newPass;
  player.passwordUpdatedAt = new Date().toISOString();
  addActivity(`Changed password for ${player.name} (${player.phone}) to ${newPass}`, "security", "🔑");

  const targetUid = String(player.userId || player.id);
  if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminUser) {
    try {
      const res = await LuckyBingoAPI.updateAdminUser(targetUid, { password: newPass });
      if (res && res.error) {
        showToast("Error updating password: " + res.error);
        return;
      }
    } catch (e) {
      console.error("Error updating password on server:", e);
    }
  }

  saveState();
  closeModal("password-modal");
  renderPlayers();
  showToast(`✅ Password successfully changed to "${newPass}" for ${player.name}`);
}

function downloadCSV(filename, rows) {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/\"/g, "\"\"")}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast(`${filename} downloaded.`);
}

function exportTransactions() {
  downloadCSV("mega-bingo-transactions.csv", [
    ["Transaction ID", "Player ID", "Player", "Type", "Method", "Amount ETB", "Requested", "Status"],
    ...state.transactions.map((transaction) => [transaction.id, transaction.playerId, transaction.player, transaction.type, transaction.method, transaction.amount, transaction.requested, transaction.status]),
  ]);
}

function exportPlayers() {
  downloadCSV("mega-bingo-players.csv", [
    ["Player ID", "Name", "Email", "Phone", "Balance ETB", "Games", "Last active", "Status"],
    ...state.players.map((player) => [player.id, player.name, player.email, player.phone, player.balance, player.games, player.lastActive, player.status]),
  ]);
}

function bindSettings() {
  const values = {
    "setting-commission": "commission",
    "setting-threshold": "threshold",
    "setting-countdown": "countdown",
    "setting-winning-pattern": "winningPattern",
    "setting-starting-bonus": "startingBonus",
    "setting-starting-bonus-enabled": "startingBonusEnabled",
    "setting-autocall": "autoCall",
    "setting-maintenance": "maintenance",
    "setting-transactions": "transactionAlerts",
    "setting-large-withdrawal": "largeWithdrawal",
    "setting-timeout": "timeout",
    "setting-deposit-telebirr-phone": "depositTelebirrPhone",
    "setting-deposit-telebirr-name": "depositTelebirrName",
    "setting-deposit-cbebirr-phone": "depositCbeBirrPhone",
    "setting-deposit-cbebirr-name": "depositCbeBirrName",
    "setting-deposit-mpesa-phone": "depositMpesaPhone",
    "setting-deposit-mpesa-name": "depositMpesaName",
  };
  Object.entries(values).forEach(([id, key]) => {
    const input = $(id);
    if (!input) return;
    if (input.type === "checkbox") input.checked = Boolean(settings[key]);
    else input.value = settings[key] || "";

    const onUpdate = (isFinal = true) => {
      settings[key] = input.type === "checkbox" ? input.checked : input.value;
      if (input.type === "number") settings[key] = Number(input.value);
      if (key === "winningPattern") settings[key] = WINNING_PATTERN_OPTIONS.includes(settings[key]) ? settings[key] : DEFAULT_SETTINGS.winningPattern;
      if (key === "countdown") settings[key] = Math.min(600, Math.max(10, Math.round(settings[key] || 30)));
      if (key === "startingBonus") settings[key] = Math.min(100000, Math.max(0, Math.round(settings[key] || 0)));
      saveSettings();
      $("settings-saved").textContent = "Saved just now";
      if (key === "autoCall") {
        if (settings.autoCall && document.querySelector("#admin-live.is-active")) startLiveTimer();
        else stopLiveTimer();
      }
      if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.updateAdminSettings) {
        LuckyBingoAPI.updateAdminSettings(settings).then((res) => {
          if (res && res.settings) {
            console.log("[Settings] Server settings updated:", res.settings);
          }
        }).catch(() => {});
      }
      if (isFinal) showToast("Settings saved to server.");
    };

    input.addEventListener("change", () => onUpdate(true));
    if (input.type === "text") {
      input.addEventListener("input", () => onUpdate(false));
    }
  });
}

function bindEvents() {
  document.addEventListener("click", (event) => {
    const nav = event.target.closest("[data-section]");
    if (nav) {
      event.preventDefault();
      showSection(nav.dataset.section);
      return;
    }

    const liveRoom = event.target.closest("[data-live-room]");
    if (liveRoom) {
      selectedLiveRoomId = liveRoom.dataset.liveRoom;
      renderLive();
      startLiveTimer();
      return;
    }

    const liveAction = event.target.closest("[data-live-action]");
    if (liveAction) {
      const action = liveAction.dataset.liveAction;
      if (action === "next-call") callNext();
      if (action === "toggle-round") toggleRound();
      if (action === "end-round") endRound();
      if (action === "new-round") startNewRound();
      if (action === "refresh") {
        renderAll();
        showToast("Live room data refreshed.");
      }
      if (action === "clear-history") {
        const room = currentRoom();
        if (room) {
          room.called = [];
          room.lastCall = "—";
          saveState();
          renderAll();
          showToast("Call history cleared.");
        }
      }
      return;
    }

    const roomToggle = event.target.closest("[data-room-toggle]");
    if (roomToggle) {
      const room = state.rooms.find((item) => item.id === roomToggle.dataset.roomToggle);
      if (room) {
        room.enabled = !room.enabled;
        if (!room.enabled && room.status === "live") room.status = "paused";
        addActivity(`${room.enabled ? "Enabled" : "Disabled"} the ${room.stake} ETB room`, "game", room.enabled ? "✓" : "Ⅱ");
        saveState();
        renderAll();
        showToast(`${room.stake} ETB room ${room.enabled ? "enabled" : "disabled"}.`);
      }
      return;
    }

    const roomRemove = event.target.closest("[data-room-remove]");
    if (roomRemove) {
      removeRoom(roomRemove.dataset.roomRemove);
      return;
    }

    const transactionFilterButton = event.target.closest("[data-transaction-filter]");
    if (transactionFilterButton) {
      transactionFilter = transactionFilterButton.dataset.transactionFilter;
      renderTransactions();
      return;
    }

    const transactionAction = event.target.closest("[data-transaction-action]");
    if (transactionAction) {
      updateTransaction(transactionAction.dataset.id, transactionAction.dataset.transactionAction === "approve" ? "approved" : "rejected");
      return;
    }

    const playerMenu = event.target.closest("[data-player-menu]");
    if (playerMenu) {
      document.querySelectorAll(".admin-action-menu.is-open").forEach((menu) => menu.classList.remove("is-open"));
      playerMenu.closest(".admin-action-menu")?.classList.toggle("is-open");
      event.stopPropagation();
      return;
    }

    const playerAction = event.target.closest("[data-player-action]");
    if (playerAction) {
      const player = state.players.find((item) => item.id === playerAction.dataset.id);
      if (playerAction.dataset.playerAction === "add") openPlayerForm();
      else if (playerAction.dataset.playerAction === "balance" && player) openBalanceModal(player);
      else if (playerAction.dataset.playerAction === "phone" && player) openPhoneModal(player);
      else if (playerAction.dataset.playerAction === "edit" && player) openPlayerForm(player);
      else if (playerAction.dataset.playerAction === "password" && player) openPasswordForm(player);
      else if ((playerAction.dataset.playerAction === "block" || playerAction.dataset.playerAction === "unblock") && player) togglePlayerStatus(player.id);
      document.querySelectorAll(".admin-action-menu.is-open").forEach((menu) => menu.classList.remove("is-open"));
      return;
    }

    const closeButton = event.target.closest("[data-close-modal]");
    if (closeButton) {
      closeModal(closeButton.dataset.closeModal);
      return;
    }

    if (event.target.classList.contains("admin-modal-backdrop")) {
      event.target.hidden = true;
      return;
    }

    if (!event.target.closest(".admin-action-menu")) document.querySelectorAll(".admin-action-menu.is-open").forEach((menu) => menu.classList.remove("is-open"));
  });

  $("admin-menu-button").addEventListener("click", () => $("admin-sidebar").classList.toggle("is-open"));
  $("open-help").addEventListener("click", () => openModal("help-modal"));
  $("notification-button").addEventListener("click", () => {
    showSection("transactions");
    showToast(`${pendingTransactions().length} transaction request${pendingTransactions().length === 1 ? "" : "s"} need review.`);
  });
  const loginForm = $("admin-login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const uInput = $("admin-login-username")?.value || "";
      const pInput = $("admin-login-password")?.value || "";
      const errorEl = $("admin-login-error");

      const cleanUser = uInput.trim().replace(/^@/, "").toLowerCase();
      const cleanUserNoPrefix = cleanUser.replace(/^(\+251|251|0)/, "");
      const cleanPass = pInput.trim();

      const userMatches = ADMIN_AUTH_CONFIG.validUsers.some(u => {
        const uClean = u.toLowerCase().replace(/[\s\-()]+/g, "");
        const uCleanNoPrefix = uClean.replace(/^(\+251|251|0)/, "");
        return cleanUser === uClean || cleanUserNoPrefix === uCleanNoPrefix || cleanUser === uCleanNoPrefix;
      });

      const passMatches = cleanPass === ADMIN_AUTH_CONFIG.password ||
                          cleanPass.toLowerCase() === ADMIN_AUTH_CONFIG.password.toLowerCase() ||
                          cleanPass === "ASD12@12" ||
                          cleanPass.toLowerCase() === "asd12@12";

      if (userMatches && passMatches) {
        if (errorEl) errorEl.hidden = true;
        sessionStorage.setItem("lb_admin_auth", "true");
        sessionStorage.setItem("lb_admin_password", cleanPass);
        localStorage.setItem("lb_admin_auth", "true");
        localStorage.setItem("lb_admin_password", cleanPass);
        const formattedUser = /^\+?\d+$/.test(uInput.trim()) ? uInput.trim() : (uInput.trim().startsWith("@") ? uInput.trim() : "@" + uInput.trim());
        sessionStorage.setItem("lb_admin_user", formattedUser);
        localStorage.setItem("lb_admin_user", formattedUser);
        const adminUserObj = {
          id: "admin-1",
          username: "admin",
          first_name: "Admin",
          role: "admin",
          balance: 100000,
        };
        localStorage.setItem("lb_mobile_user", JSON.stringify(adminUserObj));
        localStorage.setItem("lb_tg_user", JSON.stringify(adminUserObj));
        updateAdminUIAuth(true, formattedUser);
        if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.adminLogin) {
          LuckyBingoAPI.adminLogin(cleanUser, cleanPass).then((res) => {
            if (res && res.token) {
              sessionStorage.setItem("lb_admin_token", res.token);
              localStorage.setItem("lb_admin_token", res.token);
              syncAdminWithServer();
            }
          }).catch(() => {});
        }
        syncAdminWithServer();
        showToast(`Welcome ${formattedUser}! Admin console unlocked.`);
      } else {
        if (errorEl) {
          errorEl.textContent = "Invalid username or password. Please try again.";
          errorEl.hidden = false;
        }
        const passInp = $("admin-login-password");
        if (passInp) {
          passInp.value = "";
          passInp.focus();
        }
      }
    });
  }

  const passToggle = $("admin-password-toggle");
  if (passToggle) {
    passToggle.addEventListener("click", () => {
      const passInput = $("admin-login-password");
      if (!passInput) return;
      if (passInput.type === "password") {
        passInput.type = "text";
        passToggle.textContent = "🙈";
      } else {
        passInput.type = "password";
        passToggle.textContent = "👁";
      }
    });
  }

  $("admin-signout").addEventListener("click", () => {
    sessionStorage.removeItem("lb_admin_auth");
    sessionStorage.removeItem("lb_admin_user");
    sessionStorage.removeItem("lb_admin_token");
    sessionStorage.removeItem("lb_admin_password");
    localStorage.removeItem("lb_admin_auth");
    localStorage.removeItem("lb_admin_user");
    localStorage.removeItem("lb_admin_token");
    localStorage.removeItem("lb_admin_password");
    localStorage.removeItem("lb_mobile_user");
    localStorage.removeItem("lb_tg_user");
    updateAdminUIAuth(false);
    showToast("Signed out of the admin console.");
  });
  $("clear-activity").addEventListener("click", () => {
    state.activities = [];
    saveState();
    renderActivity();
    showToast("Activity list cleared.");
  });
  $("refresh-transactions").addEventListener("click", () => {
    showToast("Fetching latest requests from server...");
    if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getAdminOverview) {
      LuckyBingoAPI.getAdminOverview().then((data) => {
        if (data && Array.isArray(data.transactions)) {
          state.transactions = data.transactions.map((tx) => ({
            id: tx.id,
            playerId: tx.playerId || `LB-${String(tx.user_id).slice(-5)}`,
            userId: tx.user_id,
            user_id: tx.user_id,
            player: tx.player || tx.first_name || (tx.username ? `@${tx.username}` : (tx.phone || tx.phone_number || "Player")),
            phone: tx.phone || tx.phone_number || "",
            type: tx.type,
            method: tx.method || "Telebirr",
            amount: Number(tx.amount) || 0,
            requested: tx.requested || tx.created_at || "Recent",
            status: (tx.status === "completed" || tx.status === "approved") ? "approved" : tx.status,
            heldFromBalance: Boolean(tx.heldFromBalance),
            deducted: Boolean(tx.deducted),
          }));
          renderTransactions();
          renderFinanceSummary();
          showToast(`Synced ${state.transactions.length} transactions from server.`);
        } else {
          showToast("Server sync completed.");
        }
      }).catch(() => {
        showToast("Could not reach server. Retrying in background...", "warning");
      });
    } else {
      renderTransactions();
      showToast("Transaction queue refreshed.");
    }
  });
  $("export-transactions").addEventListener("click", exportTransactions);
  $("export-players").addEventListener("click", exportPlayers);
  const exportRepBtn = $("export-report");
  if (exportRepBtn) {
    exportRepBtn.addEventListener("click", exportCurrentReport);
  }
  const repRangeSel = $("report-range");
  if (repRangeSel) {
    repRangeSel.addEventListener("change", (e) => {
      currentReportRange = e.target.value;
      renderReports();
    });
  }
  $("player-filter-button").addEventListener("click", () => showToast("Use the status menu or search field to narrow players."));
  $("player-form").addEventListener("submit", savePlayerFromForm);
  $("password-form").addEventListener("submit", savePassword);

  // Balance Modal & Phone Modal Listeners
  const quickBalBtn = $("btn-quick-balance");
  if (quickBalBtn) {
    quickBalBtn.addEventListener("click", () => openBalanceModal(null));
  }
  const balForm = $("balance-form");
  if (balForm) {
    balForm.addEventListener("submit", saveBalanceTransaction);
  }
  const phoneForm = $("phone-form");
  if (phoneForm) {
    phoneForm.addEventListener("submit", savePhoneFromForm);
  }
  const btnDep = $("btn-type-deposit");
  if (btnDep) {
    btnDep.addEventListener("click", () => setBalanceMode("deposit"));
  }
  const btnWth = $("btn-type-withdraw");
  if (btnWth) {
    btnWth.addEventListener("click", () => setBalanceMode("withdraw"));
  }
  const balAmtInput = $("balance-form-amount");
  if (balAmtInput) {
    balAmtInput.addEventListener("input", updateBalanceModalPreview);
  }
  setupBalanceModalSearch();

  const playerSelectEl = $("balance-modal-select-player");
  if (playerSelectEl) {
    playerSelectEl.addEventListener("change", (e) => {
      const selId = e.target.value;
      if (!selId) return;
      const playerPool = state.players.length > 0 ? state.players : (() => {
        try {
          return JSON.parse(localStorage.getItem("lb_admin_cached_players") || "[]");
        } catch (_) { return []; }
      })();
      const p = playerPool.find((x) => String(x.id) === String(selId));
      if (p) {
        selectBalancePlayer(p);
      }
    });
  }
  document.querySelectorAll("#balance-modal .admin-chip-btn").forEach((chip) => {
    chip.addEventListener("click", () => {
      const addAmt = parseFloat(chip.dataset.amt) || 0;
      const curVal = parseFloat($("balance-form-amount")?.value) || 0;
      const inputEl = $("balance-form-amount");
      if (inputEl) {
        inputEl.value = curVal + addAmt;
        updateBalanceModalPreview();
      }
    });
  });
  $("transaction-search").addEventListener("input", (event) => {
    transactionQuery = event.target.value.trim().toLowerCase();
    renderTransactions();
  });
  $("transaction-status-filter").addEventListener("change", (event) => {
    transactionStatusFilter = event.target.value;
    renderTransactions();
  });
  $("player-search").addEventListener("input", (event) => {
    playerQuery = event.target.value.trim().toLowerCase();
    renderPlayers();
  });
  $("player-status-filter").addEventListener("change", (event) => {
    playerStatusFilter = event.target.value;
    renderPlayers();
  });
  $("call-interval").addEventListener("change", startLiveTimer);
  $("room-add-form").addEventListener("submit", addRoomFromForm);
  window.addEventListener("hashchange", () => showSection(window.location.hash.slice(1), false));
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      showSection("players");
      $("player-search").focus();
    }
    if (event.key === "Escape") {
      document.querySelectorAll(".admin-modal-backdrop:not([hidden])").forEach((modal) => { modal.hidden = true; });
      document.querySelectorAll(".admin-action-menu.is-open").forEach((menu) => menu.classList.remove("is-open"));
    }
  });
}

function syncAdminWithServer() {
  if (typeof LuckyBingoAPI === "undefined" || !checkAdminAuth()) return;

  // Immediately start live polling so players & rooms load right away
  _startAdminDataPoll();

  // Background server authentication if token is not cached
  const hasToken = sessionStorage.getItem("lb_admin_token") || localStorage.getItem("lb_admin_token");
  if (!hasToken && LuckyBingoAPI.adminLogin) {
    const savedPass = sessionStorage.getItem("lb_admin_password") || localStorage.getItem("lb_admin_password") || ADMIN_AUTH_CONFIG.password;
    const savedUser = (sessionStorage.getItem("lb_admin_user") || localStorage.getItem("lb_admin_user") || "admin").replace(/^@/, "").toLowerCase();
    LuckyBingoAPI.adminLogin(savedUser, savedPass).then((res) => {
      if (res && res.token) {
        sessionStorage.setItem("lb_admin_token", res.token);
        localStorage.setItem("lb_admin_token", res.token);
      }
    }).catch(() => {});
  }
}

function _startAdminDataPoll() {
  LuckyBingoAPI.startAdminPoll((data) => {
    const statusEl = $("admin-server-status");
    if (!data || data.error) {
      if (statusEl) {
        statusEl.textContent = "🟡 Reconnecting...";
        statusEl.style.color = "#d97706";
      }
      if (data && data.error && String(data.error).toLowerCase().includes("unauthorized")) {
        sessionStorage.removeItem("lb_admin_token");
        localStorage.removeItem("lb_admin_token");
      }
      return;
    }

    if (statusEl) {
      const txCount = Array.isArray(data.transactions) ? data.transactions.length : state.transactions.length;
      statusEl.textContent = `🟢 Live Server (${txCount} txs)`;
      statusEl.style.color = "#16a34a";
    }

    // 1. Sync rooms from authoritative server
    if (Array.isArray(data.rooms) && data.rooms.length > 0) {
      data.rooms.forEach((sRoom) => {
        const localRoom = state.rooms.find((r) => String(r.id) === String(sRoom.room_id || sRoom.id));
        if (localRoom) {
          localRoom.players = sRoom.player_count || (sRoom.players ? sRoom.players.length : 0);
          localRoom.status = sRoom.status === "open" ? "waiting" : sRoom.status;
          localRoom.enabled = sRoom.enabled !== false;
          localRoom.roundId = `#LB-${sRoom.round_id || "0"}`;
          localRoom.prizePool = localRoom.players * localRoom.stake;
          localRoom.called = Array.isArray(sRoom.calls) ? sRoom.calls : [];
          localRoom.lastCall = localRoom.called.length > 0 ? String(localRoom.called[localRoom.called.length - 1]) : "—";
          localRoom.realPlayersList = sRoom.players || [];
        }
      });
      renderRooms();
      renderLive();
      renderDashboard();
    }

    // 2. Sync transactions from SQLite database
    if (Array.isArray(data.transactions)) {
      state.transactions = data.transactions.map((tx) => ({
        id: tx.id,
        playerId: tx.playerId || `LB-${String(tx.user_id).slice(-5)}`,
        userId: tx.user_id,
        user_id: tx.user_id,
        player: tx.player || tx.first_name || (tx.username ? `@${tx.username}` : (tx.phone || tx.phone_number || "Player")),
        phone: tx.phone || tx.phone_number || "",
        type: tx.type,
        method: tx.method || "Telebirr",
        amount: Number(tx.amount) || 0,
        requested: tx.requested || tx.created_at || "Recent",
        status: (tx.status === "completed" || tx.status === "approved") ? "approved" : tx.status,
        heldFromBalance: Boolean(tx.heldFromBalance),
        deducted: Boolean(tx.deducted),
      }));
      renderTransactions();
      renderFinanceSummary();
    }

    // 3. Sync registered users / players from authoritative backend
    syncPlayersFromOverview(data);
    renderPlayers();
    populateBalanceModalPlayers();

    // 4. Sync metrics
    if (data.metrics) {
      state.metrics = {
        ...state.metrics,
        totalPlayers: data.metrics.totalPlayers ?? state.players.length,
        verifiedPlayers: data.metrics.verifiedPlayers ?? state.players.length,
        newPlayers: data.metrics.newPlayers ?? state.players.length,
        blockedPlayers: data.metrics.blockedPlayers ?? state.players.filter((p) => p.status === "blocked").length,
        activePlayers: data.metrics.activePlayers ?? state.players.filter((p) => p.status !== "blocked").length,
        processedToday: data.metrics.processedToday ?? (Number(data.metrics.totalDeposits || 0) + Number(data.metrics.totalWithdrawals || 0)),
      };
    }

    // 5. Sync settings from authoritative server
    if (data.settings) {
      const s = data.settings;
      if (typeof s.commission === "number" && settings.commission !== s.commission) {
        settings.commission = s.commission;
        const commInp = $("setting-commission");
        if (commInp && document.activeElement !== commInp) commInp.value = settings.commission;
      }
      const winPat = s.winning_pattern || s.winningPattern;
      if (winPat && settings.winningPattern !== winPat) {
        settings.winningPattern = winPat;
        const patInp = $("setting-winning-pattern");
        if (patInp && document.activeElement !== patInp) patInp.value = settings.winningPattern;
      }
      const cd = typeof s.countdown === "number" ? s.countdown : null;
      if (cd !== null && settings.countdown !== cd) {
        settings.countdown = cd;
        const cdInp = $("setting-countdown");
        if (cdInp && document.activeElement !== cdInp) cdInp.value = settings.countdown;
      }
      const sb = s.starting_bonus ?? s.startingBonus;
      if (typeof sb === "number" && settings.startingBonus !== sb) {
        settings.startingBonus = sb;
        const sbInp = $("setting-starting-bonus");
        if (sbInp && document.activeElement !== sbInp) sbInp.value = settings.startingBonus;
      }
      if (s.depositTelebirrPhone) settings.depositTelebirrPhone = s.depositTelebirrPhone;
      if (s.depositTelebirrName) settings.depositTelebirrName = s.depositTelebirrName;
      if (s.depositCbeBirrPhone) settings.depositCbeBirrPhone = s.depositCbeBirrPhone;
      if (s.depositCbeBirrName) settings.depositCbeBirrName = s.depositCbeBirrName;
      if (s.depositMpesaPhone) settings.depositMpesaPhone = s.depositMpesaPhone;
      if (s.depositMpesaName) settings.depositMpesaName = s.depositMpesaName;
    }

    renderDashboard();
    renderLive();
    renderTransactions();
    renderPlayers();

    // 6. Sync live reports
    if (data.reports) {
      state.reports = data.reports;
      renderReports();
    }
  }, 1500);
}

function initialise() {
  const isAuth = checkAdminAuth();
  const savedUser = sessionStorage.getItem("lb_admin_user") || localStorage.getItem("lb_admin_user") || "@Su121316";
  updateAdminUIAuth(isAuth, savedUser);
  syncAdminWithServer();

  bindSettings();
  bindEvents();
  renderAll();
  showSection(window.location.hash.slice(1) || "overview", false);
  setInterval(() => {
    const updated = $("last-updated");
    if (updated) updated.textContent = "Updated just now";
  }, 60000);

  // When returning to admin tab from another app, immediately re-sync with server!
  window.addEventListener("focus", () => {
    if (checkAdminAuth()) syncAdminWithServer();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && checkAdminAuth()) syncAdminWithServer();
  });
}

initialise();

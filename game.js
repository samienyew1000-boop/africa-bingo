
// Purge legacy Lucky Bingo keys to ensure complete isolation
try {
  localStorage.removeItem("lucky-bingo-balance");
  localStorage.removeItem("lucky-bingo-starting-bonus-claimed");
  localStorage.removeItem("lucky-bingo-admin-state-v1");
  localStorage.removeItem("lucky-bingo-admin-settings-v1");
} catch (_) {}

// Ensure brand header is always Mega Bingo
function ensureBrandTitle() {
  const bShort = document.querySelector(".lb-brand-short");
  if (bShort) bShort.textContent = "Mega";
  const bDot = document.querySelector(".lb-brand-dot");
  if (bDot) bDot.textContent = "";
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", ensureBrandTitle);
} else {
  ensureBrandTitle();
}
"use strict";

const BALANCE_KEY = "mega-bingo-balance";
const STARTING_BONUS_CLAIMED_KEY = "mega-bingo-starting-bonus-claimed";
const ADMIN_STATE_KEY = "mega-bingo-admin-state-v1";
const ADMIN_SETTINGS_KEY = "mega-bingo-admin-settings-v1";
const ROOM_CATALOG_KEY = "mega-bingo-room-catalog-v1";
const ROOM_LIFECYCLE_KEY = "mega-bingo-room-lifecycle-v1";
const LAST_WINNING_CARDS_KEY = "mega-bingo-last-winning-cards-v1";
const CARD_DATA_URL = "card%20number.json";
const START_BALANCE = 0;
const DEFAULT_STARTING_BONUS = 0;
const CARD_COUNT = 5000;
const MAX_PICK = 50;
const CALL_MS = 3200;
const DEFAULT_PICK_SECS = 30;
const DEFAULT_WINNING_PATTERN = "2";
const WINNING_PATTERNS = Object.freeze(["2"]);
const ROOM_GAME_MS = CALL_MS * 75;
const ROOM_UPDATE_MS = 2400;
const ROOM_STATUS_UPDATE_MS = 1000;
const COMMISSION_RATE = 0.2;
const MIN_WALLET_AMOUNT = 50;
const PLAYER_ID = "LB-PLAYER";
const PLAYER_NAME = "Mega Bingo Player";
const PAYMENT_METHODS = Object.freeze({
  Telebirr: { accountName: "helen", accountNumber: "0941434534" },
});

const ROOMS = [
  { id: "10", stake: 10, displayName: "10 No 1", color: "green", players: 0, status: "waiting" },
];

const DEFAULT_LAST_WINNING_CARDS = Object.freeze([
  { cardId: 440, name: "RAS", stake: 10, prize: 380 },
  { cardId: 157, name: "Mengistu", stake: 5, prize: 1155 },
  { cardId: 22, name: "Don Deva", stake: 5, prize: 362 },
  { cardId: 230, name: "Yilma Mamo", stake: 5, prize: 362 },
  { cardId: 268, name: "Abraha", stake: 5, prize: 362 },
]);
const BOT_WINNER_NAMES = Object.freeze(DEFAULT_LAST_WINNING_CARDS.map((winner) => winner.name));

const LETTERS = ["B", "I", "N", "G", "O"];
const COL_RANGES = [
  [1, 15],
  [16, 30],
  [31, 45],
  [46, 60],
  [61, 75],
];

const $ = (id) => document.getElementById(id);
const views = {
  landing: $("view-landing"),
  lobby: $("view-lobby"),
  pick: $("view-pick"),
  game: $("view-game"),
};

let startingBonusAwarded = 0;
let balance = loadInitialBalance();
let stake = 10;
let selected = new Set();
let selectedPreviewId = null;
let takenByOthers = new Set();
let mobilePanelTab = "game";
let cardDefs = {};
let cardNumbers = [];
let cardsReady = false;
let cardsLoadError = false;
let called = [];
let manualMarked = new Set();
const AUTO_MARK_STORAGE_KEY = "mega-bingo-auto-mark";
let autoMarkingEnabled = (() => {
  const saved = localStorage.getItem(AUTO_MARK_STORAGE_KEY) ?? localStorage.getItem("waliya-bingo-auto-mark");
  return saved !== null ? saved === "1" : true;
})();
let lastCalledNumber = null;
let lastCallBlinkTimeout = null;
let soundEffectsEnabled = localStorage.getItem("lucky-bingo-sound-enabled") !== "0";
const VOICE_STORAGE_KEY = "mega-bingo-selected-voice";
const SUPPORTED_VOICES = ["amharic", "oromgna", "tigregna"];
let selectedVoice = (() => {
  const saved = localStorage.getItem(VOICE_STORAGE_KEY) || localStorage.getItem("waliya-bingo-selected-voice");
  return SUPPORTED_VOICES.includes(saved) ? saved : "amharic";
})();

const TIGREGNA_AUDIO_MAP = {
  1: "tb1-u8-amm-y.mp3", 2: "tb2-DnFGXGK3.mp3", 3: "tb3-Ruwscjl-.mp3", 4: "tb4-D1Imot9q.mp3", 5: "tb5-Bdq-FmX7.mp3",
  6: "tb6-rmjcnyBD.mp3", 7: "tb7-DXoZQcwX.mp3", 8: "tb8-BaCBaRbX.mp3", 9: "tb9-Bn8Heffg.mp3", 10: "tb10-Chf3-Np3.mp3",
  11: "tb11-Cu4U_kn4.mp3", 12: "tb12-DWiFR0ih.mp3", 13: "tb13-DShnYfRm.mp3", 14: "tb14-SGbBsq8y.mp3", 15: "tb15-DQQkZxqa.mp3",
  16: "ti16-wu_v3Nfq.mp3", 17: "ti17-PLUUsM_W.mp3", 18: "ti18-CfSEBXAN.mp3", 19: "ti19-Cjf6X9tP.mp3", 20: "ti20-ClazJcYh.mp3",
  21: "ti21-DjzZpHhn.mp3", 22: "ti22-Bohak4jM.mp3", 23: "ti23-h7lBTSAS.mp3", 24: "ti24-CvbFRm3M.mp3", 25: "ti25-Dwo-U3lx.mp3",
  26: "ti26-DiOzfuRw.mp3", 27: "ti27-Cul0pD3m.mp3", 28: "ti28-Dlv1DPi0.mp3", 29: "ti29-hvfZnt_H.mp3", 30: "ti30-CFlZtU2b.mp3",
  31: "tn31-CEYw_eNg.mp3", 32: "tn32-DpB4DkAe.mp3", 33: "tn33-CW3_C5P4.mp3", 34: "tn34-ojDGH3oc.mp3", 35: "tn35-CQsTCEi3.mp3",
  36: "tn36-CvdnN_ar.mp3", 37: "tn37-DuwWLKC_.mp3", 38: "tn38-D8wAGDK0.mp3", 39: "tn39-D0DO67xk.mp3", 40: "tn40-De2ic06h.mp3",
  41: "tn41-CjTKEU3B.mp3", 42: "tn42-BPAmVAML.mp3", 43: "tn43-CtaQ0XgQ.mp3", 44: "tn44-PjzqJlZX.mp3", 45: "tn45-CgDded1V.mp3",
  46: "tg46-ClGf6b-s.mp3", 47: "tg47-0t8CLx0l.mp3", 48: "tg48-DW9h3Sq5.mp3", 49: "tg49-0NwURg2A.mp3", 50: "tg50-m_irPmFo.mp3",
  51: "tg51-FjtFdSX3.mp3", 52: "tg52-Chi7sIgr.mp3", 53: "tg53-DmOgIzDZ.mp3", 54: "tg54-CRP9EeFU.mp3", 55: "tg55-CXd4xjcU.mp3",
  56: "tg56-D3gaoMuL.mp3", 57: "tg57-Du3ibdpN.mp3", 58: "tg58-Cn_dBl0Y.mp3", 59: "tg59-BmqFm1_u.mp3", 60: "tg60-maMs9xff.mp3",
  61: "to61-CYJXWcAk.mp3", 62: "to62-CYd1MZpV.mp3", 63: "to63-CL-KyV9q.mp3", 64: "to64-D2vsehJw.mp3", 65: "to65-clFqryvR.mp3",
  66: "to66-DfMmYJiI.mp3", 67: "to67-B8In0f2e.mp3", 68: "to68-D8hrQhaZ.mp3", 69: "to69-hDkOCBzt.mp3", 70: "to70-6pM3Ft9G.mp3",
  71: "to71-BbIMP-_K.mp3", 72: "to72-CgcgqWCh.mp3", 73: "to73-DQOrK0nq.mp3", 74: "to74-Ck2l_K0y.mp3", 75: "to75-ttBiMotP.mp3"
};

function getSelectedVoice() {
  return selectedVoice || "amharic";
}

function setVoice(voice, playSample = false) {
  if (!SUPPORTED_VOICES.includes(voice)) return;
  selectedVoice = voice;
  localStorage.setItem(VOICE_STORAGE_KEY, voice);
  document.querySelectorAll(".lb-voice-select").forEach((el) => {
    el.value = voice;
  });
  const voiceNames = {
    amharic: "Amharic (አማርኛ)",
    oromgna: "Afaan Oromoo",
    tigregna: "Tigrinya (ትግርኛ)",
  };
  toast(`VOICE: ${voiceNames[voice] || voice.toUpperCase()}`, "win");
  if (playSample && soundEffectsEnabled) {
    try {
      const sample = new Audio(`assets/audio/${voice}/b1.mp3`);
      sample.play().catch(() => {});
    } catch (e) {}
  }
}

let currentCallAudio = null;
let callPool = [];
let callTimer = null;
let pickTimer = null;
let winnerTimer = null;
let winnerPendingTimeout = null;
const displayedResultIds = new Set();
let roomTimer = null;
let roomStatusTimer = null;
let roomLifecycle = loadRoomLifecycle();
let lastWinningCards = loadLastWinningCards();
let activeRoomId = "10";
let pickLeft = null;
let pickEndsAt = 0;
let playing = false;
let gameWaiting = false;
let entryCharged = false;
let claimed = false;
let botPlayers = 0;
let roundOutcome = null;
let roundWinnerName = "";
let roundWinKind = "";
let roundWinCardId = null;
let walletState = { deposit: "Telebirr", withdraw: "Telebirr" };
// The server owns room membership, counts, rounds, countdowns, and calls.
// This map contains only the latest server snapshots used to render the UI.
let serverRoomStates = {};

// =============================================================================
// SERVER-SIDE SYNCHRONIZATION (CROSS-DEVICE SYNC)
// =============================================================================
let hasCheckedInitialLowBalance = false;
let lowBalanceIntervalId = null;

function showLowBalanceModal(force = false) {
  const modal = $("low-balance-modal");
  if (!modal) return;
  const curBal = Number(balance) || 0;
  if (curBal >= 10) {
    modal.hidden = true;
    return;
  }
  if (!force) {
    const walletPanel = $("wallet-panel");
    const phoneGate = $("phone-gate-modal");
    if ((walletPanel && !walletPanel.hidden) || (phoneGate && !phoneGate.hidden) || playing) {
      return;
    }
  }
  const fmtVal = `${Math.floor(curBal) === curBal ? curBal : curBal.toFixed(2)} Birr`;
  const curTextEl = $("low-balance-current-text");
  const boxValEl = $("low-balance-box-val");
  const fillEl = $("low-balance-progress-fill");
  if (curTextEl) curTextEl.textContent = fmtVal;
  if (boxValEl) boxValEl.textContent = fmtVal;
  if (fillEl) {
    const pct = Math.min(100, Math.max(4, Math.round((curBal / 10) * 100)));
    fillEl.style.width = `${pct}%`;
  }
  modal.hidden = false;
}

function closeLowBalanceModal() {
  const modal = $("low-balance-modal");
  if (modal) modal.hidden = true;
}

function startLowBalanceReminderLoop() {
  if (lowBalanceIntervalId) return;
  lowBalanceIntervalId = setInterval(() => {
    if (Number(balance) < 10) {
      showLowBalanceModal(false);
    }
  }, 5 * 60 * 1000);
}

async function syncProfileWithServer() {
  if (typeof LuckyBingoAPI === "undefined") return;
  try {
    const user = await LuckyBingoAPI.getProfile();
    if (!user || user.error) return;

    if (user && user.role) {
      if (user.role !== "admin") {
        clearAdminAuthStorage();
      }
      const mUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser) ? LuckyBingoAPI.getMobileUser() : null;
      if (mUser && mUser.role !== user.role) {
        mUser.role = user.role;
        localStorage.setItem("lb_mobile_user", JSON.stringify(mUser));
      }
    }

    if (typeof user.balance === "number") {
      balance = Number(user.balance);
      // Cache only the last server value for paint-time fallback. It is never
      // used as an authority for charging, refunds, or winnings.
      localStorage.setItem(BALANCE_KEY, String(balance));
      if (balance >= 10) {
        closeLowBalanceModal();
      } else if (!hasCheckedInitialLowBalance) {
        hasCheckedInitialLowBalance = true;
        showLowBalanceModal(false);
      }
      hasCheckedInitialLowBalance = true;
      startLowBalanceReminderLoop();
    }

    try {
      const txRes = await LuckyBingoAPI.apiRequest("/api/my-transactions");
      if (txRes && txRes.ok && Array.isArray(txRes.transactions)) {
        const saved = JSON.parse(localStorage.getItem(ADMIN_STATE_KEY) || "{}");
        saved.transactions = txRes.transactions;
        localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(saved));
      }
    } catch (e) {}

    if (user.active_room) {
      const recoveredRoomId = String(user.active_room.room_id);
      if (activeRoomId === null || activeRoomId === recoveredRoomId) {
        activeRoomId = recoveredRoomId;
        selected = new Set((user.active_room.card_ids || []).map(Number));
        stake = Number(activeRoomId) || stake;
        serverRoomStates[recoveredRoomId] = {
          ...(serverRoomStates[recoveredRoomId] || {}),
          room_id: recoveredRoomId,
          status: user.active_room.status,
          round_id: user.active_room.current_round_id ?? user.active_room.round_id,
          countdown_ends_at: Number(user.active_room.countdown_ends_at || 0),
        };
        const recoveredStatus = user.active_room.status;
        if (recoveredStatus === "live") {
          entryCharged = true;
          if (!playing) beginLiveGame();
        } else if (!playing && !views.pick.classList.contains("is-on")) {
          showView("pick");
          buildCardGrid();
          renderCartelaPreview();
          if (recoveredStatus === "countdown") {
            const startsAt = Number(user.active_room.countdown_ends_at || 0) * 1000;
            startPickCountdown(startsAt, `countdown:${user.active_room.current_round_id}:server`);
          } else {
            setupPickWaitingState();
          }
        }
        LuckyBingoAPI.stopLobbyPoll();
        LuckyBingoAPI.startRoomPoll(activeRoomId, handleServerRoomState, 800);
      }
    }

    renderBalance();
    updatePickInfo();
  } catch (e) {
    console.warn("Server profile sync error:", e);
  }
}

function updateLandingLiveTracker(rooms) {
  const tracker = $("landing-live-tracker");
  if (!tracker) return;

  const mUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser) ? LuckyBingoAPI.getMobileUser() : null;
  const isTg = Boolean(window.Telegram?.WebApp?.initDataUnsafe?.user?.id);
  if (mUser || isTg) {
    tracker.style.display = "none";
    return;
  }

  const roomList = Array.isArray(rooms) ? rooms : Object.values(serverRoomStates || {});
  const liveRoom = roomList.find((r) => r.status === "live" && Array.isArray(r.calls) && r.calls.length > 0);
  const cdRoom = !liveRoom ? roomList.find((r) => r.status === "countdown") : null;
  const endedRoom = !liveRoom && !cdRoom ? roomList.find((r) => r.status === "ended" && Array.isArray(r.calls) && r.calls.length > 0) : null;
  const activeTrackerRoom = liveRoom || cdRoom || endedRoom;

  if (!activeTrackerRoom) {
    // If no game has started, keep landing view clean as user requested
    tracker.style.display = "none";
    return;
  }

  tracker.style.display = "flex";
  const isLive = activeTrackerRoom.status === "live";
  const isCd = activeTrackerRoom.status === "countdown";
  const calls = activeTrackerRoom.calls || [];
  const latestBall = calls.length ? calls[calls.length - 1] : null;
  const remBalls = Math.max(0, 75 - calls.length);

  const elPattern = $("llt-pattern");
  if (elPattern) {
    if (isLive) {
      elPattern.textContent = currentLang === "en" ? "4 Corners (Live Game)" : "4 ስክሪ የማያገናኙ (የቀጥታ ጨዋታ)";
    } else if (isCd) {
      const cdSec = activeTrackerRoom.countdown_remaining || 15;
      elPattern.textContent = currentLang === "en" ? `Game starts in ${cdSec}s` : `ጨዋታ በ ${cdSec} ሰከንድ ውስጥ ይጀምራል`;
    } else {
      elPattern.textContent = currentLang === "en" ? "4 Corners (Last Game)" : "4 ስክሪ የማያገናኙ (ያለፈ ጨዋታ)";
    }
  }

  const elBadge = $("llt-badge");
  if (elBadge) {
    const dotColor = isLive ? "#10b981" : isCd ? "#3b82f6" : "#f59e0b";
    const badgeText = currentLang === "en" ? (isLive ? "LIVE" : isCd ? "STARTING" : "ENDED") : "ቀጥታ";
    elBadge.innerHTML = `<i class="lb-llt-pulse" style="background:${dotColor};box-shadow:0 0 6px ${dotColor};"></i> ${badgeText}`;
  }

  const elFooter = $("llt-footer");
  if (elFooter) {
    if (isLive) {
      elFooter.textContent = currentLang === "en" ? `${remBalls} balls remaining` : `የቀሩ ${remBalls} ኳሶች`;
    } else if (isCd) {
      elFooter.textContent = currentLang === "en" ? "Get ready to play!" : "ካርቴላዎችን ለመምረጥ ይመዝገቡ!";
    } else {
      elFooter.textContent = currentLang === "en" ? `Last game remaining ${remBalls} balls` : `ያለፈውን ጨዋታ የቀሩ ${remBalls} ኳሶች`;
    }
  }

  const ballsRow = $("llt-balls-row");
  if (ballsRow) {
    if (calls.length) {
      const latestLetter = letterFor(latestBall);
      const prevCalls = calls.slice(0, -1).reverse();

      let html = `<div class="lb-llt-ball-latest">${latestLetter}-${latestBall}</div>`;
      for (const n of prevCalls) {
        const letCode = letterFor(n);
        html += `<div class="lb-llt-ball is-${letCode.toLowerCase()}">${letCode}-${n}</div>`;
      }
      ballsRow.innerHTML = html;
    } else if (isCd) {
      ballsRow.innerHTML = `<div style="padding: 10px 14px; font-size: 13px; font-weight: 700; color: #4338ca; width: 100%; text-align: center;">🎲 ${currentLang === "en" ? "Next round is about to start..." : "ቀጣዩ ዙር ሊጀመር ነው..."}</div>`;
    }
  }
}

function updatePickLiveTracker(sState) {
  const tracker = $("pick-live-tracker");
  if (tracker) tracker.style.setProperty("display", "none", "important");
  return;

  const currentPattern = sState?.pattern || { id: "2_lines", name: "2 መስመር", label: "2 መስመር ዝግ", targetLines: 2 };
  const nextPattern = sState?.next_pattern || { id: "2_lines", name: "2 መስመር", label: "2 መስመር ዝግ", targetLines: 2 };
  const isLive = sState?.status === "live";
  const isCd = sState?.status === "countdown";
  const calls = Array.isArray(sState?.calls) ? sState.calls : [];
  const latestBall = calls.length ? calls[calls.length - 1] : null;
  const remBalls = Math.max(0, 75 - calls.length);

  const cardTitle = $("plt-card-title");
  const titlePill = $("plt-title-pill");
  const patternEl = $("plt-pattern");
  const badgeEl = $("plt-badge");
  const footerEl = $("plt-footer");
  const ballsRow = $("plt-balls-row");
  const lineCurrent = $("plt-line-current");
  const lineNext = $("plt-line-next");
  const infoText = $("plt-info-text");

  if (cardTitle) {
    cardTitle.textContent = isLive ? "የቀጥታ ጨዋታ" : "ቀጣይ ጨዋታ";
  }
  if (titlePill) {
    titlePill.textContent = isLive ? "ቀጥታ" : "ቀጣይ ጨዋታ";
  }

  if (patternEl) {
    if (isLive) {
      patternEl.textContent = `${currentPattern.name || "2 መስመር"} (የቀጥታ ጨዋታ)`;
    } else if (isCd) {
      patternEl.textContent = `${currentPattern.name || "2 መስመር"} (ሊጀመር ነው)`;
    } else {
      const pastName = sState?.last_result?.pattern || currentPattern.name || "2 መስመር";
      patternEl.textContent = `${pastName} (ያለፈ ጨዋታ)`;
    }
  }

  if (badgeEl) {
    badgeEl.textContent = isLive ? "ቀጥታ" : (isCd ? "ዝግጁ" : "ቀጥታ");
  }

  if (footerEl) {
    if (isLive) {
      footerEl.textContent = `የቀሩ ${remBalls} ኳሶች`;
    } else if (calls.length) {
      footerEl.textContent = `ያለፈውን ጨዋታ የቀሩ ${remBalls} ኳሶች`;
    } else {
      footerEl.textContent = `ይህ ዙር በ ${currentPattern.label || "2 መስመር ዝግ"} ይጫወታል`;
    }
  }

  if (ballsRow) {
    if (calls.length) {
      const latestLetter = letterFor(latestBall);
      const prevCalls = calls.slice(0, -1).reverse();
      let html = `<div class="lb-plt-ball-latest">${latestLetter}-${latestBall}</div>`;
      for (const n of prevCalls) {
        const letCode = letterFor(n);
        html += `<div class="lb-plt-ball is-${letCode.toLowerCase()}">${letCode}-${n}</div>`;
      }
      ballsRow.innerHTML = html;
    } else {
      ballsRow.innerHTML = `<div style="padding: 10px 14px; font-size: 13px; font-weight: 700; color: #4338ca; width: 100%; text-align: center;">🎲 ${isCd ? "ጨዋታው ሊጀመር ነው... ቁጥሮች በቅርቡ ይወጣሉ" : "ካርቴላዎችን ይምረጡ፤ ቁጥሮች ሲወጡ እዚህ ይታያሉ"}</div>`;
    }
  }

  if (lineCurrent) {
    if (isLive) {
      lineCurrent.textContent = `የአሁኑ ጨዋታ · ${currentPattern.label || "2 መስመር ዝግ"}`;
    } else {
      const pastPatternName = sState?.last_result?.pattern || currentPattern.label || "2 መስመር ዝግ";
      lineCurrent.textContent = `ያለፊት ጨዋታ · ${pastPatternName}`;
    }
  }

  if (lineNext) {
    lineNext.textContent = `ቀጣይ ዝግጁ · ${currentPattern.label || "2 መስመር ዝግ"} · አሁን ለቀጣይ ጨዋታ መመዝገብ ይቻላል`;
  }

  if (infoText) {
    infoText.textContent = `ይህ ዙር የሚጫወተው በ ${currentPattern.label || "2 መስመር ዝግ"} ነው። የሚቀጥለው ዙር ደግሞ ${nextPattern.label || "2 መስመር ዝግ"} ይሆናል!`;
  }
}

let lobbyPollSyncCounter = 0;
function startServerLobbySync() {
  if (typeof LuckyBingoAPI === "undefined") return;
  LuckyBingoAPI.startLobbyPoll((data) => {
    lobbyPollSyncCounter++;
    if (lobbyPollSyncCounter % 3 === 0) {
      syncProfileWithServer();
    }
    if (data && data.user && typeof data.user.balance === "number") {
      const serverBal = Number(data.user.balance);
      if (balance !== serverBal) {
        balance = serverBal;
        localStorage.setItem(BALANCE_KEY, String(balance));
        renderBalance();
        updateBalancePillDisplay();
      }
    }
    if (!data || data.error || !Array.isArray(data.rooms)) return;
    for (const sRoom of data.rooms) {
      const rid = String(sRoom.room_id || sRoom.id);
      serverRoomStates[rid] = { ...sRoom };
      const startsAt = Number(sRoom.countdown_ends_at || 0) * 1000;
      roomLifecycle[rid] = {
        ...(roomLifecycle[rid] || {}),
        phase: sRoom.status === "countdown" ? "countdown" : sRoom.status === "live" ? "live" : "open",
        startsAt,
        roundId: String(sRoom.round_id ?? "0"),
        lifecycleKey: `${sRoom.status}:${sRoom.round_id}:server`,
      };
    }
    if (data.settings) {
      try {
        const saved = JSON.parse(localStorage.getItem(ADMIN_SETTINGS_KEY) || "{}");
        const merged = { ...saved, ...data.settings };
        localStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify(merged));
        updateDepositAccount();
      } catch (e) {}
    }
    updateLandingLiveTracker(data.rooms);
    if (views.lobby && views.lobby.classList.contains("is-on")) renderRooms();
  }, 1500);
}

let activeRoundId = null;

function handleServerRoomState(sState) {
  if (!sState || sState.error) return;
  const rid = String(sState.room_id || sState.id || activeRoomId);
  serverRoomStates[rid] = { ...serverRoomStates[rid], ...sState };
  if (activeRoomId && rid !== String(activeRoomId)) return;

  const mUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser) ? LuckyBingoAPI.getMobileUser() : null;
  const tgUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getTelegramUser) ? LuckyBingoAPI.getTelegramUser() : null;
  const current = mUser || tgUser;
  const myId = current?.id;

  // Track round ID: whenever the server advances to a new round, start with a 100% clean board!
  const sRoundId = String(sState.round_id || "");
  if (sRoundId && activeRoundId !== null && sRoundId !== activeRoundId) {
    selected.clear();
    selectedPreviewId = null;
    takenByOthers.clear();
    botPlayers = 0;
    activeRoundId = sRoundId;
    if (views.pick && views.pick.classList.contains("is-on")) {
      paintPicks();
      renderCartelaPreview();
      updatePickInfo();
      renderPickRoomSummary();
    }
  } else if (sRoundId) {
    activeRoundId = sRoundId;
  }

  // 1. Sync cards taken by other players in this room
  if (sState.status !== "ended" && Array.isArray(sState.players)) {
    takenByOthers.clear();
    sState.players.forEach((player) => {
      const isMine = myId && String(player.user_id) === String(myId);
      const cids = Array.isArray(player.card_ids) ? player.card_ids : (typeof player.card_ids === "string" ? JSON.parse(player.card_ids || "[]") : []);
      if (!isMine) {
        cids.forEach((cid) => takenByOthers.add(Number(cid)));
      } else {
        // ONLY restore selected cards if the player is currently in an active LIVE game screen (e.g. page reload during play)
        // NEVER auto-restore old cards when selecting cards for a new round in views.pick!
        if (views.game && views.game.classList.contains("is-on") && cids.length > 0 && selected.size === 0) {
          cids.forEach((cid) => selected.add(Number(cid)));
          renderMineCards();
        }
      }
    });
    if (views.pick && views.pick.classList.contains("is-on")) {
      paintPicks();
      renderCartelaPreview();
      updatePickInfo();
    }
  } else if (sState.status === "ended") {
    takenByOthers.clear();
    if (views.pick && views.pick.classList.contains("is-on")) {
      paintPicks();
      renderCartelaPreview();
      updatePickInfo();
    }
  }

  updatePickLiveTracker(sState);

  // 2. Status is COUNTDOWN
  if (sState.status === "countdown") {
    // If client is still on the previous game screen and countdown started for new round, return to pick:
    if (views.game && views.game.classList.contains("is-on") && !claimed && !winnerTimer) {
      returnToCardSelection();
    }

    const serverRem = (sState.countdown_remaining != null && sState.countdown_remaining >= 0)
      ? Number(sState.countdown_remaining)
      : (sState.countdown_ends_at > 0 ? Math.max(0, Math.ceil((sState.countdown_ends_at * 1000 - Date.now()) / 1000)) : 30);
    const targetEndsAt = Date.now() + serverRem * 1000;

    // Resync local countdown timer if not running or if drifted by > 1s
    if (!pickTimer || Math.abs((pickLeft ?? serverRem) - serverRem) > 1) {
      startPickCountdown(targetEndsAt, `countdown:${sState.round_id || ""}:server`);
    }
    pickLeft = serverRem;
    pickEndsAt = targetEndsAt;
    updatePickCountdownDisplay();
    updatePickInfo();
    renderPickRoomSummary();

    if (serverRem <= 0 && !playing) {
      if (selected.size > 0) {
        entryCharged = true;
        beginLiveGame(false);
      } else if (activeRoomId) {
        beginLiveGame(true); // Spectator mode: enter to watch live!
      }
    }
  }

  // 3. Status is LIVE or ENDED
  let hadNewCalls = false;
  if (sState.status === "live") {
    if (selected.size === 0 && Array.isArray(sState.players)) {
      const myPlayer = sState.players.find((p) => myId && String(p.user_id) === String(myId));
      if (myPlayer && Array.isArray(myPlayer.card_ids) && myPlayer.card_ids.length > 0) {
        myPlayer.card_ids.forEach((cid) => selected.add(Number(cid)));
      }
    }
    const isSpectator = selected.size === 0;

    // Begin live game (either as player or as spectator)
    if (!playing && !claimed) {
      if (!isSpectator) {
        entryCharged = true;
        beginLiveGame(false);
      } else if (activeRoomId) {
        beginLiveGame(true); // Spectator mode!
      }
    }

    updateGameSummary();

    if (Array.isArray(sState.round_winners)) {
      const rId = String(sState.round_id || "");
      if (lastKnownRoundWinnerRoundId !== rId) {
        lastKnownRoundWinnerRoundId = rId;
        lastKnownRoundWinnerCount = 0;
      }
      if (sState.round_winners.length > lastKnownRoundWinnerCount) {
        const newest = sState.round_winners[sState.round_winners.length - 1];
        const tMax = Number(sState.target_winners || 4);
        if (newest && views.game && views.game.classList.contains("is-on")) {
          toast(`🏆 ${newest.name} ቢንጎ አለ! (${sState.round_winners.length}/${tMax})`, "win");
        }
        lastKnownRoundWinnerCount = sState.round_winners.length;
      }
    }

    if (playing && views.game && views.game.classList.contains("is-on") && Array.isArray(sState.calls)) {
      const newCalls = sState.calls.filter((n) => !called.includes(n));
      if (newCalls.length === 1) {
        hadNewCalls = true;
        handleSingleCall(newCalls[0]);
      } else if (newCalls.length > 1) {
        hadNewCalls = true;
        // Mark all caught-up previous calls silently on cards and board
        for (const n of newCalls.slice(0, -1)) {
          if (!called.includes(n)) {
            called.push(n);
            if (autoMarkingEnabled) manualMarked.add(n);
          }
        }
        // Voice only the latest call
        handleSingleCall(newCalls[newCalls.length - 1]);
      }
      paintBoard();
    }
  } else if (sState.status === "ended") {
    // If round ended and there are calls that arrived with the final state:
    if (views.game && views.game.classList.contains("is-on") && Array.isArray(sState.calls)) {
      const newCalls = sState.calls.filter((n) => !called.includes(n));
      if (newCalls.length > 0) {
        hadNewCalls = true;
        for (const n of newCalls.slice(0, -1)) {
          if (!called.includes(n)) {
            called.push(n);
            if (autoMarkingEnabled) manualMarked.add(n);
          }
        }
        const lastBall = newCalls[newCalls.length - 1];
        if (!called.includes(lastBall)) {
          handleSingleCall(lastBall);
        }
      }
      paintBoard();
    }
  }

  // 4. Status is OPEN
  if (sState.status === "open") {
    if (playing && views.game && views.game.classList.contains("is-on") && !winnerTimer) {
      returnToCardSelection();
    } else if (!playing && views.pick && views.pick.classList.contains("is-on")) {
      pickLeft = null;
      pickEndsAt = 0;
      updatePickCountdownDisplay();
      renderPickRoomSummary();
    }
  }

  // 5. Server reports round result (Winner announced!)
  if (sState.last_result) {
    const res = sState.last_result;
    const resultKey = String(
      res.result_id || `${sState.room_id || activeRoomId || "R"}_R${res.round_id || ""}_${res.ended_at || ""}`
    );
    const ageSeconds = res.ended_at ? Math.max(0, Date.now() / 1000 - res.ended_at) : 0;

    // Show ONLY ONCE per round across all devices, and only while fresh (< 14s)
    if (ageSeconds < 14 && !displayedResultIds.has(resultKey)) {
      displayedResultIds.add(resultKey);
      claimed = true;
      playing = false;
      clearInterval(callTimer);
      callTimer = null;

      // Ensure winning ball is processed, displayed, and voiced first!
      if (res.winning_call && !called.includes(res.winning_call)) {
        called.push(res.winning_call);
        if (autoMarkingEnabled) manualMarked.add(res.winning_call);
        handleSingleCall(res.winning_call);
      }

      // Delay winner overlay by 2.8s so the winning ball voice & animation finish clearly!
      const delayMs = 2800;
      if (!winnerTimer && views.game && views.game.classList.contains("is-on")) {
        if (winnerPendingTimeout) clearTimeout(winnerPendingTimeout);
        winnerPendingTimeout = setTimeout(() => {
          winnerPendingTimeout = null;
          if (!winnerTimer) {
            const winnerIdList = Array.isArray(res.winner_ids)
              ? res.winner_ids.map(String)
              : (res.winner_id ? String(res.winner_id).split(",").map((s) => s.trim()) : []);
            const isMe = myId && winnerIdList.includes(String(myId));

            let myPrize = res.prize;
            if (Array.isArray(res.winners)) {
              const myW = res.winners.find((w) => String(w.user_id) === String(myId));
              if (myW) myPrize = myW.prize;
            } else if (winnerIdList.length > 1 && res.prize) {
              myPrize = Math.floor(res.prize / winnerIdList.length);
            }

            const winPattern = res.pattern || (res.card_id ? (ensureCard(Array.isArray(res.card_id) ? res.card_id[0] : res.card_id) ? bestWinKind(ensureCard(Array.isArray(res.card_id) ? res.card_id[0] : res.card_id), new Set(called)) : "2 መስመር") : "2 መስመር");
            const displayCardId = res.card_id || (isMe ? selected.values().next().value : null);

            if (isMe) {
              roundOutcome = "win";
              roundWinnerName = res.winner_name || PLAYER_NAME;
              showRoundResult("win", roundWinnerName, winPattern, displayCardId);
              showWinnerOverlay("win", roundWinnerName, myPrize, displayCardId, winPattern, res.winning_call);
              const toastMsg = winnerIdList.length > 1
                ? `ተከፋፍለው አሸነፉ! +${fmt(myPrize)} ETB`
                : `YOU WON! +${fmt(myPrize)} ETB`;
              toast(toastMsg, "win");
            } else {
              roundOutcome = "lose";
              roundWinnerName = res.winner_name || "Opponent";
              showRoundResult("lose", roundWinnerName, winPattern, displayCardId);
              markLoserCards();
              showWinnerOverlay("lose", roundWinnerName, res.prize != null ? res.prize : stake, displayCardId, winPattern, res.winning_call);
              toast((roundWinnerName).toUpperCase() + " WON!", "lose");
            }
          }
          syncProfileWithServer();
        }, delayMs);
      }
    }
  }
}

function loadNum(key, fallback, minimum = 1) {
  const n = Number(localStorage.getItem(key));
  return Number.isFinite(n) && n >= minimum ? n : fallback;
}

function getStartingBonusSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_SETTINGS_KEY) || "null") || {};
    const amount = Number(saved.startingBonus);
    return {
      enabled: saved.startingBonusEnabled === true,
      amount: saved.startingBonusEnabled === true && Number.isFinite(amount) ? Math.max(0, amount) : 0,
    };
  } catch (error) {
    return { enabled: false, amount: 0 };
  }
}

function loadInitialBalance() {
  if (typeof window.HabeshaWallet !== "undefined") {
    return window.HabeshaWallet.get();
  }
  const stored = Number(localStorage.getItem(BALANCE_KEY));
  return Number.isFinite(stored) && stored >= 0 ? stored : START_BALANCE;
}

function getPickCountdownSeconds() {
  return 60;
}

function normalizeWinningPattern(value) {
  return "2";
}

function getWinningPattern() {
  return "2";
}

function formatCountdown(seconds) {
  const safeSeconds = Math.max(0, Math.ceil(Number(seconds) || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function loadRoomLifecycle() {
  try {
    const saved = JSON.parse(localStorage.getItem(ROOM_LIFECYCLE_KEY) || "null");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch (error) {
    return {};
  }
}

function saveRoomLifecycle() {
  try {
    localStorage.setItem(ROOM_LIFECYCLE_KEY, JSON.stringify(roomLifecycle));
  } catch (error) {
    // The room indicator can continue to run for this page if storage is unavailable.
  }
}

function loadLastWinningCards() {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_WINNING_CARDS_KEY) || "null");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch (error) {
    return {};
  }
}

function saveLastWinningCards() {
  try {
    localStorage.setItem(LAST_WINNING_CARDS_KEY, JSON.stringify(lastWinningCards));
  } catch (error) {
    // Recent winner history is supplemental and can continue in memory if storage is unavailable.
  }
}

function getLastWinningCards(stakeValue) {
  const saved = lastWinningCards[String(stakeValue)];
  return Array.isArray(saved) && saved.length ? saved : DEFAULT_LAST_WINNING_CARDS;
}

function rememberWinningCard(stakeValue, cardId, name, prize) {
  const history = getLastWinningCards(stakeValue).filter((item) => Number(item.cardId) !== Number(cardId));
  lastWinningCards[String(stakeValue)] = [
    { cardId: Number(cardId), name: String(name), stake: Number(stakeValue), prize: Number(prize) },
    ...history,
  ].slice(0, 4);
  saveLastWinningCards();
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

function registerRealPlayerInRoom(roomId) {
  // Compatibility hook only. Membership is persisted by /api/join-room.
}

function unregisterRealPlayerFromRoom(roomId) {
  // Compatibility hook only. /api/leave-room owns membership and refunds.
}

function sanitizeRoomCatalog(rooms) {
  if (!Array.isArray(rooms)) return ROOMS;
  // Local storage may contain room labels only. Server snapshots override all
  // player counts, status, round, countdown, and prize calculations.
  return rooms.map((room) => ({
    ...room,
    id: String(room.id),
    players: 0,
    prizePool: 0,
  }));
}

function loadAdminRooms() {
  try {
    const savedCatalog = JSON.parse(localStorage.getItem(ROOM_CATALOG_KEY) || "null");
    if (Array.isArray(savedCatalog)) {
      const sanitized = sanitizeRoomCatalog(savedCatalog);
      try { localStorage.setItem(ROOM_CATALOG_KEY, JSON.stringify(sanitized)); } catch (e) {}
      return sanitized;
    }

    const savedState = JSON.parse(localStorage.getItem(ADMIN_STATE_KEY) || "null");
    const legacyRooms = savedState && Array.isArray(savedState.rooms) ? savedState.rooms : null;
    if (legacyRooms) {
      const sanitized = sanitizeRoomCatalog(legacyRooms);
      try { localStorage.setItem(ROOM_CATALOG_KEY, JSON.stringify(sanitized)); } catch (e) {}
      return sanitized;
    }
  } catch (error) {
    // Fall back to built-in lobby rooms when storage is unavailable.
  }
  return ROOMS;
}

function savePlayerRoomPlayers(roomId, players) {
  // Player counts are strictly tied to real participants
}

function getLobbyRooms() {
  return ROOMS.map((room) => {
    const id = String(room.id);
    const server = serverRoomStates[id];
    return {
      ...room,
      id,
      stake: Math.max(1, Math.round(Number(room.stake) || parseInt(id) || 0)),
      players: server ? Math.max(0, Number(server.player_count) || 0) : 0,
      status: server?.status || "open",
      roundId: server?.round_id ?? 0,
    };
  }).filter((room) => room.stake > 0);
}

function getLobbyRoom(roomId) {
  const rId = String(roomId);
  return getLobbyRooms().find((room) => String(room.id) === rId) ||
         ROOMS.find((room) => String(room.id) === rId) || null;
}

function roomSourceStatus(room) {
  const server = serverRoomStates[String(room.id)];
  if (server?.status === "countdown" || server?.status === "live" || server?.status === "open") {
    return server.status;
  }
  if (!server) return "open";
  const adminRooms = loadAdminRooms();
  const adminRoom = adminRooms?.find((item) => String(item.id) === String(room.id));
  if (adminRoom) {
    if (adminRoom.enabled === false) return "paused";
    if (adminRoom.status === "paused") return "paused";
    if (adminRoom.players > 0 && adminRoom.status === "live") return "live";
  }
  return "waiting";
}

function roomRoundKey(room) {
  return `${roomSourceStatus(room)}:${String(room.roundId || "")}:${String(room.lifecycleVersion || 0)}`;
}

function roomLifecycleKey(roundKey, cycle) {
  return `${roundKey}:${cycle}`;
}

function createRoomOpen(room, now = Date.now(), previousLifecycle = null) {
  // Legacy display fallback only. Production room lifecycle comes from the API.
  const roundId = String(room?.roundId || "0");
  const roundKey = room ? roomRoundKey(room) : "waiting:0:0";
  const cycle = Number(previousLifecycle?.cycle || 0) + 1;
  const lifecycle = {
    sourceStatus: "waiting",
    roundId,
    roundKey,
    lifecycleKey: roomLifecycleKey(roundKey, cycle),
    phase: "open",
    botPlayers: 0,
    cycle,
  };
  roomLifecycle[String(room?.id || activeRoomId || "1")] = lifecycle;
  saveRoomLifecycle();
  return lifecycle;
}

function startRoomCountdown(room, now = Date.now(), seconds = null) {
  // Deprecated compatibility hook. Only the server can start a countdown.
  const roomKey = String(room?.id || activeRoomId || "1");
  const server = serverRoomStates[roomKey];
  return server?.status === "countdown" ? roomDisplayState(room) : null;
}

function roomDisplayState(room, now = Date.now()) {
  const roomKey = String(room.id);
  const server = serverRoomStates[roomKey];
  if (server?.status === "open") {
    return {
      type: "open",
      label: "Open",
      ariaLabel: "Open for players",
      roundKey: `open:${server.round_id || 0}:server`,
    };
  }
  if (server?.status === "countdown") {
    const startsAt = Number(server.countdown_ends_at || 0) * 1000;
    const safeLeft = Math.max(0, Math.ceil((startsAt - now) / 1000));
    return {
      type: "countdown",
      label: formatCountdown(safeLeft),
      ariaLabel: `Starts in ${formatCountdown(safeLeft)}`,
      startsAt,
      roundKey: `countdown:${server.round_id}:server`,
    };
  }
  if (server?.status === "live") {
    const hasActivePlayers = Number(server.player_count || 0) > 0 || Number(server.total_cards || 0) > 0;
    if (!hasActivePlayers) {
      return {
        type: "open",
        label: "Open",
        ariaLabel: "Open for players",
        roundKey: `open:${server.round_id || 0}:server`,
      };
    }
    return {
      type: "live",
      label: "In Play",
      ariaLabel: "Active game in progress",
      roundKey: `live:${server.round_id}:server`,
    };
  }

  const sourceStatus = roomSourceStatus(room);
  const roundId = String(room.roundId || server?.round_id || "");
  const roundKey = roomRoundKey(room);
  let lifecycle = roomLifecycle[roomKey];

  if (sourceStatus === "paused") {
    return { type: "paused", label: "Paused", ariaLabel: "Game paused", roundKey: lifecycle?.lifecycleKey || "paused" };
  }

  if (sourceStatus === "live") {
    return { type: "live", label: "In Play", ariaLabel: "Active game in progress", roundKey: lifecycle?.lifecycleKey || "live" };
  }

  // If no lifecycle yet, initialize as "open"
  if (!lifecycle || lifecycle.roundKey !== roundKey) {
    lifecycle = createRoomOpen(room, now, lifecycle);
  }

  // 1. Live phase: game currently playing
  if (lifecycle.phase === "live") {
    if (now >= Number(lifecycle.endsAt || 0)) {
      // Game ended, return room to open for the next round
      lifecycle = createRoomOpen(room, now, lifecycle);
    } else {
      return { type: "live", label: "In Play", ariaLabel: "Active game in progress", roundKey: lifecycle.lifecycleKey };
    }
  }

  // 2. Countdown phase: >= 2 players picked, counting down to start
  if (lifecycle.phase === "countdown") {
    const safeLeft = Math.ceil((Number(lifecycle.startsAt) - now) / 1000);
    if (safeLeft > 0) {
      return {
        type: "countdown",
        label: formatCountdown(safeLeft),
        ariaLabel: `Starts in ${formatCountdown(safeLeft)}`,
        startsAt: lifecycle.startsAt,
        roundKey: lifecycle.lifecycleKey,
      };
    } else {
      // Countdown ended: transition into live game
      lifecycle = {
        sourceStatus: "waiting",
        roundId,
        roundKey,
        lifecycleKey: lifecycle.lifecycleKey,
        phase: "live",
        startedAt: now,
        endsAt: now + ROOM_GAME_MS,
        botPlayers: lifecycle.botPlayers || 2,
        cycle: Number(lifecycle.cycle || 1),
      };
      roomLifecycle[roomKey] = lifecycle;
      saveRoomLifecycle();
      return { type: "live", label: "In Play", ariaLabel: "Active game in progress", roundKey: lifecycle.lifecycleKey };
    }
  }

  // 3. Open phase: waiting for players to pick cards
  return {
    type: "open",
    label: "Open",
    ariaLabel: "Open for players",
    roundKey: lifecycle.lifecycleKey,
  };
}

function scheduleRoomCountdown(roomId, now = Date.now()) {
  // Deprecated compatibility hook. Countdown scheduling belongs to the server.
  return null;
}

function saveBalance() {
  if (typeof window.HabeshaWallet !== "undefined") {
    window.HabeshaWallet.set(balance);
  }
  localStorage.setItem(BALANCE_KEY, String(balance));
}

function fmtBal(n) {
  return Math.floor(n).toLocaleString("en-US").replace(/,/g, " ");
}

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function fmt(n) {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function letterFor(n) {
  for (let i = 0; i < COL_RANGES.length; i++) {
    if (n >= COL_RANGES[i][0] && n <= COL_RANGES[i][1]) return LETTERS[i];
  }
  return "";
}

function checkAdminAccess() {
  const adminBtn = $("admin-link") || document.querySelector(".lb-admin-link");
  if (!adminBtn) return;

  const ADMIN_USERNAMES = ["samtesfa19", "su121316", "megabingo1bot", "megabingo", "megabingooo", "africabingooo", "waliyabingooo", "waliyabingo", "waliyabingo1_bot", "biregugsa", "ber63781"];
  const ADMIN_UIDS = ["6220264098", "5663531258"];

  let isAdmin = false;

  // 1. Check URL parameters (?role=admin or ?admin=1 or ?u=5663531258)
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const roleParam = (searchParams.get("role") || hashParams.get("role") || "").toLowerCase();
    const adminParam = searchParams.get("admin") || hashParams.get("admin");
    const uParam = searchParams.get("u") || searchParams.get("uid") || hashParams.get("u");

    if (roleParam === "admin" || adminParam === "1" || ADMIN_UIDS.includes(uParam)) {
      isAdmin = true;
      try { sessionStorage.setItem("lb_is_admin", "1"); } catch (e) {}
    }
  } catch (e) {}

  // 2. Check Telegram WebApp user identity
  try {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      tg.ready?.();
      tg.expand?.();
      const user = tg.initDataUnsafe?.user;
      if (user) {
        const uid = String(user.id || "");
        const uname = String(user.username || "").toLowerCase();
        if (ADMIN_UIDS.includes(uid) || ADMIN_USERNAMES.includes(uname)) {
          isAdmin = true;
          try { sessionStorage.setItem("lb_is_admin", "1"); } catch (e) {}
        }
      }
    }
  } catch (e) {}

  // 3. Check against window.LUCKY_BINGO_ADMIN from players-data.js
  if (!isAdmin && window.LUCKY_BINGO_ADMIN) {
    try {
      const cfgUname = String(window.LUCKY_BINGO_ADMIN.username || "").replace(/^@/, "").toLowerCase();
      const currentTgUname = String(window.Telegram?.WebApp?.initDataUnsafe?.user?.username || "").toLowerCase();
      if (cfgUname && currentTgUname && (currentTgUname === cfgUname || ADMIN_USERNAMES.includes(currentTgUname))) {
        isAdmin = true;
        try { sessionStorage.setItem("lb_is_admin", "1"); } catch (e) {}
      }
    } catch (e) {}
  }

  // 4. Check sessionStorage cache
  if (!isAdmin) {
    try {
      if (sessionStorage.getItem("lb_is_admin") === "1") {
        const currentUid = String(window.Telegram?.WebApp?.initDataUnsafe?.user?.id || "");
        const currentUname = String(window.Telegram?.WebApp?.initDataUnsafe?.user?.username || "").toLowerCase();
        if (currentUid && !ADMIN_UIDS.includes(currentUid) && !ADMIN_USERNAMES.includes(currentUname)) {
          sessionStorage.removeItem("lb_is_admin");
          isAdmin = false;
        } else {
          isAdmin = true;
        }
      }
    } catch (e) {}
  }

  if (adminBtn) {
    adminBtn.hidden = true;
    adminBtn.style.display = "none";
    adminBtn.remove();
  }
}

// --- Landing Page 5x5 Bingo Demo Pattern Animation ---
const DEMO_PATTERNS = [
  {
    name: "ዲያጎናል ቢንጎ",
    desc: "በመጨረሻ ዲያጎናል ሲሆን ይጠናቀቃል::",
    called: [0, 6, 12, 18, 24, 2, 8, 14, 21],
    lines: [{ x1: 10, y1: 10, x2: 90, y2: 90 }]
  },
  {
    name: "አግድም ቢንጎ",
    desc: "በአግድም መስመር 5 ቁጥሮች ሲሞሉ ያሸንፋል::",
    called: [10, 11, 12, 13, 14, 1, 7, 18, 23],
    lines: [{ x1: 8, y1: 50, x2: 92, y2: 50 }]
  },
  {
    name: "ቁልቁል ቢንጎ",
    desc: "በቁልቁል መስመር 5 ቁጥሮች ሲሞሉ ያሸንፋል::",
    called: [2, 7, 12, 17, 22, 6, 10, 14, 20],
    lines: [{ x1: 50, y1: 8, x2: 50, y2: 92 }]
  },
  {
    name: "ቀኝ ዲያጎናል",
    desc: "በቀኝ ዲያጎናል 5 ቁጥሮች ሲሞሉ ያሸንፋል::",
    called: [4, 8, 12, 16, 20, 0, 7, 13, 22],
    lines: [{ x1: 90, y1: 10, x2: 10, y2: 90 }]
  },
  {
    name: "መስቀለኛ (X) ቢንጎ",
    desc: "በሁለቱ ዲያጎናሎች መስቀል (X) ሲዘጋ ያሸንፋል::",
    called: [0, 6, 12, 18, 24, 4, 8, 16, 20, 2, 22],
    lines: [
      { x1: 10, y1: 10, x2: 90, y2: 90 },
      { x1: 90, y1: 10, x2: 10, y2: 90 }
    ]
  },
  {
    name: "4 ማዕዘን ቢንጎ",
    desc: "በአራቱ ማዕዘን ቁጥሮች ሲሞሉ ያሸንፋል::",
    called: [0, 4, 12, 20, 24, 7, 11, 17],
    lines: [
      { x1: 10, y1: 10, x2: 90, y2: 10 },
      { x1: 90, y1: 10, x2: 90, y2: 90 },
      { x1: 90, y1: 90, x2: 10, y2: 90 },
      { x1: 10, y1: 90, x2: 10, y2: 10 }
    ]
  },
  {
    name: "ሁለት መስመር ቢንጎ",
    desc: "በሁለት አግድም እና ቁልቁል መስመሮች ሲዘጋ ያሸንፋል::",
    called: [10, 11, 12, 13, 14, 2, 7, 17, 22, 0, 24],
    lines: [
      { x1: 8, y1: 50, x2: 92, y2: 50 },
      { x1: 50, y1: 8, x2: 50, y2: 92 }
    ]
  }
];

let demoAnimationTimer = null;
let demoPatternIndex = 0;

function applyDemoPattern(idx) {
  const p = DEMO_PATTERNS[idx % DEMO_PATTERNS.length];
  if (!p) return;
  demoPatternIndex = idx % DEMO_PATTERNS.length;

  const descEl = $("demo-pattern-desc");
  if (descEl) descEl.textContent = p.desc;

  const btnEl = $("demo-diagonal-btn");
  if (btnEl) {
    btnEl.textContent = p.name;
    btnEl.classList.remove("is-animating");
    void btnEl.offsetWidth;
    btnEl.classList.add("is-animating");
  }

  const calledSet = new Set(p.called);
  const cells = document.querySelectorAll("#demo-grid .lb-demo-cell");
  cells.forEach(cell => {
    const rawVal = cell.getAttribute("data-cell");
    if (rawVal === null) return;
    const cellIdx = parseInt(rawVal, 10);
    if (cellIdx === 12) {
      cell.classList.add("is-free");
      cell.classList.remove("is-called");
    } else if (calledSet.has(cellIdx)) {
      cell.classList.add("is-called");
    } else {
      cell.classList.remove("is-called");
    }
  });

  const svgEl = $("demo-win-lines-svg");
  if (svgEl) {
    const linesHtml = p.lines.map(line =>
      `<line x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}" class="lb-red-win-line" />`
    ).join("");
    svgEl.innerHTML = linesHtml;
  }
}

function startDemoCardAnimation() {
  stopDemoCardAnimation();
  applyDemoPattern(demoPatternIndex);
  demoAnimationTimer = setInterval(() => {
    const landingEl = views.landing || $("view-landing");
    if (document.body.classList.contains("is-landing-active") || (landingEl && landingEl.classList.contains("is-on"))) {
      demoPatternIndex = (demoPatternIndex + 1) % DEMO_PATTERNS.length;
      applyDemoPattern(demoPatternIndex);
    }
  }, 2800);
}

function stopDemoCardAnimation() {
  if (demoAnimationTimer) {
    clearInterval(demoAnimationTimer);
    demoAnimationTimer = null;
  }
}

function nextDemoPattern() {
  demoPatternIndex = (demoPatternIndex + 1) % DEMO_PATTERNS.length;
  applyDemoPattern(demoPatternIndex);
}

function showView(name) {
  if (name === "landing") {
    name = "lobby";
  }

  Object.entries(views).forEach(([key, el]) => {
    if (el) {
      const isTarget = key === name;
      el.classList.toggle("is-on", isTarget);
      el.style.setProperty("display", isTarget ? "flex" : "none", "important");
    }
  });
  document.body.classList.toggle("is-landing-active", name === "landing");
  document.body.classList.toggle("is-selection-active", name === "pick");
  document.body.classList.toggle("is-game-active", name === "game");
  document.body.classList.toggle("is-lobby-active", name === "lobby");

  const globalHeader = $("global-header");
  if (globalHeader) {
    globalHeader.style.display = (name === "game" || name === "lobby") ? "none" : "";
  }
  if (name === "landing") {
    startDemoCardAnimation();
  } else {
    stopDemoCardAnimation();
  }
  if (name === "lobby") {
    setMobileNavState("game");
    checkAdminAccess();
    startRoomUpdates();
    startRoomStatusUpdates();
    renderRooms();
    updateBalancePillDisplay();
  } else {
    stopRoomUpdates();
    stopRoomStatusUpdates();
  }
  if (name === "game") {
    updateGameUserInfo();
    renderBalance();
    buildBoard();
    paintBoard();
    renderMineCards();
    updateGameSummary();
    updateAutoToggleUI();
    updateVoiceToggleUI();
  }
}

function mobileNavLabel(tab) {
  return ({
    game: "Game",
    history: "History",
    profile: "Profile",
    wallet: "Wallet",
    deposit: "Deposit",
    settings: "Settings",
  })[tab] || "Player";
}

let historyFilter = "all";

function recordPlayerTransaction(data) {
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_STATE_KEY) || "{}");
    const transactions = Array.isArray(saved.transactions) ? saved.transactions : [];
    const mUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser) ? LuckyBingoAPI.getMobileUser() : null;
    const tgUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getTelegramUser) ? LuckyBingoAPI.getTelegramUser() : null;
    const user = mUser || tgUser;
    const txn = {
      id: makeTransactionId(),
      playerId: PLAYER_ID,
      player: PLAYER_NAME,
      phone: user ? (user.phone || user.username || "") : "",
      user_id: user ? (user.id || "") : "",
      type: data.type || "stake",
      method: data.method || "Game Stake",
      amount: Number(data.amount) || 0,
      requested: data.requested || "Just now",
      status: data.status || "completed",
      details: data.details || "",
    };
    saved.transactions = [txn, ...transactions].slice(0, 100);
    localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(saved));
    return txn;
  } catch (error) {
    return null;
  }
}

function getStoredTransactions() {
  const mUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser) ? LuckyBingoAPI.getMobileUser() : null;
  const tgUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getTelegramUser) ? LuckyBingoAPI.getTelegramUser() : null;
  const user = mUser || tgUser;
  if (!user) return [];

  const userPhone = String(user.phone || user.username || "");
  const userId = String(user.id || "");

  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_STATE_KEY) || "{}");
    const transactions = Array.isArray(saved.transactions) ? saved.transactions : [];
    return transactions.filter((t) =>
      (userPhone && t.phone && t.phone === userPhone) ||
      (userId && t.user_id && String(t.user_id) === userId) ||
      (userId && t.playerId && String(t.playerId).includes(userId.slice(-5)))
    );
  } catch (error) {
    return [];
  }
}

function renderMobilePanelContent(tab) {
  const content = $("mobile-panel-content");
  if (!content) return;

  if (tab === "history") {
    const all = getStoredTransactions();
    const filtered = all.filter((item) => {
      if (historyFilter === "deposit") return item.type === "deposit" || item.type === "bonus";
      if (historyFilter === "withdraw") return item.type === "withdraw";
      if (historyFilter === "game") return item.type === "stake" || item.type === "win";
      return true;
    });

    const totalIn = all
      .filter((item) => (item.type === "deposit" || item.type === "bonus" || item.type === "win") && item.status !== "rejected")
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const totalOut = all
      .filter((item) => (item.type === "withdraw" || item.type === "stake") && item.status !== "rejected")
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    content.innerHTML = `
      <div class="lb-history-summary">
        <div class="lb-history-summary-card">
          <span>Balance</span>
          <strong class="is-positive">${Number(balance).toFixed(2)} ETB</strong>
        </div>
        <div class="lb-history-summary-card">
          <span>Total In</span>
          <strong class="is-positive">+${fmt(totalIn)} ETB</strong>
        </div>
        <div class="lb-history-summary-card">
          <span>Total Out</span>
          <strong>-${fmt(totalOut)} ETB</strong>
        </div>
      </div>

      <div class="lb-history-filters" role="tablist" aria-label="Transaction filters">
        <button type="button" class="lb-history-filter-btn ${historyFilter === "all" ? "is-active" : ""}" data-history-filter="all">All</button>
        <button type="button" class="lb-history-filter-btn ${historyFilter === "deposit" ? "is-active" : ""}" data-history-filter="deposit">Deposits</button>
        <button type="button" class="lb-history-filter-btn ${historyFilter === "withdraw" ? "is-active" : ""}" data-history-filter="withdraw">Withdrawals</button>
        <button type="button" class="lb-history-filter-btn ${historyFilter === "game" ? "is-active" : ""}" data-history-filter="game">Games</button>
      </div>

      ${filtered.length ? `
        <div class="lb-mobile-history-list">
          ${filtered.map((item) => {
            const isPos = item.type === "deposit" || item.type === "bonus" || item.type === "win";
            const iconChar = item.type === "deposit" ? "↓" : item.type === "withdraw" ? "↑" : item.type === "win" ? "★" : item.type === "bonus" ? "🎁" : "▦";
            const iconClass = `is-${item.type || "stake"}`;
            const title = item.method || (item.type === "withdraw" ? "Withdrawal" : item.type === "deposit" ? "Deposit" : item.type === "win" ? "Bingo Win" : "Game Stake");
            const sub = item.details || item.reference || (item.phone ? `To: ${item.phone}` : "");
            const dateStr = item.requested || "recently";
            const statusClass = `is-${(item.status || "completed").toLowerCase()}`;

            return `
              <article class="lb-mobile-history-item">
                <span class="lb-mobile-history-icon ${iconClass}">${iconChar}</span>
                <div class="lb-mobile-history-details">
                  <strong>${escapeHTML(title)}</strong>
                  <small>${escapeHTML(dateStr)}${sub ? ` · ${escapeHTML(sub)}` : ""}</small>
                </div>
                <div class="lb-mobile-history-right">
                  <b class="${isPos ? "is-positive" : "is-negative"}">${isPos ? "+" : "-"}${fmt(Number(item.amount) || 0)} ETB</b>
                  <span class="lb-mobile-history-status ${statusClass}">${escapeHTML(item.status || "completed")}</span>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      ` : `
        <div class="lb-mobile-empty-state">
          <span class="lb-mobile-empty-icon">◷</span>
          <strong>No transactions found</strong>
          <p>No transactions match the selected filter.</p>
        </div>
      `}
    `;

    content.querySelectorAll("[data-history-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        historyFilter = btn.dataset.historyFilter;
        renderMobilePanelContent("history");
      });
    });
    return;
  }

  if (tab === "profile") {
    const user = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser)
      ? LuckyBingoAPI.getMobileUser()
      : ((typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getTelegramUser) ? LuckyBingoAPI.getTelegramUser() : null);

    const displayName = user?.first_name || user?.name || user?.username || "Mega Player";
    const phoneDisplay = user?.phone || user?.username || PLAYER_ID;

    content.innerHTML = `
      <div class="lb-mobile-profile-card">
        <div class="lb-mobile-avatar">👤</div>
        <div>
          <strong>${escapeHTML(displayName)}</strong>
          <span>${escapeHTML(phoneDisplay)}</span>
        </div>
      </div>
      <div class="lb-mobile-info-list">
        <div><span>Available Balance</span><b class="is-positive">${Number(balance).toFixed(2)} ETB</b></div>
        <div><span>Current Stake</span><b>${stake} ETB</b></div>
        <div><span>Cards per round</span><b>Up to ${MAX_PICK} cards</b></div>
        <div><span>App Version</span><b>v2.0 (Standalone Mobile)</b></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;">
        <button type="button" class="lb-mobile-action-button" id="profile-deposit-btn">Deposit Funds</button>
        <button type="button" class="lb-mobile-action-button" style="background:#2a2638;color:#ddd;" id="profile-withdraw-btn">Withdraw</button>
      </div>
      <div style="margin-top:12px;display:flex;flex-direction:column;gap:8px;">
        <button type="button" class="lb-mobile-action-button" style="background:#0284c7;color:#fff;" id="profile-install-btn">📲 Install Mobile App</button>
        <button type="button" class="lb-mobile-action-button" style="background:#2e1065;color:#fff;" id="profile-refresh-btn">🔄 መለያ አድስ / Refresh Profile</button>
      </div>
    `;
    $("profile-deposit-btn")?.addEventListener("click", () => {
      closeMobilePanel();
      openWallet("deposit");
    });
    $("profile-withdraw-btn")?.addEventListener("click", () => {
      closeMobilePanel();
      openWallet("withdraw");
    });
    $("profile-install-btn")?.addEventListener("click", () => {
      handleInstallClick();
    });
    $("profile-refresh-btn")?.addEventListener("click", async () => {
      closeMobilePanel();
      await syncProfileWithServer();
      toast("መለያ ታድሷል (Profile refreshed)", "win");
    });
    return;
  }

  if (tab === "wallet" || tab === "deposit") {
    content.innerHTML = `
      <div class="lb-mobile-action-card">
        <div>
          <strong style="font-size:16px;">Mega Bingo Wallet</strong>
          <p>Top up your balance instantly using mobile money (Telebirr, CBE Birr, M-Pesa).</p>
        </div>
        <div class="lb-mobile-info-list" style="margin:0;">
          <div><span>Current Balance</span><b class="is-positive">${Number(balance).toFixed(2)} ETB</b></div>
          <div><span>Minimum Deposit</span><b>50 ETB</b></div>
        </div>
        <button type="button" class="lb-mobile-action-button" id="mobile-open-wallet">Proceed to Deposit</button>
      </div>
    `;
    $("mobile-open-wallet")?.addEventListener("click", () => {
      closeMobilePanel();
      openWallet("deposit");
    });
    return;
  }

  if (tab === "settings") {
    content.innerHTML = `
      <div class="lb-mobile-info-list">
        <div>
          <span>Auto-mark cards</span>
          <label class="lb-mobile-switch">
            <input type="checkbox" ${autoMarkingEnabled ? "checked" : ""} id="mobile-auto-mark" />
            <i></i>
          </label>
        </div>
        <div>
          <span>Sound effects</span>
          <label class="lb-mobile-switch">
            <input type="checkbox" ${soundEffectsEnabled ? "checked" : ""} id="mobile-sound-toggle" />
            <i></i>
          </label>
        </div>
        <div>
          <span>Caller Voice / የደዋይ ድምፅ</span>
          <select class="lb-voice-select" id="mobile-voice-select">
            <option value="amharic" ${selectedVoice === "amharic" ? "selected" : ""}>አማርኛ (Amharic)</option>
            <option value="oromgna" ${selectedVoice === "oromgna" ? "selected" : ""}>Afaan Oromoo</option>
            <option value="tigregna" ${selectedVoice === "tigregna" ? "selected" : ""}>ትግርኛ (Tigrinya)</option>
          </select>
        </div>
        <div>
          <span>Theme</span>
          <b>Midnight Black</b>
        </div>
        <div>
          <span>Language</span>
          <b>English / አማርኛ</b>
        </div>
      </div>
    `;
    $("mobile-auto-mark")?.addEventListener("change", (event) => setAutoMarking(event.currentTarget.checked, true));
    $("mobile-sound-toggle")?.addEventListener("change", (event) => {
      soundEffectsEnabled = event.currentTarget.checked;
      localStorage.setItem("lucky-bingo-sound-enabled", soundEffectsEnabled ? "1" : "0");
    });
    $("mobile-voice-select")?.addEventListener("change", (event) => setVoice(event.currentTarget.value, true));
    return;
  }

  content.innerHTML = `
    <div class="lb-mobile-empty-state lb-mobile-game-state">
      <span class="lb-mobile-empty-icon">▦</span>
      <strong>Select up to 2 cards</strong>
      <p>Choose up to 2 available cards to hold. When countdown finishes, round starts automatically.</p>
    </div>
  `;
}

function openMobilePanel(tab) {
  mobilePanelTab = tab;
  const panel = $("mobile-panel");
  const title = $("mobile-panel-title");
  if (!panel || !title) return;
  title.textContent = mobileNavLabel(tab);
  renderMobilePanelContent(tab);
  panel.hidden = false;
}

function closeMobilePanel() {
  const panel = $("mobile-panel");
  if (panel) panel.hidden = true;
  setMobileNavState("game");
}

function setMobileNavState(tab) {
  document.querySelectorAll("[data-mobile-nav]").forEach((button) => {
    const active = button.dataset.mobileNav === tab;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

function handleMobileNav(tab) {
  setMobileNavState(tab);
  if (tab === "game") {
    closeMobilePanel();
    return;
  }
  openMobilePanel(tab);
}

function toast(text, kind) {
  const el = $("toast");
  el.textContent = text;
  el.className = "lb-toast" + (kind ? " is-" + kind : "");
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (el.hidden = true), 1800);
}

function clearAdminAuthStorage() {
  try {
    sessionStorage.removeItem("lb_admin_auth");
    sessionStorage.removeItem("lb_admin_token");
    sessionStorage.removeItem("lb_admin_user");
    sessionStorage.removeItem("lb_admin_password");
    localStorage.removeItem("lb_admin_auth");
    localStorage.removeItem("lb_admin_token");
    localStorage.removeItem("lb_admin_user");
    localStorage.removeItem("lb_admin_password");
  } catch (e) {}
}

function checkIsUserAdmin() {
  const mUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser)
    ? LuckyBingoAPI.getMobileUser()
    : null;
  const tgUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getTelegramUser)
    ? LuckyBingoAPI.getTelegramUser()
    : null;

  const user = mUser || tgUser;

  // 1. If a user profile is logged in:
  if (user) {
    const isRoleAdmin = user.role === "admin" || user.isAdmin === true;
    const isUsernameAdmin = Boolean(user.username && user.username.toLowerCase() === "admin");
    const hasAdminCreds = (sessionStorage.getItem("lb_admin_auth") === "true" || localStorage.getItem("lb_admin_auth") === "true");

    // Must be explicitly an admin account with active admin authentication
    if ((isRoleAdmin || isUsernameAdmin) && hasAdminCreds) {
      return true;
    }

    // Normal player logged in: Clean up any stale admin credentials left on device
    clearAdminAuthStorage();
    return false;
  }

  // 2. Unauthenticated / Guest: Admin UI must NEVER be shown
  return false;
}

function updateGameUserInfo() {
  const mUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser)
    ? LuckyBingoAPI.getMobileUser()
    : null;
  const tgUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getTelegramUser)
    ? LuckyBingoAPI.getTelegramUser()
    : null;

  const user = mUser || tgUser;
  const isLoggedIn = true;
  const displayName = user?.first_name || user?.name || user?.username || (user?.phone ? `09...${user.phone.slice(-4)}` : "Mega Player");
  const phoneDisplay = user?.phone || user?.username || (user?.id ? `ID: ${user.id}` : "");

  const lobbyUserName = $("lobby-user-name");
  if (lobbyUserName) {
    lobbyUserName.textContent = displayName;
  }

  const usernameEl = $("game-username");
  const avatarImg = $("game-avatar-img");
  if (usernameEl) {
    usernameEl.textContent = displayName;
  }
  if (avatarImg && user?.photo_url) {
    avatarImg.src = user.photo_url;
  }

  // Update Global Header Actions
  const ghActions = $("global-header-actions");
  const isUserAdmin = checkIsUserAdmin();

  const lobbyAdminBanner = $("lobby-admin-banner");
  if (lobbyAdminBanner) {
    lobbyAdminBanner.style.display = isUserAdmin ? "flex" : "none";
  }

  if (ghActions) {
    if (isUserAdmin) {
      ghActions.innerHTML = `
        <a href="admin.html" class="lb-gh-btn" id="btn-header-admin-console" style="background:#f59e0b;color:#1e1b4b;font-weight:bold;display:flex;align-items:center;gap:4px;padding:6px 12px;border-radius:20px;text-decoration:none;box-shadow:0 0 10px rgba(245,158,11,0.5);font-size:12px;">
          ⚙️ Admin
        </a>
        <button type="button" class="lb-gh-btn lb-gh-register" id="btn-header-profile" style="background:#2e1065;color:#fff;">
          👤 Admin
        </button>
      `;
      $("btn-header-profile")?.addEventListener("click", () => openSideDrawer());
    } else {
      ghActions.innerHTML = `
        <button type="button" class="lb-gh-btn lb-gh-register" id="btn-header-profile" style="background:#2e1065;color:#fff;">
          👤 ${escapeHTML(displayName.length > 10 ? displayName.slice(0, 8) + '..' : displayName)}
        </button>
      `;
      $("btn-header-profile")?.addEventListener("click", () => openSideDrawer());
    }
  }

  // Update Drawer Welcome Card
  const welcomeCard = $("drawer-welcome-card");
  if (welcomeCard) {
    welcomeCard.innerHTML = `
      <strong>👋 ሰላም፣ ${escapeHTML(displayName)}!</strong>
      <p>${phoneDisplay ? `መለያ: ${escapeHTML(phoneDisplay)} · ` : ""}ቦርሳ: <b>${Number(balance).toFixed(2)} ETB</b></p>
    `;
  }

  // Update Drawer Bottom Actions
  const drawerLoginBtn = $("drawer-login-btn");
  const drawerRegisterBtn = $("drawer-register-btn");
  if (drawerLoginBtn) drawerLoginBtn.style.display = "none";
  if (drawerRegisterBtn) drawerRegisterBtn.style.display = "none";

  const drawerPlayBtn = $("drawer-play-btn");
  if (drawerPlayBtn) {
    drawerPlayBtn.style.display = "block";
    drawerPlayBtn.onclick = () => {
      closeSideDrawer();
      showView("lobby");
    };
  }

  // Update Drawer Admin Button (Only accessible if logged in as admin)
  const drawerAdminBtn = $("drawer-admin-btn");
  if (drawerAdminBtn) {
    drawerAdminBtn.style.display = isUserAdmin ? "flex" : "none";
  }
}

let authMode = "register"; // "register" or "login"

let selectedRegAvatar = "AB";

function setAuthMode(mode) {
  authMode = mode;
  const loginView = $("auth-login-view");
  const regView = $("auth-register-view");
  const loginStatus = $("login-status-msg");
  const regStatus = $("reg-status-msg");

  if (loginStatus) loginStatus.hidden = true;
  if (regStatus) regStatus.hidden = true;

  if (mode === "login") {
    if (loginView) loginView.style.display = "block";
    if (regView) regView.style.display = "none";
  } else {
    if (loginView) loginView.style.display = "none";
    if (regView) regView.style.display = "block";
  }
}

function showMobileAuthModal(force = false) {
  const modal = $("mobile-auth-modal");
  if (modal) {
    modal.hidden = true;
    modal.style.display = "none";
  }
}

function setupPasswordToggle(btnId, inputId) {
  const btn = $(btnId);
  const input = $(inputId);
  if (!btn || !input) return;
  btn.addEventListener("click", () => {
    const isPwd = input.type === "password";
    input.type = isPwd ? "text" : "password";
    const openEye = btn.querySelector(".eye-open");
    const closedEye = btn.querySelector(".eye-closed");
    if (openEye) openEye.style.display = isPwd ? "none" : "block";
    if (closedEye) closedEye.style.display = isPwd ? "block" : "none";
  });
}

function setupMobileAuthEvents() {
  // Back button
  $("auth-back-btn")?.addEventListener("click", () => {
    const modal = $("mobile-auth-modal");
    if (modal) modal.hidden = true;
  });

  // Switch between Login and Register views
  $("to-register-btn")?.addEventListener("click", () => {
    setAuthMode("register");
  });
  $("to-login-btn")?.addEventListener("click", () => {
    setAuthMode("login");
  });

  // Password visibility eye toggles
  setupPasswordToggle("login-pwd-toggle", "login-password-input");
  setupPasswordToggle("reg-pwd-toggle", "reg-password-input");
  setupPasswordToggle("reg-confirm-pwd-toggle", "reg-confirm-password-input");

  // Forgot password
  $("auth-forgot-link")?.addEventListener("click", () => {
    alert("የይለፍ ቃልዎን ለመቀየር እባክዎን የቴሌግራም አድሚን ያነጋግሩ (@Biregugsa)");
  });

  // Choose avatar popup
  $("reg-choose-avatar-btn")?.addEventListener("click", () => {
    const grid = $("avatar-picker-grid");
    if (grid) grid.hidden = !grid.hidden;
  });

  document.querySelectorAll(".lb-av-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      const av = btn.getAttribute("data-avatar") || "AB";
      selectedRegAvatar = av;
      const preview = $("reg-avatar-text");
      if (preview) preview.textContent = av;
      const grid = $("avatar-picker-grid");
      if (grid) grid.hidden = true;
    });
  });

  $("reg-name-input")?.addEventListener("input", (e) => {
    const name = e.target.value.trim();
    if (name && (selectedRegAvatar === "AB" || selectedRegAvatar.length <= 2)) {
      const initials = name.slice(0, 2).toUpperCase();
      const preview = $("reg-avatar-text");
      if (preview) preview.textContent = initials;
      selectedRegAvatar = initials;
    }
  });

  // 1. Mobile Login Form Submit
  const loginForm = $("mobile-login-form");
  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const phoneInput = $("login-phone-input");
    const pwdInput = $("login-password-input");
    const statusMsg = $("login-status-msg");
    const submitBtn = $("login-submit-btn");

    let phone = phoneInput ? phoneInput.value.trim().replace(/[\s\-()]+/g, "") : "";
    let password = pwdInput ? pwdInput.value.trim() : "";

    if (!phone) {
      if (statusMsg) {
        statusMsg.textContent = "እባክዎ ስልክ ቁጥር ወይም Username ያስገቡ";
        statusMsg.className = "lb-auth-status is-error";
        statusMsg.hidden = false;
      }
      return;
    }

    const cleanPhoneForAdmin = phone.toLowerCase().replace(/[\s\-()]+/g, "");
    const cleanPhoneNoPrefix = cleanPhoneForAdmin.replace(/^(\+251|251|0)/, "");
    const adminUserList = [
      "admin", "helen", "0941434534", "+251941434534", "941434534",
      "765609989", "8722398377", "5663531258", "samtesfa19", "megabingo1bot", "megabingo"
    ];
    const isPassAdmin = password === "ASD12@12" || password.toLowerCase() === "asd12@12";
    const isAdminLogin = (adminUserList.includes(cleanPhoneForAdmin) || adminUserList.includes(cleanPhoneNoPrefix) || cleanPhoneForAdmin === "admin") && isPassAdmin;

    // Direct Admin Login Handling
    if (isAdminLogin) {
      if (isPassAdmin) {
        if (submitBtn) submitBtn.disabled = true;
        sessionStorage.setItem("lb_admin_auth", "true");
        sessionStorage.setItem("lb_admin_password", password);
        sessionStorage.setItem("lb_admin_user", "admin");
        sessionStorage.setItem("lb_admin_token", "admin-auth-token-valid");
        localStorage.setItem("lb_admin_auth", "true");
        localStorage.setItem("lb_admin_password", password);
        localStorage.setItem("lb_admin_user", "admin");
        localStorage.setItem("lb_admin_token", "admin-auth-token-valid");

        const adminUserObj = {
          id: "admin-1",
          username: "admin",
          first_name: "Admin",
          role: "admin",
          balance: 100000,
        };
        localStorage.setItem("lb_mobile_user", JSON.stringify(adminUserObj));
        localStorage.setItem("lb_tg_user", JSON.stringify(adminUserObj));

        if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.adminLogin) {
          LuckyBingoAPI.adminLogin("admin", password).catch(() => {});
        }

        if (statusMsg) {
          statusMsg.textContent = "✅ እንኳን ደህና መጡ Admin! ወደ Admin Console በማምራት ላይ...";
          statusMsg.className = "lb-auth-status is-success";
          statusMsg.hidden = false;
        }
        toast("👑 እንኳን ደህና መጡ Admin! ወደ Admin Console በማምራት ላይ...", "win");
        setTimeout(() => {
          window.location.href = "admin.html";
        }, 600);
        return;
      } else {
        if (statusMsg) {
          statusMsg.textContent = "የተሳሳተ የይለፍ ቃል። እባክዎ እንደገና ይሞክሩ።";
          statusMsg.className = "lb-auth-status is-error";
          statusMsg.hidden = false;
        }
        return;
      }
    }

    if (phone.startsWith("+251")) phone = "0" + phone.slice(4);
    else if (phone.startsWith("251")) phone = "0" + phone.slice(3);

    if (phone.length < 9) {
      if (statusMsg) {
        statusMsg.textContent = "ትክክለኛ ባለ 10 ዲጂት ስልክ ቁጥር ያስገቡ (ለምሳሌ 0911000000)";
        statusMsg.className = "lb-auth-status is-error";
        statusMsg.hidden = false;
      }
      return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await LuckyBingoAPI.mobileLogin(phone, password);
      if (res && res.ok && (res.isAdmin || res.user?.role === "admin")) {
        sessionStorage.setItem("lb_admin_auth", "true");
        sessionStorage.setItem("lb_admin_password", password);
        sessionStorage.setItem("lb_admin_user", "admin");
        sessionStorage.setItem("lb_admin_token", "admin-auth-token-valid");
        localStorage.setItem("lb_admin_auth", "true");
        localStorage.setItem("lb_admin_password", password);
        localStorage.setItem("lb_admin_user", "admin");
        localStorage.setItem("lb_admin_token", "admin-auth-token-valid");
        toast("👑 እንኳን ደህና መጡ Admin! ወደ Admin Console በማምራት ላይ...", "win");
        setTimeout(() => {
          window.location.href = "admin.html";
        }, 600);
        return;
      }

      if (res && res.ok && res.user) {
        clearAdminAuthStorage();
        const modal = $("mobile-auth-modal");
        if (modal) modal.hidden = true;

        if (typeof res.user.balance === "number") {
          balance = Number(res.user.balance);
          localStorage.setItem(BALANCE_KEY, String(balance));
        }

        updateGameUserInfo();
        renderBalance();
        syncProfileWithServer();
        showView("lobby");
        toast(`👋 እንኳን ደህና ተመለሱ ${res.user.first_name || ""}!`, "win");
      } else {
        if (statusMsg) {
          statusMsg.textContent = res?.message || "ስልክ ቁጥር ወይም የይለፍ ቃል አልተገኘም";
          statusMsg.className = "lb-auth-status is-error";
          statusMsg.hidden = false;
        }
      }
    } catch (err) {
      if (statusMsg) {
        statusMsg.textContent = "ከሰርቨሩ ጋር መገናኘት አልተቻለም። እባክዎ ኢንተርኔትዎን ይፈትሹ።";
        statusMsg.className = "lb-auth-status is-error";
        statusMsg.hidden = false;
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // 2. Mobile Register Form Submit
  const regForm = $("mobile-register-form");
  regForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameInput = $("reg-name-input");
    const phoneInput = $("reg-phone-input");
    const pwdInput = $("reg-password-input");
    const confirmPwdInput = $("reg-confirm-password-input");
    const statusMsg = $("reg-status-msg");
    const submitBtn = $("reg-submit-btn");

    let name = nameInput ? nameInput.value.trim() : "";
    let phone = phoneInput ? phoneInput.value.trim().replace(/[\s\-()]+/g, "") : "";
    let password = pwdInput ? pwdInput.value.trim() : "";
    let confirmPassword = confirmPwdInput ? confirmPwdInput.value.trim() : "";

    // If user typed phone number in the name input by mistake, swap them!
    const isPhonePattern = (p) => /^(?:\+251|251|0)?[97]\d{8}$/.test(p.replace(/[\s\-()]+/g, ""));
    if (!isPhonePattern(phone) && isPhonePattern(name)) {
      const temp = phone;
      phone = name.replace(/[\s\-()]+/g, "");
      name = isPhonePattern(temp) ? "" : temp;
    }

    if (!phone) {
      if (statusMsg) {
        statusMsg.textContent = "እባክዎ ስልክ ቁጥር ያስገቡ";
        statusMsg.className = "lb-auth-status is-error";
        statusMsg.hidden = false;
      }
      return;
    }

    if (!name) {
      name = `Player ${phone.slice(-4)}`;
    }

    if (phone.startsWith("+251")) phone = "0" + phone.slice(4);
    else if (phone.startsWith("251")) phone = "0" + phone.slice(3);

    if (phone.length < 9) {
      if (statusMsg) {
        statusMsg.textContent = "ትክክለኛ ባለ 10 ዲጂት ስልክ ቁጥር ያስገቡ (ለምሳሌ 0911000000)";
        statusMsg.className = "lb-auth-status is-error";
        statusMsg.hidden = false;
      }
      return;
    }

    if (!password || password.length < 6) {
      if (statusMsg) {
        statusMsg.textContent = "የይለፍ ቃል ቢያንስ 6 ፊደላት ወይም ቁጥሮች መሆን አለበት";
        statusMsg.className = "lb-auth-status is-error";
        statusMsg.hidden = false;
      }
      return;
    }

    if (password !== confirmPassword) {
      if (statusMsg) {
        statusMsg.textContent = "የይለፍ ቃሎቹ አይመሳሰሉም! እባክዎ በትክክል ያረጋግጡ";
        statusMsg.className = "lb-auth-status is-error";
        statusMsg.hidden = false;
      }
      return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
      const avatar = selectedRegAvatar || "AB";
      const res = await LuckyBingoAPI.mobileRegister(phone, name, password, avatar);

      if (res && res.ok && res.user) {
        clearAdminAuthStorage();
        const modal = $("mobile-auth-modal");
        if (modal) modal.hidden = true;

        if (typeof res.user.balance === "number") {
          balance = Number(res.user.balance);
          localStorage.setItem(BALANCE_KEY, String(balance));
        }

        updateGameUserInfo();
        renderBalance();
        syncProfileWithServer();
        showView("lobby");

        if (res.isNew || res.bonusGranted) {
          toast("🎁 እንኳን ደህና መጡ! 10 ብር ቦነስ ተሰጥቶዎታል!", "win");
        } else {
          toast(`👋 እንኳን ደህና መጡ ${res.user.first_name || ""}!`, "win");
        }
      } else {
        if (statusMsg) {
          statusMsg.textContent = res?.message || res?.error || "ይህ ስልክ ቁጥር ቀድሞ ተመዝግቧል፤ እባክዎ ይግቡ።";
          statusMsg.className = "lb-auth-status is-error";
          statusMsg.hidden = false;
        }
      }
    } catch (err) {
      if (statusMsg) {
        statusMsg.textContent = "ከሰርቨሩ ጋር መገናኘት አልተቻለም። እባክዎ ኢንተርኔትዎን ይፈትሹ።";
        statusMsg.className = "lb-auth-status is-error";
        statusMsg.hidden = false;
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

let deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = $("install-app-btn");
  if (btn) btn.style.display = "inline-flex";
});

function handleInstallClick() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === "accepted") {
        toast("አፑ በተሳካ ሁኔታ ተጭኗል!", "win");
        const btn = $("install-app-btn");
        if (btn) btn.style.display = "none";
      }
      deferredInstallPrompt = null;
    });
  } else {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (isIOS) {
      alert("አፑን ወደ ስልክዎ ለመጫን:\nከስር ያለውን የ Share ምልክት [⎋] ተጭነው 'Add to Home Screen' የሚለውን ይምረጡ።");
    } else {
      toast("የአንድሮይድ መተግበሪያ (APK) በማውረድ ላይ ነው...", "win");
      window.location.href = "MegaBingo.apk";
    }
  }
}

function openSideDrawer() {
  const drawer = $("side-drawer");
  const backdrop = $("drawer-backdrop");
  if (drawer) {
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
  }
  if (backdrop) backdrop.hidden = false;
}

function closeSideDrawer() {
  const drawer = $("side-drawer");
  const backdrop = $("drawer-backdrop");
  if (drawer) {
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
  }
  if (backdrop) backdrop.hidden = true;
}

// --- Multi-language (Amharic default & English choice) & Night Mode System ---
const TRANSLATIONS = {
  am: {
    langLabel: "AM",
    themeLight: "☀ ቀን ገጽታ (Light mode)",
    themeDark: "🌙 ማታ ገጽታ (Night mode)",
    guestBadge: "የእንግዳ ሁኔታ",
    login: "ግባ",
    register: "ተመዝገብ",
    logout: "ውጣ",
    landingH2: "ቀጥታ የወጡ ቁጥሮችን ተመልከት፤ ለቀጣይ ዙር ተቀላቀል",
    landingP: "ቁጥሮች በቅርበት ሲወጡ ተመልከት፤ ከዚያም ቀጣይ ተራ ጨዋታ ከመጀመሩ በፊት ካርቴላዎችን ለመያዝ ግባ ወይም መለያ ፍጠር።",
    landingKicker: "ፈጣን ምዝገባ:: የቀጣይ ዙር መደለል:: የቀጥታ ቢንጎ ኃይል::",
    landingStartCta: "🎁 በ 10 ብር ነፃ ቦነስ ጀምር (Start)",
    landingLobbyCta: "ወደ ጨዋታ ክፍሎች ግባ (Lobby)",
    welcomeCardTitle: "👋 እንኳን ደህና መጡ ወደ ሜጋ ቢንጎ!",
    welcomeCardDesc: "የቀጥታ ቢንጎ ጨዋታ መድረክ",
    notifications: "Notifications",
    sounds: "ድምፆች",
    bigGame: "Big Game",
    history: "ታሪክ",
    txHistory: "የግብይት ታሪክ",
    gameHistory: "የጨዋታ ታሪክ",
    appVersion: "የመተግበሪያ ስሪት",
    contactUs: "Contact us",
    welcomeBack: "እንኳን ተመለስክ",
    phone: "ስልክ ቁጥር",
    password: "የይለፍ ቃል",
    confirmPassword: "የይለፍ ቃል አረጋግጥ",
    forgotPassword: "የይለፍ ቃል ረሳህ?",
    createNewAccount: "አዲስ መለያ ፍጠር",
    alreadyHaveAccount: "ቀድመው መለያ አለዎት? ግባ",
    fullName: "ሙሉ ስም",
    chooseAvatar: "Choose avatar",
    optionalAvatar: "Optional for your profile",
    continueBtn: "ቀጥል",
  },
  en: {
    langLabel: "EN",
    themeLight: "☀ Light mode",
    themeDark: "🌙 Night mode",
    guestBadge: "Guest Mode",
    login: "Login",
    register: "Register",
    logout: "Logout",
    landingH2: "Watch Live Numbers; Join the Next Round",
    landingP: "Watch live called numbers; login or create an account to select your bingo cards before the next round begins.",
    landingKicker: "Quick registration :: Instant matchmaking :: Live bingo power.",
    landingStartCta: "🎁 Start with 10 ETB Free Bonus",
    landingLobbyCta: "Enter Game Rooms (Lobby)",
    welcomeCardTitle: "👋 Welcome to Mega Bingo!",
    welcomeCardDesc: "Live bingo gaming platform",
    notifications: "Notifications",
    sounds: "Sounds",
    bigGame: "Big Game",
    history: "History",
    txHistory: "Transaction History",
    gameHistory: "Game History",
    appVersion: "App Version",
    contactUs: "Contact us",
    welcomeBack: "Welcome back",
    phone: "Phone Number",
    password: "Password",
    confirmPassword: "Confirm Password",
    forgotPassword: "Forgot password?",
    createNewAccount: "Create New Account",
    alreadyHaveAccount: "Already have an account? Login",
    fullName: "Full Name",
    chooseAvatar: "Choose avatar",
    optionalAvatar: "Optional for your profile",
    continueBtn: "Continue",
  }
};

let currentLang = localStorage.getItem("lb_language") || "am";
let currentTheme = localStorage.getItem("lb_theme") || "light";

function applyTheme(theme) {
  currentTheme = theme === "dark" ? "dark" : "light";
  localStorage.setItem("lb_theme", currentTheme);
  const isDark = currentTheme === "dark";
  document.body.classList.toggle("is-dark-theme", isDark);
  document.documentElement.classList.toggle("is-dark-theme", isDark);

  const iconEl = $("theme-toggle-icon");
  if (iconEl) {
    iconEl.textContent = isDark ? "🌙" : "☀";
  }
  const btnEl = $("drawer-theme-toggle");
  if (btnEl) {
    btnEl.setAttribute("title", isDark ? "ቀን ገጽታ (Light mode)" : "ማታ ገጽታ (Night mode)");
  }
}

function toggleTheme() {
  const nextTheme = currentTheme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  toast(nextTheme === "dark" ? "🌙 ማታ ገጽታ በርቷል (Night mode ON)" : "☀ ቀን ገጽታ በርቷል (Light mode ON)", "win");
}

function setLanguage(lang) {
  currentLang = lang === "en" ? "en" : "am";
  localStorage.setItem("lb_language", currentLang);
  const t = TRANSLATIONS[currentLang];

  const langText = document.querySelector("#drawer-lang-toggle .lb-dc-text");
  if (langText) langText.textContent = t.langLabel;

  const elGuestPill = document.querySelector(".lb-guest-pill");
  if (elGuestPill) elGuestPill.textContent = t.guestBadge;

  const elLandingLogin = $("landing-login-btn");
  if (elLandingLogin) elLandingLogin.textContent = t.login;

  const elLandingReg = $("landing-register-btn");
  if (elLandingReg) elLandingReg.textContent = t.register;

  const elLandingH2 = document.querySelector(".lb-landing-copy h2");
  if (elLandingH2) elLandingH2.textContent = t.landingH2;

  const elLandingP = document.querySelector(".lb-landing-copy p");
  if (elLandingP) elLandingP.textContent = t.landingP;

  const elLandingKicker = document.querySelector(".lb-landing-kicker span");
  if (elLandingKicker) elLandingKicker.textContent = t.landingKicker;

  const elLandingStartCta = document.querySelector("#btn-landing-cta-start span");
  if (elLandingStartCta) elLandingStartCta.textContent = t.landingStartCta;

  const elLandingLobbyCta = document.querySelector("#btn-landing-enter-lobby span");
  if (elLandingLobbyCta) elLandingLobbyCta.textContent = t.landingLobbyCta;

  updateGameUserInfo();

  const elSoundsLabel = document.querySelector("#drawer-sound-toggle")?.closest(".lb-menu-row")?.querySelector(".lb-menu-row-label span:last-child");
  if (elSoundsLabel) elSoundsLabel.textContent = t.sounds;

  const elHistTitle = document.querySelector(".lb-mg-title span:last-child");
  if (elHistTitle) elHistTitle.textContent = t.history;

  const elTxHist = document.querySelector("#drawer-tx-history-btn span:nth-child(2)");
  if (elTxHist) elTxHist.textContent = t.txHistory;

  const elGameHist = document.querySelector("#drawer-game-history-btn span:nth-child(2)");
  if (elGameHist) elGameHist.textContent = t.gameHistory;

  const elAppVer = document.querySelector("#drawer-install-app-btn strong");
  if (elAppVer) elAppVer.textContent = t.appVersion;

  const elAuthHeading = document.querySelector(".lb-auth-heading");
  if (elAuthHeading) elAuthHeading.textContent = t.welcomeBack;

  const elLoginSubmit = document.querySelector("#login-submit-btn span");
  if (elLoginSubmit) elLoginSubmit.textContent = t.login;

  const elToRegister = $("to-register-btn");
  if (elToRegister) elToRegister.textContent = t.createNewAccount;

  const elToLogin = $("to-login-btn");
  if (elToLogin) elToLogin.textContent = t.alreadyHaveAccount;

  const elRegSubmit = document.querySelector("#reg-submit-btn span");
  if (elRegSubmit) elRegSubmit.textContent = t.continueBtn;

  const elForgotLink = $("auth-forgot-link");
  if (elForgotLink) elForgotLink.textContent = t.forgotPassword;

  const elHeaderLogin = $("btn-header-login");
  if (elHeaderLogin) elHeaderLogin.textContent = t.login;

  const elHeaderReg = $("btn-header-register");
  if (elHeaderReg) elHeaderReg.textContent = t.register;

  const labelPhone = document.querySelector('label[for="login-phone-input"]');
  if (labelPhone) labelPhone.textContent = t.phone;

  const labelPwd = document.querySelector('label[for="login-password-input"]');
  if (labelPwd) labelPwd.textContent = t.password;

  const labelRegName = document.querySelector('label[for="reg-name-input"]');
  if (labelRegName) labelRegName.textContent = t.fullName;

  const labelRegPhone = document.querySelector('label[for="reg-phone-input"]');
  if (labelRegPhone) labelRegPhone.textContent = t.phone;

  const labelRegPwd = document.querySelector('label[for="reg-password-input"]');
  if (labelRegPwd) labelRegPwd.textContent = t.password;

  const labelRegConfPwd = document.querySelector('label[for="reg-confirm-password-input"]');
  if (labelRegConfPwd) labelRegConfPwd.textContent = t.confirmPassword;
}

function toggleLanguage() {
  const nextLang = currentLang === "am" ? "en" : "am";
  setLanguage(nextLang);
  toast(nextLang === "en" ? "🇬🇧 English selected" : "🇪🇹 አማርኛ ተመርጧል", "win");
}

function setupSideDrawerEvents() {
  $("btn-open-drawer")?.addEventListener("click", openSideDrawer);
  $("btn-close-drawer")?.addEventListener("click", closeSideDrawer);
  $("drawer-backdrop")?.addEventListener("click", closeSideDrawer);
  $("drawer-theme-toggle")?.addEventListener("click", toggleTheme);
  $("drawer-lang-toggle")?.addEventListener("click", toggleLanguage);

  // Top header actions
  $("btn-header-profile")?.addEventListener("click", () => {
    openSideDrawer();
  });
  $("header-refresh-btn")?.addEventListener("click", async () => {
    await syncProfileWithServer();
    renderRooms();
    renderBalance();
    toast("REFRESHED", "win");
  });

  // Landing page actions
  $("landing-login-btn")?.addEventListener("click", () => showView("lobby"));
  $("landing-register-btn")?.addEventListener("click", () => showView("lobby"));
  $("llt-info-btn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const box = $("llt-info-box");
    if (box) box.style.display = box.style.display === "none" ? "block" : "none";
  });
  $("plt-info-btn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const box = $("plt-info-box");
    if (box) box.style.display = box.style.display === "none" ? "block" : "none";
  });
  $("plt-banner-toggle")?.addEventListener("click", () => {
    const banner = $("plt-banner");
    if (banner) banner.classList.toggle("is-collapsed");
  });
  $("landing-live-tracker")?.addEventListener("click", () => showView("lobby"));
  $("btn-landing-cta-start")?.addEventListener("click", () => showView("lobby"));
  $("demo-diagonal-btn")?.addEventListener("click", () => {
    nextDemoPattern();
    startDemoCardAnimation();
    const current = DEMO_PATTERNS[demoPatternIndex];
    if (current) {
      toast(`🎯 ${current.name}`, "win");
    }
  });

  // Drawer buttons
  $("drawer-play-btn")?.addEventListener("click", () => {
    closeSideDrawer();
    showView("lobby");
  });
  $("drawer-big-game-btn")?.addEventListener("click", () => {
    closeSideDrawer();
    showView("lobby");
  });
  $("drawer-install-app-btn")?.addEventListener("click", () => {
    closeSideDrawer();
    handleInstallClick();
  });
  $("drawer-tx-history-btn")?.addEventListener("click", () => {
    closeSideDrawer();
    historyFilter = "deposit";
    openMobilePanel("history");
  });
  $("drawer-game-history-btn")?.addEventListener("click", () => {
    closeSideDrawer();
    historyFilter = "game";
    openMobilePanel("history");
  });
  $("drawer-contact-btn")?.addEventListener("click", () => {
    window.open("tel:0939292694");
  });
  $("drawer-sound-toggle")?.addEventListener("change", (e) => {
    soundEnabled = Boolean(e.target.checked);
    toast(soundEnabled ? "ድምፅ በርቷል" : "ድምፅ ጠፍቷል", "win");
  });
}


let isBalanceMasked = true;

function updateBalancePillDisplay() {
  const textEl = $("wb-balance-text");
  const eyeMasked = $("wb-eye-icon-masked");
  const eyeVisible = $("wb-eye-icon-visible");
  if (!textEl) return;

  if (isBalanceMasked) {
    textEl.textContent = "••••••";
    if (eyeMasked) eyeMasked.style.display = "block";
    if (eyeVisible) eyeVisible.style.display = "none";
  } else {
    textEl.textContent = `${fmtBal(balance)} ETB`;
    if (eyeMasked) eyeMasked.style.display = "none";
    if (eyeVisible) eyeVisible.style.display = "block";
  }
}

function setupLobbyRoomsDelegation() {
  const roomsWrap = $("rooms");
  if (roomsWrap && !roomsWrap._hasRoomDelegate) {
    roomsWrap._hasRoomDelegate = true;
    roomsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest(".wb-room-capsule");
      if (btn && btn.dataset.roomId) {
        e.preventDefault();
        enterRoom(btn.dataset.roomId);
      }
    });
  }
}

function initBalancePill() {
  setupLobbyRoomsDelegation();
  const pillBtn = $("wb-balance-pill-btn");
  const eyeBtn = $("wb-toggle-eye");

  if (eyeBtn) {
    eyeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      isBalanceMasked = !isBalanceMasked;
      updateBalancePillDisplay();
    });
  }

  if (pillBtn) {
    pillBtn.addEventListener("click", () => {
      openWallet("deposit");
    });
  }

  updateBalancePillDisplay();
}

function renderBalance() {
  const lobbyBalance = $("balance");
  if (lobbyBalance) lobbyBalance.textContent = fmtBal(balance);
  const pickBalance = $("pick-balance");
  if (pickBalance) pickBalance.textContent = String(Math.floor(balance));
  const gameWallet = $("game-wallet-amount");
  if (gameWallet) gameWallet.textContent = `${Number(balance).toFixed(2)} ETB`;
  updateBalancePillDisplay();
  updateWalletBalances();
  renderRooms();
}

function isValidCardValues(values) {
  return Array.isArray(values) && values.length === 25 && values[12] === 0 && values.every(
    (value, index) => index === 12 || Number.isInteger(value) && value >= 0 && value <= 75
  );
}

function importCard(id, values) {
  const cells = [];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 5; column++) {
      const value = values[column * 5 + row];
      cells.push(row === 2 && column === 2 ? "FREE" : value);
    }
  }
  return { id, cells };
}

function applyCardCatalog(source) {
  const ids = Object.keys(source || {});
  const expectedIds = Array.from({ length: CARD_COUNT }, (_, index) => String(index + 1));
  const hasEveryCard = expectedIds.every((id) => Object.prototype.hasOwnProperty.call(source, id));
  const hasOnlyExpectedCards = ids.length === CARD_COUNT && ids.every((id) => expectedIds.includes(id));
  if (!hasEveryCard || !hasOnlyExpectedCards || expectedIds.some((id) => !isValidCardValues(source[id]))) {
    throw new Error("Card data must contain 5,000 valid 5x5 cartelas");
  }

  cardNumbers = expectedIds.map(Number);
  cardDefs = Object.fromEntries(cardNumbers.map((id) => [id, importCard(id, source[String(id)])]));
  cardsReady = true;
  cardsLoadError = false;
  updatePickInfo();
}

async function loadCardCatalog() {
  try {
    if (window.LUCKY_BINGO_CARD_DATA) {
      applyCardCatalog(window.LUCKY_BINGO_CARD_DATA);
      return;
    }

    const response = await fetch(CARD_DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`Card data request failed with ${response.status}`);
    applyCardCatalog(await response.json());
  } catch (error) {
    cardNumbers = [];
    cardDefs = {};
    cardsReady = false;
    cardsLoadError = true;
    updatePickInfo();
    toast("CARD DATA UNAVAILABLE", "lose");
    console.error("Unable to load card number.json", error);
  }
}

function ensureCard(id) {
  return cardDefs[id] || null;
}

function prizePool() {
  const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
  const count = server ? Number(server.total_cards || server.player_count || 0) : selected.size;
  return calculateDerash(count || 1, stake);
}

function canAfford(roomStake) {
  return balance >= roomStake;
}

function calculateDerash(cards, roomStake) {
  const p = Number(cards) || 0;
  if (p <= 0) return roomStake;
  const pot = p * roomStake;
  if (p <= 5) {
    return pot; // Up to 5 registered cards: 0% commission (minm saykinse)
  }
  return Math.max(roomStake, Math.round(pot * (1 - COMMISSION_RATE))); // > 5 cards: 20% commission
}

function renderPickRoomSummary() {
  const room = activeRoomId ? getLobbyRoom(activeRoomId) : null;
  const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
  if (server) updatePickLiveTracker(server);
  const roomStake = room?.stake || stake;
  const playerCount = server ? Number(server.player_count) || 0 : 0;
  const available = cardNumbers.length ? Math.max(0, cardNumbers.length - takenByOthers.size - selected.size) : 0;
  const title = $("pick-room-title");
  const entry = $("pick-entry");
  const players = $("pick-players");
  const availableEl = $("pick-available");
  const time = $("pick-time");
  const bannerSeconds = $("pick-banner-secs");
  const pickBalance = $("pick-balance");
  const pickStake = $("pick-stake");

  if (title) title.textContent = `${roomStake} birr Game Lobby`;
  if (entry) entry.textContent = `${roomStake} ETB`;
  if (pickStake) pickStake.textContent = String(roomStake);
  if (players) players.textContent = room ? fmt(playerCount) : "—";
  if (availableEl) availableEl.textContent = cardNumbers.length ? fmt(available) : "—";
  const isCounting = (server && server.status === "countdown") || (pickTimer !== null && pickLeft !== null && pickLeft > 0);
  if (time) time.textContent = isCounting && pickLeft !== null ? `${Math.max(0, pickLeft)}` : "30";
  const reservedStake = selected.size * roomStake;
  const isOnline = Boolean(activeRoomId && typeof LuckyBingoAPI !== "undefined");
  const availableBal = isOnline ? balance : Math.max(0, balance - reservedStake);
  if (pickBalance) pickBalance.textContent = String(Math.floor(availableBal));
  if (bannerSeconds) bannerSeconds.textContent = isCounting && pickLeft !== null ? formatCountdown(pickLeft) : (selected.size > 0 ? "Waiting" : "Open");

  const serverCards = server ? Number(server.total_cards || 0) : 0;
  const totalCards = Math.max(serverCards, selected.size + takenByOthers.size);
  const liveDerash = (server && Number(server.derash) > 0)
    ? Math.round(Number(server.derash))
    : calculateDerash(Math.max(1, totalCards), roomStake);

  if ($("pick-boards-counter")) {
    $("pick-boards-counter").textContent = `Boards: ${selected.size}/${MAX_PICK} · Derash: ${fmt(liveDerash)} ETB`;
  }
  const rNum = room?.id || activeRoomId || 1;
  if ($("pick-room-num")) {
    $("pick-room-num").textContent = `${roomStake} № ${rNum}`;
  }
  const deselectBtn = $("pick-deselect-all");
  if (deselectBtn) {
    deselectBtn.classList.toggle("is-hidden", selected.size === 0);
  }
}

function renderWinningCards() {
  const wrap = $("pick-winning-cards");
  if (!wrap) return;
  const history = getLastWinningCards(stake);
  wrap.innerHTML = history.map((winner) => `
    <article class="lb-winning-card">
      <strong>#${escapeHTML(winner.cardId)}</strong>
      <div><b>${escapeHTML(winner.name)}</b><small>${escapeHTML(winner.stake)} birr · ${fmt(Number(winner.prize) || 0)} ETB</small></div>
    </article>
  `).join("");
}

function updateGameWaiting() {
  const statusPill = $("game-live-status");
  const liveLabel = $("game-live-label");
  const status = $("game-status");
  const countdownLabel = formatCountdown(pickLeft);

  if (statusPill) {
    statusPill.classList.toggle("is-countdown", gameWaiting);
    statusPill.setAttribute("aria-label", gameWaiting ? `Game starts in ${countdownLabel}` : "Live game");
  }
  if (liveLabel) liveLabel.textContent = gameWaiting ? countdownLabel : "LIVE";
  if (!gameWaiting) return;
  if (status) status.textContent = `Game starts in ${countdownLabel}`;
  updateGameSummary();
}

function setCallBall(letter, num) {
  const ballEl = $("call-ball");
  if (!ballEl) return;
  ballEl.dataset.letter = letter || "—";
  ballEl.innerHTML = `
    <span class="lb-ball-letter" id="call-letter">${letter || "—"}</span>
    <span class="lb-ball-num" id="call-ball-num">${num || "—"}</span>
  `;
}

function updateGameSummary() {
  const room = activeRoomId ? getLobbyRoom(activeRoomId) : null;
  const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
  const roomStake = room?.stake || stake;
  const serverPlayers = server ? Number(server.player_count) || 0 : 0;
  const serverCards = server ? Number(server.total_cards) || 0 : 0;
  const players = serverPlayers > 0 ? serverPlayers : (botPlayers ? botPlayers + selected.size : Math.max(1, selected.size));
  const activeCards = Math.max(serverCards, selected.size + takenByOthers.size, selected.size, 1);
  const derash = (server && Number(server.derash) > 0)
    ? Math.round(Number(server.derash))
    : calculateDerash(Math.max(1, activeCards), roomStake);
  const roundId = room?.roundId || server?.round_id || "720";
  const derashEl = $("game-derash");
  const playersEl = $("game-players");
  const playersLabelEl = $("game-players-label");
  const stakeEl = $("game-stake");
  const roundEl = $("game-round");
  const gameIdLabelEl = $("game-id-label");

  let gameNumber = 1;
  if (roomStake === 20) gameNumber = 2;
  else if (roomStake === 50) gameNumber = 3;
  else if (roomStake === 100) gameNumber = 4;
  else if (activeRoomId && String(activeRoomId).includes("-2")) gameNumber = 2;

  if (gameIdLabelEl) {
    gameIdLabelEl.textContent = `Game ${gameNumber} ID`;
  }

  if (playersLabelEl) {
    playersLabelEl.textContent = "Cartela";
  }

  // Display registered cartelas count (server total_cards or active cards)
  const displayCartelas = serverCards > 0 ? serverCards : (activeCards > 0 ? activeCards : Math.max(1, selected.size));

  if (derashEl) derashEl.textContent = String(Math.round(derash));
  if (playersEl) playersEl.textContent = fmt(displayCartelas);
  if (stakeEl) stakeEl.textContent = String(Math.round(roomStake));
  if (roundEl) {
    const rawId = String(roundId).replace(/^#/, "");
    if (rawId.includes("_")) {
      roundEl.textContent = rawId;
    } else {
      roundEl.textContent = `${gameNumber}_${rawId}`;
    }
  }
}

function updateRecentCalls() {
  const recent = $("recent-calls");
  if (!recent) return;
  const prevCalls = called.slice(-5, -1).reverse();
  recent.replaceChildren(
    ...prevCalls.map((number) => {
      const item = document.createElement("div");
      item.className = "lb-recent-call";
      const letter = letterFor(number);
      item.dataset.letter = letter;
      item.innerHTML = `<span class="lb-recent-letter">${letter}</span><span class="lb-recent-num">${number}</span>`;
      return item;
    })
  );
  const latest = called[called.length - 1];
  if (latest) {
    setCallBall(letterFor(latest), latest);
  }
}

function activeHitSet() {
  return autoMarkingEnabled ? new Set(called) : new Set(manualMarked);
}

function updateBingoButton() {
  const ready = playerHasBingo();
  const button = $("bingo-btn");
  if (button) button.disabled = !ready || claimed;
  return ready;
}

function updateAutoToggleUI() {
  const btn = $("auto-toggle");
  if (!btn) return;
  btn.classList.toggle("is-active", autoMarkingEnabled);
  btn.classList.toggle("is-off", !autoMarkingEnabled);
  btn.setAttribute("aria-pressed", autoMarkingEnabled ? "true" : "false");
  btn.setAttribute("title", autoMarkingEnabled ? "Auto: ON (tap to turn off)" : "Auto: OFF (tap to turn on)");
  const dot = btn.querySelector(".lb-auto-dot");
  if (dot) {
    dot.style.background = autoMarkingEnabled ? "#4ade80" : "#ef4444";
  }
}

function setAutoMarking(enabled, announce = false) {
  autoMarkingEnabled = Boolean(enabled);
  localStorage.setItem(AUTO_MARK_STORAGE_KEY, autoMarkingEnabled ? "1" : "0");

  if (autoMarkingEnabled) {
    called.forEach((n) => manualMarked.add(n));
  }

  updateAutoToggleUI();

  const toggle = $("auto-mark-toggle");
  if (toggle) toggle.checked = autoMarkingEnabled;
  const mobileToggle = $("mobile-auto-mark");
  if (mobileToggle) mobileToggle.checked = autoMarkingEnabled;

  paintBoard();
  renderMineCards();

  if (playing && !claimed) {
    const ready = updateBingoButton();
    if (announce) {
      toast(autoMarkingEnabled ? "AUTO: ON" : "AUTO: OFF", "info");
      $("game-status").textContent = ready
        ? "You have BINGO — claim now!"
        : autoMarkingEnabled
          ? "Auto marking enabled — called numbers mark automatically"
          : "Manual marking enabled — tap called numbers on your card";
    }
    if (playerHasBingo(true)) {
      claimBingo();
    }
  }
}

function handleAutoToggle() {
  setAutoMarking(!autoMarkingEnabled, true);
}

function handleAutoMarkToggle(event) {
  setAutoMarking(event.currentTarget.checked, true);
}

function updateVoiceToggleUI() {
  const btn = $("voice-toggle");
  if (!btn) return;
  btn.classList.toggle("is-active", soundEffectsEnabled);
  btn.classList.toggle("is-muted", !soundEffectsEnabled);
  btn.setAttribute("aria-pressed", soundEffectsEnabled ? "true" : "false");
  btn.setAttribute("title", soundEffectsEnabled ? "Voice: ON (tap to mute)" : "Voice: OFF (tap to unmute)");
}

function handleVoiceToggle() {
  soundEffectsEnabled = !soundEffectsEnabled;
  localStorage.setItem("lucky-bingo-sound-enabled", soundEffectsEnabled ? "1" : "0");
  updateVoiceToggleUI();
  const settingToggle = $("mobile-sound-toggle");
  if (settingToggle) settingToggle.checked = soundEffectsEnabled;
  toast(soundEffectsEnabled ? "VOICE ON" : "VOICE MUTED", soundEffectsEnabled ? "win" : "lose");
  if (!soundEffectsEnabled) {
    if (currentCallAudio) {
      currentCallAudio.pause();
      currentCallAudio.currentTime = 0;
    }
    if (currentBingoAudio) {
      currentBingoAudio.pause();
      currentBingoAudio.currentTime = 0;
    }
  }
}

function setGameWaitingState(waiting) {
  gameWaiting = waiting;
  views.game.classList.toggle("is-game-waiting", waiting);
  updateGameWaiting();
  renderMineCards();
}

function updateRoomRegistrations() {
  // Disabled: Fake random player increments removed. Player count strictly reflects actual real users.
}

function startRoomUpdates() {
  // Mock player update timer disabled.
}

function stopRoomUpdates() {
  if (roomTimer !== null) {
    clearInterval(roomTimer);
    roomTimer = null;
  }
}

function startRoomStatusUpdates() {
  if (roomStatusTimer !== null) return;
  roomStatusTimer = setInterval(() => {
    if (views.lobby.classList.contains("is-on")) renderRooms();
  }, ROOM_STATUS_UPDATE_MS);
}

function stopRoomStatusUpdates() {
  if (roomStatusTimer === null) return;
  clearInterval(roomStatusTimer);
  roomStatusTimer = null;
}

function roomStatusMarkup(state) {
  if (state.type === "live") {
    return `<span class="lb-active-badge"><span>In Play</span><i aria-hidden="true"></i></span>`;
  }
  if (state.type === "paused") {
    return `<span class="lb-room-paused">Paused</span>`;
  }
  if (state.type === "countdown") {
    return `<span class="lb-countdown-badge">${state.label}</span>`;
  }
  return `<span class="lb-countdown-badge is-open">Open</span>`;
}

function roomBalanceMessage(room, canPlay, state) {
  if (!canPlay) return balance <= 0 ? "Low balance" : `Need ${fmt(room.stake - balance)} ETB`;
  if (state.type === "open") return "Open";
  if (state.type === "countdown") return "Starting";
  if (state.type === "live") return "In game";
  return "Closed";
}

function renderRooms() {
  const wrap = $("rooms");
  if (!wrap) return;
  const rooms = getLobbyRooms();
  if (!rooms.length) {
    wrap.innerHTML = '<p class="lb-empty-rooms">No rooms are available right now.</p>';
    return;
  }

  const roomColors = ["green", "orange", "blue", "purple"];

  rooms.forEach((room, index) => {
    const server = serverRoomStates[String(room.id)];
    const canPlay = canAfford(room.stake);
    const state = roomDisplayState(room);
    const roomClosed = state.type === "paused";
    const color = room.color || roomColors[index % roomColors.length];

    let displayName = room.displayName;
    if (!displayName) {
      if (String(room.id) === "10") displayName = "10 No 1";
      else if (String(room.id) === "10-2") displayName = "10 No 2";
      else if (String(room.id) === "20") displayName = "20 No 1";
      else if (String(room.id) === "50") displayName = "50 No 1";
      else displayName = `${room.stake} No 1`;
    }

    let bubbleText = "Play";
    if (state.type === "countdown") {
      bubbleText = "Play";
    } else if (state.type === "live") {
      bubbleText = "In Play";
    }

    let liveDerash = 0;
    if (server && Number(server.derash) > 0) {
      liveDerash = Math.round(Number(server.derash));
    } else {
      const cards = server && Number(server.total_cards) > 0 ? Number(server.total_cards) : Math.max(1, Number(room.players) || 1);
      liveDerash = calculateDerash(cards, room.stake);
    }
    const derashStr = `ደራሽ: ${liveDerash.toLocaleString()} ETB`;

    let btn = wrap.querySelector(`[data-room-id="${room.id}"]`);
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.roomId = String(room.id);
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        enterRoom(room.id);
      };
      wrap.appendChild(btn);
    }

    btn.className = `wb-room-capsule wb-room-${color}` + (canPlay ? "" : " is-locked") + (roomClosed ? " is-closed" : "");
    btn.disabled = roomClosed;
    btn.setAttribute("aria-disabled", String(roomClosed));
    btn.setAttribute("aria-label", `Play ${displayName}, stake ${room.stake} ETB, derash ${liveDerash} ETB`);

    const bubbleEl = btn.querySelector(".wb-room-bubble");
    const derashValEl = btn.querySelector(".wb-derash-val");
    const nameEl = btn.querySelector(".wb-room-name");

    if (bubbleEl && derashValEl && nameEl) {
      if (bubbleEl.textContent !== bubbleText) bubbleEl.textContent = bubbleText;
      if (derashValEl.textContent !== derashStr) derashValEl.textContent = derashStr;
      if (nameEl.textContent !== displayName) nameEl.textContent = displayName;
    } else {
      btn.innerHTML = `
        <div class="wb-room-left-group">
          <span class="wb-room-bubble">${bubbleText}</span>
          <span class="wb-room-derash-badge" aria-label="Current derash ${derashStr}">
            <span class="wb-derash-dot"></span>
            <span class="wb-derash-val">${derashStr}</span>
          </span>
        </div>
        <span class="wb-room-name">${displayName}</span>
      `;
    }
  });

  Array.from(wrap.children).forEach((child) => {
    if (child.dataset?.roomId && !rooms.some((r) => String(r.id) === child.dataset.roomId)) {
      child.remove();
    }
  });
}
function enterRoom(roomId) {
  const room = getLobbyRoom(roomId);
  if (!room) {
    toast("ROOM UNAVAILABLE", "lose");
    renderRooms();
    return;
  }

  const state = roomDisplayState(room);
  if (state.type === "paused") {
    toast("ROOM CLOSED", "lose");
    renderRooms();
    return;
  }

  // If entering a room where game is already live: enter directly in spectator mode!
  // (Spectating never requires phone verification)
  if (state.type === "live") {
    activeRoomId = String(room.id);
    stake = room.stake;
    selected = new Set();
    selectedPreviewId = null;
    takenByOthers = new Set();
    playing = true;
    entryCharged = false;
    gameWaiting = false;

    if (typeof LuckyBingoAPI !== "undefined") {
      LuckyBingoAPI.stopLobbyPoll();
      LuckyBingoAPI.startRoomPoll(activeRoomId, handleServerRoomState, 500);
    }

    beginLiveGame(true); // spectator mode!
    return;
  }

  if (!checkUserPhoneGate(() => enterRoom(roomId))) {
    return;
  }

  if (!cardsReady) {
    if (window.LUCKY_BINGO_CARD_DATA) {
      applyCardCatalog(window.LUCKY_BINGO_CARD_DATA);
    }
    if (!cardsReady) {
      toast(cardsLoadError ? "CARD DATA UNAVAILABLE" : "CARD DATA LOADING", "lose");
      return;
    }
  }
  if (!canAfford(room.stake)) {
    toast("DEPOSIT TO PLAY", "lose");
  }

  if (activeRoomId && activeRoomId !== String(room.id) && typeof LuckyBingoAPI !== "undefined") {
    LuckyBingoAPI.leaveRoom(activeRoomId).catch(() => {});
  }

  clearInterval(pickTimer);
  pickTimer = null;
  pickLeft = null;
  pickEndsAt = 0;
  if (opponentJoinTimeout) {
    clearTimeout(opponentJoinTimeout);
    opponentJoinTimeout = null;
  }
  clearInterval(callTimer);
  activeRoomId = String(room.id);
  gameWaiting = false;
  entryCharged = false;
  stake = room.stake;
  selected = new Set();
  selectedPreviewId = null;
  takenByOthers = new Set();
  botPlayers = 0;
  setGameWaitingState(false);
  showView("pick");
  if ($("pick-stake")) $("pick-stake").textContent = String(stake);
  $("pick-cost").textContent = String(stake);
  renderWinningCards();
  buildCardGrid();
  paintPicks();
  renderCartelaPreview();
  updatePickInfo();
  renderPickRoomSummary();

  if (state.type === "countdown") {
    startPickCountdown(state.startsAt, state.roundKey);
  } else {
    setupPickWaitingState();
  }

  if (typeof LuckyBingoAPI !== "undefined") {
    LuckyBingoAPI.stopLobbyPoll();
    LuckyBingoAPI.startRoomPoll(activeRoomId, handleServerRoomState, 500);
  }
}

function updatePickInfo() {
  const isOnline = Boolean(activeRoomId && typeof LuckyBingoAPI !== "undefined");
  const maxPossible = isOnline ? (selected.size + Math.floor(balance / stake)) : Math.floor(balance / stake);
  const limit = Math.min(MAX_PICK, maxPossible);
  const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
  const waitingForStart = (server && server.status === "countdown") || (pickTimer !== null && pickLeft !== null && pickLeft > 0);
  const startButton = $("start-game");
  if ($("pick-count")) $("pick-count").textContent = String(selected.size);
  if ($("pick-limit")) $("pick-limit").textContent = String(limit);
  if ($("pick-pool")) $("pick-pool").textContent = fmt(prizePool());
  if ($("pick-cost")) $("pick-cost").textContent = String(stake);

  if (startButton) {
    if (selected.size === 0) {
      startButton.disabled = true;
      startButton.innerHTML = '<span aria-hidden="true">🎯</span> SELECT A CARTELA';
    } else if (!waitingForStart) {
      startButton.disabled = false;
      startButton.innerHTML = '<span aria-hidden="true">⌛</span> WAITING FOR PLAYERS';
    } else {
      startButton.disabled = false;
      startButton.innerHTML = '<span aria-hidden="true">⌛</span> ENTER &amp; WAIT';
    }
  }

  if ($("pick-helper")) {
    if (!cardsReady) {
      $("pick-helper").textContent = cardsLoadError ? "The 1,000 card numbers could not be loaded." : "Loading all 1,000 card numbers…";
    } else if (waitingForStart && pickLeft !== null && pickLeft > 0) {
      if (selected.size === 0) {
        $("pick-helper").textContent = `ጨዋታው በ ${pickLeft} ሰከንድ ውስጥ ይጀምራል! ቶሎ ካርቴላ ይምረጡ…`;
      } else {
        $("pick-helper").textContent = `Round starts in ${formatCountdown(pickLeft)}. Get ready!`;
      }
    } else if (selected.size === 0) {
      $("pick-helper").textContent = "Select your cartela. Countdown begins when players join.";
    } else {
      $("pick-helper").textContent = `${selected.size} cartela selected. Waiting for other players to join…`;
    }
  }

  renderPickRoomSummary();
  updateGameWaiting();
}

function buildCardGrid() {
  const grid = $("card-grid");
  if (!grid) return;
  const fragment = document.createDocumentFragment();
  cardNumbers.forEach((id) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lb-pick";
    btn.textContent = String(id);
    btn.dataset.id = String(id);
    btn.addEventListener("click", () => toggleCard(id));
    btn.addEventListener("mouseenter", () => previewCard(id));
    btn.addEventListener("focus", () => previewCard(id));
    fragment.appendChild(btn);
  });
  grid.replaceChildren(fragment);
  paintPicks();
}

function paintPicks() {
  [...$("card-grid").children].forEach((el) => {
    const id = Number(el.dataset.id);
    el.classList.toggle("is-mine", selected.has(id));
    el.classList.toggle("is-preview", selectedPreviewId === id);
    el.classList.toggle("is-other", takenByOthers.has(id) && !selected.has(id));
    el.classList.toggle("is-taken", takenByOthers.has(id) && !selected.has(id));
  });
}

function createSelectionCard(card) {
  const cardEl = document.createElement("article");
  cardEl.className = "lb-selection-card";
  cardEl.dataset.id = String(card.id);
  cardEl.innerHTML = `
    <div class="lb-selection-card-title">Cartela #${card.id}</div>
    <div class="lb-selection-cells"></div>
  `;
  const cells = cardEl.querySelector(".lb-selection-cells");
  card.cells.forEach((value) => {
    const cell = document.createElement("span");
    cell.className = "lb-selection-cell" + (value === "FREE" ? " is-free" : "");
    cell.textContent = value === "FREE" ? "*" : String(value);
    cells.appendChild(cell);
  });
  cardEl.addEventListener("click", () => {
    toggleCard(card.id);
  });
  return cardEl;
}

function renderCartelaPreview() {
  const preview = $("cartela-preview");
  const container = $("pick-selected-container");
  if (!preview) return;
  preview.replaceChildren();

  const count = selected.size;
  if (container) {
    container.classList.toggle("is-empty", count === 0);
  }

  if (count === 0) {
    preview.dataset.count = "0";
    return;
  }

  preview.dataset.count = String(count);

  [...selected].slice(0, MAX_PICK).forEach((id) => {
    const card = ensureCard(id);
    if (card) preview.appendChild(createSelectionCard(card));
  });
}

function previewCard(id) {
  if (!cardsReady || (takenByOthers.has(id) && !selected.has(id))) return;
  selectedPreviewId = id;
  paintPicks();
  renderCartelaPreview();
}

function toggleCard(id) {
  if (!cardsReady) return;
  if (takenByOthers.has(id) && !selected.has(id)) {
    toast("CARTELA ALREADY TAKEN", "lose");
    return;
  }
  if (selected.has(id)) {
    selected.delete(id);
    if (selectedPreviewId === id) selectedPreviewId = selected.size ? [...selected][selected.size - 1] : null;
  } else {
    if (selected.size >= MAX_PICK) {
      toast(`MAXIMUM ${MAX_PICK} CARDS`, "lose");
      return;
    }
    const isOnline = Boolean(activeRoomId && typeof LuckyBingoAPI !== "undefined");
    if (isOnline) {
      if (balance < stake) {
        toast("NOT ENOUGH BALANCE", "lose");
        return;
      }
    } else {
      if (selected.size >= Math.min(MAX_PICK, Math.floor(balance / stake))) {
        toast("NOT ENOUGH BALANCE", "lose");
        return;
      }
    }
    selected.add(id);
    selectedPreviewId = id;
    ensureCard(id);
  }
  onCardSelectionChanged();
}

function randomAvailableCard() {
  const isOnline = Boolean(activeRoomId && typeof LuckyBingoAPI !== "undefined");
  const maxPossible = isOnline ? (selected.size + Math.floor(balance / stake)) : Math.floor(balance / stake);
  const limit = Math.min(MAX_PICK, maxPossible);
  const available = cardNumbers.filter((id) => !takenByOthers.has(id) && !selected.has(id));
  if (selected.size >= limit || !available.length) return null;
  return available[Math.floor(Math.random() * available.length)];
}

function randomPick(amount) {
  const isOnline = Boolean(activeRoomId && typeof LuckyBingoAPI !== "undefined");
  const maxPossible = isOnline ? (selected.size + Math.floor(balance / stake)) : Math.floor(balance / stake);
  const limit = Math.min(MAX_PICK, maxPossible);
  if (!cardsReady) {
    toast(cardsLoadError ? "CARD DATA UNAVAILABLE" : "CARD DATA LOADING", "lose");
    return;
  }
  if (limit <= selected.size) {
    toast("NOT ENOUGH BALANCE", "lose");
    return;
  }
  let added = 0;
  while (added < amount && selected.size < limit) {
    const id = randomAvailableCard();
    if (id === null) break;
    selected.add(id);
    selectedPreviewId = id;
    ensureCard(id);
    added += 1;
  }
  if (!added) {
    toast("NO CARTELA AVAILABLE", "lose");
    return;
  }
  onCardSelectionChanged();
  toast(`${added} RANDOM CARTELA${added === 1 ? "" : "S"} PICKED`, "win");
}

let opponentJoinTimeout = null;

function setupPickWaitingState() {
  const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
  if (server && server.status === "countdown") {
    // If room on server is counting down, keep timer running
    return;
  }
  clearInterval(pickTimer);
  pickTimer = null;
  pickEndsAt = 0;
  pickLeft = null;
  if (opponentJoinTimeout) {
    clearTimeout(opponentJoinTimeout);
    opponentJoinTimeout = null;
  }
  const time = $("pick-time");
  const seconds = $("pick-secs");
  const timer = $("pick-timer");
  const banner = $("pick-banner-secs");
  const helper = $("pick-helper");
  if (time) time.textContent = "30";
  if (seconds) seconds.textContent = "Open";
  if (banner) banner.textContent = "Open";
  if (timer) timer.classList.remove("is-urgent");
  if (helper) {
    helper.textContent = selected.size > 0
      ? "Cartela selected! Waiting for other players to join…"
      : "Select your cartela. Countdown begins when players join.";
  }
  updatePickInfo();
}

function scheduleOpponentJoin() {
  if (opponentJoinTimeout) {
    clearTimeout(opponentJoinTimeout);
    opponentJoinTimeout = null;
  }
  // When connected to the multiplayer server, do NOT simulate fake bots or timers!
  // The server coordinates real players, countdown, and number calling.
  if (activeRoomId && typeof LuckyBingoAPI !== "undefined") {
    return;
  }
  opponentJoinTimeout = setTimeout(() => {
    opponentJoinTimeout = null;
    if (!views.pick || !views.pick.classList.contains("is-on")) return;
    if (selected.size === 0 || pickTimer) return;

    // Simulate 2 to 4 opponents joining and taking cards
    const opponentCount = 2 + Math.floor(Math.random() * 3);
    botPlayers = opponentCount;
    for (let i = 0; i < opponentCount * 2; i++) {
      const avail = cardNumbers.filter((id) => !selected.has(id) && !takenByOthers.has(id));
      if (!avail.length) break;
      const pickId = avail[Math.floor(Math.random() * avail.length)];
      takenByOthers.add(pickId);
    }
    paintPicks();
    updatePickInfo();

    // Now opponents have joined: Start the 60-second countdown!
    startPickCountdown(Date.now() + 60 * 1000);
  }, 3500);
}

function onCardSelectionChanged() {
  paintPicks();
  renderCartelaPreview();
  updatePickInfo();

  if (selected.size === 0) {
    if (activeRoomId && typeof LuckyBingoAPI !== "undefined") {
      LuckyBingoAPI.leaveRoom(activeRoomId).catch(() => {});
    }
    if (opponentJoinTimeout) {
      clearTimeout(opponentJoinTimeout);
      opponentJoinTimeout = null;
    }
    const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
    if (!server || server.status !== "countdown") {
      clearInterval(pickTimer);
      pickTimer = null;
      pickEndsAt = 0;
      pickLeft = null;
      setupPickWaitingState();
    }
  } else {
    if (activeRoomId && typeof LuckyBingoAPI !== "undefined") {
      const requestedCards = new Set(selected);
      LuckyBingoAPI.joinRoom(activeRoomId, Array.from(requestedCards)).then((res) => {
        if (!res || res.error) {
          console.warn("[API] joinRoom notice:", res?.error);

          if (res?.requires_contact) {
            selected = new Set();
            paintPicks();
            renderCartelaPreview();
            updatePickInfo();
            syncProfileWithServer();
            toast("SHARE YOUR TELEGRAM CONTACT TO PLAY", "lose");
            return;
          }

          if (res?.error === "Insufficient balance") {
            if (selectedPreviewId && selected.has(selectedPreviewId)) {
              selected.delete(selectedPreviewId);
              selectedPreviewId = selected.size ? [...selected][selected.size - 1] : null;
            } else {
              selected = new Set();
            }
            paintPicks();
            renderCartelaPreview();
            updatePickInfo();
            syncProfileWithServer();
            toast("NOT ENOUGH BALANCE", "lose");
            return;
          }

          if (res?.error === "Game in progress, please wait") {
            selected = new Set();
            paintPicks();
            renderCartelaPreview();
            updatePickInfo();
            syncProfileWithServer();
            toast("GAME IN PROGRESS, PLEASE WAIT", "lose");
            return;
          }

          const isInfraFailure =
            !res ||
            res._status === 404 ||
            res.isNotFound ||
            res.isNetworkError ||
            (typeof res.error === "string" &&
              (res.error.startsWith("HTTP ") ||
                res.error.toLowerCase().includes("not found") ||
                res.error.toLowerCase().includes("network error") ||
                res.error === "API_NOT_FOUND"));

          if (isInfraFailure) {
            // Static host (e.g. Vercel) or server offline fallback:
            // KEEP the selected cards! Do NOT wipe selected! Do NOT toast "HTTP 404"!
            return;
          }

          if (selectedPreviewId && selected.has(selectedPreviewId)) {
            selected.delete(selectedPreviewId);
            selectedPreviewId = selected.size ? [...selected][selected.size - 1] : null;
          } else {
            selected = new Set();
          }
          paintPicks();
          renderCartelaPreview();
          updatePickInfo();
          syncProfileWithServer();
          toast(res.error, "lose");
          return;
        }
        if (typeof res.balance === "number") {
          balance = Number(res.balance);
          renderBalance();
        }
        if (res && res.ok && activeRoomId) {
          serverRoomStates[String(activeRoomId)] = {
            ...(serverRoomStates[String(activeRoomId)] || {}),
            ...res,
          };
          renderPickRoomSummary();
          if (views.lobby && views.lobby.classList.contains("is-on")) {
            renderRooms();
          }
        }
        syncProfileWithServer();
      }).catch((e) => {
        console.warn("[API] joinRoom network notice:", e);
      });
    }

    // When playing offline / standalone without active server room:
    if (!activeRoomId || typeof LuckyBingoAPI === "undefined") {
      if (selected.size >= 2) {
        if (opponentJoinTimeout) {
          clearTimeout(opponentJoinTimeout);
          opponentJoinTimeout = null;
        }
        if (!pickTimer) {
          if (takenByOthers.size === 0) {
            const opponentCount = 3 + Math.floor(Math.random() * 3);
            botPlayers = opponentCount;
            for (let i = 0; i < opponentCount * 2; i++) {
              const avail = cardNumbers.filter((id) => !selected.has(id) && !takenByOthers.has(id));
              if (!avail.length) break;
              const pickId = avail[Math.floor(Math.random() * avail.length)];
              takenByOthers.add(pickId);
            }
            paintPicks();
            updatePickInfo();
          }
          startPickCountdown(Date.now() + 60 * 1000);
        }
      } else {
        if (!pickTimer && !opponentJoinTimeout) {
          const time = $("pick-time");
          if (time) time.textContent = String(pickLeft || 30);
          const helper = $("pick-helper");
          if (helper) helper.textContent = `1 cartela selected! Pick up to ${MAX_PICK} or wait for opponents to join…`;
          scheduleOpponentJoin();
        }
      }
    }
  }
}

function updatePickCountdownDisplay() {
  const seconds = $("pick-secs");
  const time = $("pick-time");
  const timer = $("pick-timer");
  const banner = $("pick-banner-secs");
  const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
  const isCounting = (server && server.status === "countdown") || (pickTimer !== null && pickLeft !== null && pickLeft > 0);
  const label = isCounting && pickLeft !== null ? formatCountdown(pickLeft) : (selected.size > 0 ? "Waiting" : "Open");
  if (seconds) seconds.textContent = label;
  if (time) time.textContent = isCounting && pickLeft !== null ? `${Math.max(0, pickLeft)}` : "30";
  if (banner) banner.textContent = label;
  if (timer) timer.classList.toggle("is-urgent", isCounting && pickLeft !== null && pickLeft <= 10);
  renderPickRoomSummary();
  updateGameWaiting();
}

function startPickCountdown(roomStartsAt = null, roomRoundKey = null) {
  clearInterval(pickTimer);
  pickTimer = null;

  const suppliedStart = Number(roomStartsAt);
  pickEndsAt = Number.isFinite(suppliedStart) && suppliedStart > Date.now()
    ? suppliedStart
    : Date.now() + 30 * 1000;

  const tick = () => {
    pickLeft = Math.max(0, Math.ceil((pickEndsAt - Date.now()) / 1000));
    updatePickCountdownDisplay();
    updatePickInfo();

    if (pickLeft <= 0) {
      clearInterval(pickTimer);
      pickTimer = null;
      pickEndsAt = 0;
      if (selected.size > 0 && !playing) {
        entryCharged = true;
        beginLiveGame(false);
        return;
      }
      if (selected.size === 0 && !playing && activeRoomId) {
        beginLiveGame(true); // Spectator mode: enter to watch live!
        return;
      }
    }
  };

  tick();
  pickTimer = setInterval(tick, 250);
}

function simulateOthersPicking() {
  // Compatibility no-op. Other players and reserved cards are server state.
}

function startGame() {
  // Joining (and charging) is performed atomically by the server when cards are selected.
  // Do not create a second local charge or local call sequence.
  if (!cardsReady || !selected.size) {
    toast("SELECT A CARTELA FIRST", "lose");
    return;
  }
  if (gameWaiting || playing) {
    toast("YOU ARE ALREADY IN THE GAME", "win");
    return;
  }

  const room = activeRoomId ? getLobbyRoom(activeRoomId) : null;
  if (room) {
    const sourceStatus = roomSourceStatus(room);
    if ((sourceStatus === "live" || sourceStatus === "paused") && pickLeft > 0) {
      toast(sourceStatus === "live" ? "ROUND IN PROGRESS" : "ROOM CLOSED", "lose");
      if (activeRoomId && typeof LuckyBingoAPI !== "undefined") {
        LuckyBingoAPI.leaveRoom(activeRoomId).catch(() => {});
      }
      activeRoomId = null;
      showView("lobby");
      renderRooms();
      return;
    }
    const state = roomDisplayState(room);
    if (state.type === "live") {
      toast("ROUND IN PROGRESS", "lose");
      return;
    }
  }

  const cost = stake * selected.size;
  if (cost > balance) {
    toast("NOT ENOUGH BALANCE", "lose");
    showView("lobby");
    return;
  }

  entryCharged = true;
  hideWinnerOverlay();
  hideRoundResult();
  called = [];
  manualMarked = new Set();
  callPool = [];
  claimed = false;
  roundOutcome = null;
  roundWinnerName = "";
  roundWinKind = "";
  roundWinCardId = null;
  setGameWaitingState(true);
  showView("game");
  buildBoard();
  paintBoard();
  setCallBall("—", "—");
  const callCountEl1 = $("call-count");
  if (callCountEl1) callCountEl1.textContent = "0";
  updateRecentCalls();
  updateGameWaiting();

  // Do not enter the live view from a local clock. The next room-state poll
  // will call beginLiveGame only after the server reports status === "live".
  $("game-status").textContent = pickLeft > 0
    ? `Game starts in ${formatCountdown(pickLeft)}`
    : "Waiting for the shared room to start…";
  updateGameSummary();
  toast("YOU'RE IN — WAIT FOR THE COUNTDOWN", "win");
}

function beginLiveGame(isSpectator = false) {
  if (!isSpectator && (!selected.size || !entryCharged)) return;
  clearInterval(pickTimer);
  pickTimer = null;
  // The server owns the room lifecycle. This function is called only after a
  // room-state response reports a shared live round.
  setGameWaitingState(false);
  playing = true;
  claimed = false;
  roundOutcome = null;
  roundWinnerName = "";
  roundWinKind = "";
  roundWinCardId = null;
  hideRoundResult();
  called = [];
  manualMarked = new Set();
  callPool = shuffle(Array.from({ length: 75 }, (_, i) => i + 1));
  showView("game");
  updateGameSummary();

  const bingoBtn = $("bingo-btn");
  if (bingoBtn) {
    if (isSpectator) {
      bingoBtn.disabled = true;
      bingoBtn.classList.remove("is-visible");
      bingoBtn.style.opacity = "0.5";
      bingoBtn.style.pointerEvents = "none";
    } else {
      bingoBtn.disabled = true;
      bingoBtn.style.opacity = "";
      bingoBtn.style.pointerEvents = "";
    }
  }

  const statusEl = $("game-status");
  if (statusEl) {
    if (isSpectator) {
      statusEl.textContent = "ካርቴላ አልመረጡም — የቀጥታ ጨዋታ እይታ (Spectator)";
    } else {
      statusEl.textContent = autoMarkingEnabled
        ? "Game started — marking automatically"
        : "Game started — tap called numbers on your card";
    }
  }

  setCallBall("—", "—");
  const callCountEl2 = $("call-count");
  if (callCountEl2) callCountEl2.textContent = "0";
  updateRecentCalls();
  buildBoard();
  renderMineCards();
  clearInterval(callTimer);
  callTimer = null;
  // In multiplayer rooms, calls are delivered authoritatively by the server via sState.calls
  if (!activeRoomId || typeof LuckyBingoAPI === "undefined") {
    callTimer = setInterval(nextCall, CALL_MS);
  }
}

function hideRoundResult() {
  const result = $("round-result");
  if (!result) return;
  result.hidden = true;
  result.className = "lb-round-result";
  result.replaceChildren();
}

function hideWinnerOverlay() {
  if (winnerPendingTimeout) {
    clearTimeout(winnerPendingTimeout);
    winnerPendingTimeout = null;
  }
  clearInterval(winnerTimer);
  winnerTimer = null;
  if (currentBingoAudio) {
    currentBingoAudio.pause();
    currentBingoAudio.currentTime = 0;
  }
  const overlay = $("winner-overlay");
  if (!overlay) return;
  overlay.hidden = true;
  overlay.className = "lb-winner-overlay";
}

function returnToCardSelection() {
  const roomId = activeRoomId;
  const room = roomId ? getLobbyRoom(roomId) : null;
  hideWinnerOverlay();
  clearInterval(callTimer);
  clearInterval(pickTimer);
  pickTimer = null;
  pickEndsAt = 0;
  pickLeft = null;
  if (opponentJoinTimeout) {
    clearTimeout(opponentJoinTimeout);
    opponentJoinTimeout = null;
  }
  stopRoomUpdates();
  stopRoomStatusUpdates();
  playing = false;
  gameWaiting = false;
  entryCharged = false;
  manualMarked = new Set();
  claimed = false;
  roundOutcome = null;
  roundWinnerName = "";
  roundWinKind = "";
  roundWinCardId = null;
  selected = new Set();
  selectedPreviewId = null;
  takenByOthers = new Set();
  botPlayers = 0;
  hideRoundResult();

  if (!room) {
    activeRoomId = null;
    setGameWaitingState(false);
    showView("lobby");
    renderRooms();
    return;
  }

  // The server advances the room round. Re-join only after the new round is
  // visible, never by mutating localStorage or creating a local lifecycle.
  activeRoomId = String(room.id);
  stake = room.stake;
  botPlayers = 0;
  setGameWaitingState(false);
  showView("pick");
  if ($("pick-stake")) $("pick-stake").textContent = String(stake);
  $("pick-cost").textContent = String(stake);
  renderWinningCards();
  buildCardGrid();
  paintPicks();
  renderCartelaPreview();
  updatePickInfo();
  renderPickRoomSummary();
  setupPickWaitingState();
  renderRooms();
}

function finishActiveRoomRound() {
  // Round lifecycle is owned by the server. Keep this function for callers that
  // finish the local view, but do not mutate the shared room from a browser.
}

function renderWinnerConfetti() {
  const container = $("winner-confetti");
  if (!container) return;
  container.replaceChildren();

  const colors = [
    "#ef4444", "#dc2626", "#f59e0b", "#fbbf24", "#10b981", "#22c55e",
    "#3b82f6", "#6366f1", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316"
  ];
  const count = 48;
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < count; i++) {
    const piece = document.createElement("div");
    piece.className = "lb-confetti-piece";
    const width = 5 + Math.floor(Math.random() * 5);
    const height = 8 + Math.floor(Math.random() * 7);

    let left, top;
    const zone = Math.random();
    if (zone < 0.35) {
      left = Math.random() * 22;
      top = Math.random() * 96;
    } else if (zone < 0.7) {
      left = 78 + Math.random() * 20;
      top = Math.random() * 96;
    } else if (zone < 0.85) {
      left = 15 + Math.random() * 70;
      top = Math.random() * 18;
    } else {
      left = 15 + Math.random() * 70;
      top = 82 + Math.random() * 16;
    }

    const color = colors[Math.floor(Math.random() * colors.length)];
    const rot = Math.floor(Math.random() * 360);
    const delay = (Math.random() * 3).toFixed(2);
    const duration = (2.4 + Math.random() * 2).toFixed(2);

    piece.style.cssText = `
      width: ${width}px;
      height: ${height}px;
      left: ${left}%;
      top: ${top}%;
      background-color: ${color};
      transform: rotate(${rot}deg);
      animation-delay: ${delay}s;
      animation-duration: ${duration}s;
    `;
    fragment.appendChild(piece);
  }
  container.appendChild(fragment);
}

function renderSingleWinnerCard(cardId, hits, kind = "2 መስመር", winningCall = null) {
  const rawCard = ensureCard(cardId);
  const cardObj = rawCard ? { id: rawCard.id, cells: [...rawCard.cells] } : {
    id: cardId,
    cells: [7, 19, 33, 49, 71, 9, 17, 31, 58, 61, 5, 29, "FREE", 54, 62, 6, 20, 36, 52, 64, 2, 18, 43, 55, 75]
  };

  const winIndexes = new Set();
  try {
    const calculatedWins = winningCellIndexes(cardObj, hits, kind);
    if (calculatedWins && calculatedWins.length > 0) {
      calculatedWins.forEach((idx) => winIndexes.add(idx));
    } else {
      [2, 7, 12, 17, 22].forEach((idx) => winIndexes.add(idx)); // Default Column N
    }
  } catch (e) {
    [2, 7, 12, 17, 22].forEach((idx) => winIndexes.add(idx));
  }

  // Find the exact last winning number that completed the win
  let lastCallIndex = -1;
  let maxCallOrder = -1;
  const callsArr = Array.isArray(called) && called.length > 0 ? called : Array.from(hits || []);

  winIndexes.forEach((idx) => {
    if (idx === 12) return; // Free center
    const val = Number(cardObj.cells[idx]);
    if (winningCall !== null && winningCall !== undefined && val === Number(winningCall)) {
      lastCallIndex = idx;
      return;
    }
    const order = callsArr.lastIndexOf(val);
    if (order > maxCallOrder) {
      maxCallOrder = order;
      if (lastCallIndex === -1 || winningCall === null) {
        lastCallIndex = idx;
      }
    }
  });

  if (lastCallIndex === -1) {
    const nonFreeWins = Array.from(winIndexes).filter((i) => i !== 12);
    if (nonFreeWins.length > 0) {
      lastCallIndex = nonFreeWins[nonFreeWins.length - 1];
    }
  }

  const cardBox = document.createElement("div");
  cardBox.className = "wb-winner-card-box";

  cardBox.innerHTML = `
    <div class="wb-winner-card-letters" aria-hidden="true">
      <span class="wb-hdr-b">B</span>
      <span class="wb-hdr-i">I</span>
      <span class="wb-hdr-n">N</span>
      <span class="wb-hdr-g">G</span>
      <span class="wb-hdr-o">O</span>
    </div>
    <div class="wb-winner-card-grid"></div>
    <div class="wb-winner-board-num">Board Number ${cardId}</div>
  `;

  const grid = cardBox.querySelector(".wb-winner-card-grid");

  cardObj.cells.forEach((val, index) => {
    const cell = document.createElement("div");
    cell.className = "wb-winner-cell";
    const isFree = index === 12 || val === "FREE" || val === 0;
    const isWin = winIndexes.has(index);
    const isHit = isWin || isFree || hits.has(val) || hits.has(Number(val));
    const isLastWinningCall = index === lastCallIndex;

    if (isWin) {
      cell.classList.add("is-win-line");
    } else if (isHit) {
      cell.classList.add("is-called-hit");
    }

    if (isLastWinningCall) {
      cell.classList.add("is-last-call-blink");
      cell.classList.add("is-winning-call-blink");
    }

    if (isFree) {
      cell.classList.add("is-free");
      cell.textContent = "*";
    } else {
      cell.textContent = String(val);
    }
    grid.appendChild(cell);
  });

  return cardBox;
}

function showWinnerOverlay(outcome, winnerName, prize = null, cardId = null, kind = "2 መስመር", winningCall = null) {
  if (winnerPendingTimeout) {
    clearTimeout(winnerPendingTimeout);
    winnerPendingTimeout = null;
  }
  const overlay = $("winner-overlay");
  const nameEl = $("winner-overlay-name");
  const container = $("winner-cards-container");
  const seconds = $("winner-overlay-seconds");
  const closeBtn = $("winner-overlay-close-btn");
  if (!overlay) return;

  clearInterval(winnerTimer);
  winnerTimer = null;

  const isMe = outcome === "win";
  const finalName = winnerName || (isMe ? PLAYER_NAME : "Opponent");
  if (nameEl) nameEl.textContent = finalName;

  playBingoVoice();
  renderWinnerConfetti();

  // Extract winning card IDs (support single card or 2 cards)
  let cardIds = [];
  if (Array.isArray(cardId)) {
    cardIds = cardId;
  } else if (typeof cardId === "string" && cardId.includes(",")) {
    cardIds = cardId.split(",").map((s) => s.trim()).filter(Boolean);
  } else if (cardId !== null && cardId !== undefined) {
    cardIds = [cardId];
  } else if (roundWinCardId) {
    cardIds = [roundWinCardId];
  } else {
    cardIds = [169];
  }

  // Support 1, 2, or 3 cartelas
  cardIds = cardIds.slice(0, 3);

  if (container) {
    container.replaceChildren();
    const hitSet = new Set(called);
    cardIds.forEach((id) => {
      const cardEl = renderSingleWinnerCard(id, hitSet, kind, winningCall);
      container.appendChild(cardEl);
    });
  }

  let remaining = 7; // Exactly 7 seconds countdown matching image!
  if (seconds) seconds.textContent = String(remaining);

  const cleanup = () => {
    clearInterval(winnerTimer);
    winnerTimer = null;
    hideWinnerOverlay();
    returnToCardSelection();
  };

  if (closeBtn) {
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      cleanup();
    };
  }

  overlay.onclick = (e) => {
    if (e.target === overlay) {
      cleanup();
    }
  };

  overlay.removeAttribute("hidden");
  overlay.hidden = false;

  winnerTimer = setInterval(() => {
    remaining -= 1;
    if (seconds) seconds.textContent = String(Math.max(0, remaining));
    if (remaining <= 0) {
      cleanup();
    }
  }, 1000);
}


function showRoundResult(outcome, winnerName, kind = "2 መስመር", cardId = null) {
  const result = $("round-result");
  if (!result) return;
  roundOutcome = outcome;
  roundWinnerName = winnerName;
  roundWinKind = kind;
  roundWinCardId = cardId;
  result.className = `lb-round-result is-${outcome}`;
  result.innerHTML = `
    <span class="lb-round-result-burst" aria-hidden="true">✦</span>
    <strong>${outcome === "win" ? "WON" : "ROUND OVER"}</strong>
    <span>${outcome === "win" ? `${winnerName} · ${kind}${cardId ? ` on card #${cardId}` : ""}` : `${winnerName} has won.`}</span>
  `;
  result.hidden = false;
  result.animate(
    [{ opacity: 0, transform: "translateY(-10px) scale(.92)" }, { opacity: 1, transform: "translateY(0) scale(1)" }],
    { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" }
  );
}

function bingoLines() {
  const lines = [];
  for (let row = 0; row < 5; row++) lines.push([0, 1, 2, 3, 4].map((column) => row * 5 + column));
  for (let column = 0; column < 5; column++) lines.push([0, 1, 2, 3, 4].map((row) => row * 5 + column));
  lines.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  lines.push([0, 4, 20, 24]); // 4 Corners (4 ማዕዘን / 4 Corner)
  return lines;
}

function completedBingoLines(card, hit) {
  return bingoLines().filter((indexes) => indexes.every((index) => cellHit(card, index, hit)));
}

function winningCellIndexes(card, hit, kind) {
  if (kind === "FULL HOUSE" || kind === "BLACKOUT") return Array.from({ length: 25 }, (_, index) => index);

  const completed = completedBingoLines(card, hit);
  if (!completed.length) return [];
  if (kind === "4 Corner" || kind === "4 CORNER") {
    const corners = completed.find((l) => l.length === 4);
    if (corners) return [...corners];
  }
  const target = Math.max(2, Number.parseInt(String(kind), 10) || 2);
  const indexes = new Set();
  completed
    .slice(0, target)
    .forEach((line) => line.forEach((index) => indexes.add(index)));
  return [...indexes];
}

function markLoserCards() {
  const wrap = $("mine-cards");
  if (!wrap) return;
  wrap.classList.add("has-loser-cards");
  wrap.querySelectorAll(".lb-card").forEach((card) => card.classList.add("is-loser"));
}

function highlightWinningCard(cardId, kind) {
  const wrap = $("mine-cards");
  const card = wrap?.querySelector(`[data-id="${cardId}"]`);
  if (!card) return;
  card.classList.add("is-winner");
  const hit = new Set(called);
  const definition = ensureCard(cardId);
  const indexes = definition ? winningCellIndexes(definition, hit, kind) : [];

  let lastCallIndex = -1;
  let maxCallOrder = -1;
  if (definition) {
    indexes.forEach((idx) => {
      if (idx === 12) return;
      const val = Number(definition.cells[idx]);
      const order = called.lastIndexOf(val);
      if (order > maxCallOrder) {
        maxCallOrder = order;
        lastCallIndex = idx;
      }
    });
    if (lastCallIndex === -1) {
      const winArr = indexes.filter((i) => i !== 12);
      if (winArr.length > 0) lastCallIndex = winArr[winArr.length - 1];
    }
  }

  [...card.querySelectorAll(".lb-cell")].forEach((cell, index) => {
    const isWin = indexes.includes(index);
    cell.classList.toggle("is-win", isWin);
    if (index === lastCallIndex) {
      cell.classList.add("is-last-call-blink");
    } else {
      cell.classList.remove("is-last-call-blink");
    }
  });
}

function buildBoard() {
  const hBoard = $("h-board") || $("board");
  if (hBoard) {
    hBoard.replaceChildren();
    LETTERS.forEach((letter, colIndex) => {
      const hdr = document.createElement("div");
      hdr.className = "lb-h-letter";
      hdr.dataset.letter = letter;
      hdr.textContent = letter;
      hBoard.appendChild(hdr);

      const [start, end] = COL_RANGES[colIndex];
      for (let n = start; n <= end; n++) {
        const d = document.createElement("button");
        d.type = "button";
        d.className = "lb-dot lb-h-dot";
        d.dataset.n = String(n);
        d.dataset.letter = letter;
        d.textContent = String(n);
        d.addEventListener("click", () => onBoardNumberClick(n));
        hBoard.appendChild(d);
      }
    });
  }

  const vBoard = $("v-board");
  if (vBoard) {
    vBoard.replaceChildren();
    LETTERS.forEach((letter, colIndex) => {
      const col = document.createElement("div");
      col.className = "lb-v-col";
      col.dataset.letter = letter;

      const hdr = document.createElement("div");
      hdr.className = "lb-v-hdr";
      hdr.innerHTML = `<span class="lb-v-letter">${letter}</span><div class="lb-v-bar"></div>`;
      col.appendChild(hdr);

      const cellsWrap = document.createElement("div");
      cellsWrap.className = "lb-v-cells";

      const [start, end] = COL_RANGES[colIndex];
      for (let n = start; n <= end; n++) {
        const d = document.createElement("button");
        d.type = "button";
        d.className = "lb-dot lb-v-dot";
        d.dataset.n = String(n);
        d.dataset.letter = letter;
        d.textContent = String(n);
        d.addEventListener("click", () => onBoardNumberClick(n));
        cellsWrap.appendChild(d);
      }

      col.appendChild(cellsWrap);
      vBoard.appendChild(col);
    });
  }
}

function onBoardNumberClick(n) {
  if (claimed || !playing) return;

  if (!called.includes(n)) {
    return;
  }

  const wasMarked = manualMarked.has(n);
  if (wasMarked) {
    manualMarked.delete(n);
  } else {
    manualMarked.add(n);
  }

  paintBoard();
  renderMineCards();
  const ready = updateBingoButton();
  $("game-status").textContent = ready && !claimed
    ? "You have BINGO — claim now!"
    : `${wasMarked ? "Unmarked" : "Marked"} ${letterFor(n)}-${n}`;

  // Automatically declare Bingo if any card completed!
  if (playerHasBingo(true) && !claimed && playing) {
    claimBingo();
  }
}

function paintBoard() {
  const set = new Set(called);
  const hits = activeHitSet();
  const currentCall = called.length ? called[called.length - 1] : null;

  document.querySelectorAll(".lb-dot").forEach((el) => {
    if (el.dataset.n) {
      const n = Number(el.dataset.n);
      const isCalled = set.has(n);
      const isHit = hits.has(n) || (autoMarkingEnabled && isCalled);
      const isCurrent = (n === currentCall);

      el.classList.toggle("is-called", isCalled && !isHit);
      el.classList.toggle("is-on", isCalled && !isHit);
      el.classList.toggle("is-hit", isHit);
      el.classList.toggle("is-current-call", isCurrent && !isHit);
    }
  });
}

let activeMineCardIndex = 0;

let lastKnownRoundWinnerCount = 0;
let lastKnownRoundWinnerRoundId = null;

function getNearWinNumbers(card, hit) {
  const near = new Set();
  if (!card || !Array.isArray(card.cells)) return near;
  for (const val of card.cells) {
    if (val === "FREE" || hit.has(val)) continue;
    const testHit = new Set(hit);
    testHit.add(val);
    if (bestWinKind(card, testHit)) {
      near.add(val);
    }
  }
  return near;
}

function renderMineCards() {
  const wrap = $("mine-cards");
  const emptyFrame = $("empty-cartela-frame");
  const emptyNotice = $("empty-cartela-notice");
  const bingoBtn = $("bingo-btn");
  if (!wrap) return;

  const hit = activeHitSet();
  const calledSet = new Set(called);
  const cardList = [...selected];

  if (!cardList.length) {
    wrap.style.display = "none";
    wrap.classList.add("is-hidden");
    wrap.hidden = true;
    wrap.setAttribute("hidden", "hidden");
    wrap.replaceChildren();
    if (emptyFrame) {
      emptyFrame.style.display = "flex";
      emptyFrame.classList.remove("is-hidden");
      emptyFrame.hidden = false;
      emptyFrame.removeAttribute("hidden");
    }
    if (emptyNotice) {
      emptyNotice.removeAttribute("hidden");
      emptyNotice.hidden = false;
      emptyNotice.style.display = "flex";
      const titleEl = emptyNotice.querySelector(".lb-empty-notice-title");
      const descEl = emptyNotice.querySelector(".lb-empty-notice-desc");
      const pickBtn = $("empty-pick-action-btn");
      if (titleEl) titleEl.textContent = "ካርቴላ አልመረጡም!";
      if (descEl) descEl.textContent = "ጨዋታው በሂደት ላይ ስለሆነ በቀጥታ እየተመለከቱ ነው። ይህ ዙር ሲጠናቀቅ አዲስ ካርቴላ መምረጥ ይችላሉ።";
      if (pickBtn) {
        pickBtn.textContent = "👁️ የቀጥታ እይታ (Spectator)";
        pickBtn.disabled = true;
        pickBtn.style.opacity = "0.85";
      }
    }
    if (bingoBtn) {
      bingoBtn.classList.remove("is-visible");
      bingoBtn.disabled = true;
    }
    return;
  }

  if (emptyFrame) {
    emptyFrame.style.display = "none";
    emptyFrame.classList.add("is-hidden");
    emptyFrame.hidden = true;
    emptyFrame.setAttribute("hidden", "hidden");
  }
  if (emptyNotice) {
    emptyNotice.setAttribute("hidden", "hidden");
    emptyNotice.hidden = true;
    emptyNotice.style.display = "none";
  }
  if (bingoBtn) {
    bingoBtn.classList.add("is-visible");
  }

  const isMulti = cardList.length > 4;
  const gameView = $("view-game");
  if (gameView) {
    gameView.classList.toggle("has-many-cards-layout", isMulti);
    gameView.classList.toggle("is-standard-layout", !isMulti);
  }
  const arena = $("game-arena");
  if (arena) {
    arena.classList.toggle("has-many-cards-layout", isMulti);
    arena.classList.toggle("is-standard-layout", !isMulti);
  }

  if (isMulti) {
    const vBoard = $("v-board");
    if (vBoard && vBoard.children.length === 0) {
      buildBoard();
    }
  }

  wrap.style.display = isMulti ? "flex" : "grid";
  wrap.classList.remove("is-hidden");
  wrap.hidden = false;
  wrap.removeAttribute("hidden");

  wrap.className = "lb-mine-cards-grid";
  if (!isMulti) {
    wrap.classList.toggle("has-single-card", cardList.length === 1);
    wrap.classList.toggle("has-two-cards", cardList.length === 2);
    wrap.classList.toggle("has-three-cards", cardList.length === 3);
    wrap.classList.toggle("has-four-cards", cardList.length === 4);
  }

  wrap.replaceChildren(
    ...cardList.map((id) => {
      const card = ensureCard(id);
      if (!card) return null;

      const el = document.createElement("div");
      el.className = "lb-card";
      el.dataset.id = String(id);

      const nearWinNums = autoMarkingEnabled ? getNearWinNumbers(card, hit) : new Set();
      const cardTitleText = isMulti ? `Card ${id}` : `Cartela #${id}`;
      const nearBadge = nearWinNums.size > 0 ? `<span class="lb-near-win-badge">🔥 1 ቀረ!</span>` : "";
      el.innerHTML = `
        <div class="lb-cartela-title">${cardTitleText}${nearBadge}</div>
        <div class="lb-card-header-row" aria-hidden="true">
          <span class="lb-hdr-b">B</span>
          <span class="lb-hdr-i">I</span>
          <span class="lb-hdr-n">N</span>
          <span class="lb-hdr-g">G</span>
          <span class="lb-hdr-o">O</span>
        </div>
        <div class="lb-cells"></div>
      `;

      const cells = el.querySelector(".lb-cells");
      card.cells.forEach((value) => {
        const cell = document.createElement("div");
        cell.className = "lb-cell";
        if (value === "FREE") {
          cell.classList.add("is-free", "is-hit");
          cell.textContent = "★";
        } else {
          const hasHit = hit.has(value);
          cell.textContent = String(value);
          if (hasHit) {
            cell.classList.add("is-hit");
            if (autoMarkingEnabled && value === lastCalledNumber) {
              cell.classList.add("is-calling-blink");
            }
          } else if (nearWinNums.has(value)) {
            cell.classList.add("is-near-win");
          }
          // Per user request:
          // When Auto is OFF: give NO mark or hint at all ("minm milket sayset").
          // Player taps the number themselves, turning it into .is-hit (solid green like the image).
          // When Auto is ON: called numbers are in `hit` (activeHitSet) so they are automatically .is-hit upon arrival,
          // and the currently called number blinks while being called!
          cell.addEventListener("click", () => toggleManualMark(value));
        }
        cells.appendChild(cell);
      });

      return el;
    }).filter(Boolean)
  );

  if (roundOutcome === "lose") markLoserCards();
  if (roundOutcome === "win" && roundWinCardId !== null) highlightWinningCard(roundWinCardId, roundWinKind);
}

function toggleManualMark(value) {
  if (claimed || !playing || value === "FREE") return;

  if (!called.includes(value)) {
    return;
  }

  const wasMarked = manualMarked.has(value);
  if (wasMarked) manualMarked.delete(value);
  else manualMarked.add(value);

  paintBoard();
  renderMineCards();
  const ready = updateBingoButton();
  $("game-status").textContent = ready && !claimed
    ? "You have BINGO — claim now!"
    : `${wasMarked ? "Unmarked" : "Marked"} ${letterFor(value)}-${value}`;

  // Automatically declare Bingo if any card completed!
  if (playerHasBingo(true) && !claimed && playing) {
    claimBingo();
  }
}

function playCallVoice(number, letter) {
  if (!soundEffectsEnabled) return;
  if (!playing || !views.game || !views.game.classList.contains("is-on")) return;
  try {
    if (currentCallAudio) {
      currentCallAudio.pause();
      currentCallAudio.currentTime = 0;
    }
    const voice = getSelectedVoice();
    const l = String(letter).toLowerCase();
    const u = String(letter).toUpperCase();
    const tigregnaHashed = voice === "tigregna" && TIGREGNA_AUDIO_MAP[number] ? TIGREGNA_AUDIO_MAP[number] : null;

    const candidates = [
      `assets/audio/${voice}/${l}${number}.mp3`,
      `assets/audio/${voice}/${u}${number}.mp3`,
      ...(tigregnaHashed ? [`assets/audio/tigregna/${tigregnaHashed}`] : []),
      `assets/audio/${voice}/t${l}${number}.mp3`,
      // Fallback to amharic if current voice misses a file
      `assets/audio/amharic/${l}${number}.mp3`,
      `assets/audio/amharic/${u}${number}.mp3`,
      `assets/audio/${l}${number}.mp3`,
    ];
    let candidateIndex = 0;
    const audio = new Audio();
    audio.preload = "auto";
    audio.onerror = () => {
      candidateIndex++;
      if (candidateIndex < candidates.length) {
        audio.src = candidates[candidateIndex];
        audio.play().catch(() => {});
      }
    };
    audio.src = candidates[0];
    currentCallAudio = audio;
    audio.play().catch(() => {});
  } catch (err) {
    // Graceful ignore
  }
}

let currentBingoAudio = null;
function playBingoVoice() {
  if (!soundEffectsEnabled) return;

  const triggerBingoAudio = () => {
    try {
      if (currentBingoAudio) {
        currentBingoAudio.pause();
        currentBingoAudio.currentTime = 0;
      }
      const voice = getSelectedVoice();
      const candidates = [
        `assets/audio/${voice}/bingo.mp3`,
        `assets/audio/${voice}/BINGO.mp3`,
        "assets/audio/amharic/bingo.mp3",
        "assets/audio/bingo.mp3",
        "assets/audio/bingo.wav",
        "assets/audio/bingo.m4a",
      ];
      let candidateIndex = 0;
      const audio = new Audio();
      audio.preload = "auto";
      audio.onerror = () => {
        candidateIndex++;
        if (candidateIndex < candidates.length) {
          audio.src = candidates[candidateIndex];
          audio.play().catch(() => {});
        }
      };
      audio.src = candidates[0];
      currentBingoAudio = audio;
      audio.play().catch(() => {});
    } catch (err) {
      // Graceful ignore
    }
  };

  // If the winning ball is still being called aloud, let the number finish being spoken!
  if (currentCallAudio && !currentCallAudio.paused && !currentCallAudio.ended && currentCallAudio.currentTime < 2.2) {
    currentCallAudio.onended = () => {
      setTimeout(triggerBingoAudio, 300);
    };
    setTimeout(triggerBingoAudio, 2500); // Failsafe timeout
  } else {
    triggerBingoAudio();
  }
}

let currentNopeAudio = null;
function playNopeVoice() {
  // Voice removed per user request
}

function handleSingleCall(n) {
  if (!playing || !views.game || !views.game.classList.contains("is-on")) return;
  if (called.includes(n)) return;
  called.push(n);
  lastCalledNumber = n;
  clearTimeout(lastCallBlinkTimeout);
  lastCallBlinkTimeout = setTimeout(() => {
    lastCalledNumber = null;
    document.querySelectorAll(".lb-dot.is-current-call").forEach((c) => c.classList.remove("is-current-call"));
    document.querySelectorAll(".lb-cell.is-hint-blink").forEach((c) => c.classList.remove("is-hint-blink"));
    document.querySelectorAll(".lb-cell.is-calling-blink").forEach((c) => c.classList.remove("is-calling-blink"));
  }, 2200);

  if (autoMarkingEnabled) {
    manualMarked.add(n);
  }
  const letter = letterFor(n);
  const ballEl = $("call-ball");
  if (ballEl) {
    ballEl.textContent = String(n);
    ballEl.dataset.letter = letter;
  }
  const ballNumEl = $("call-ball-num");
  if (ballNumEl) ballNumEl.textContent = String(n);
  const callLetterEl = $("call-letter");
  if (callLetterEl) callLetterEl.textContent = letter;
  const callCountEl = $("call-count");
  if (callCountEl) callCountEl.textContent = String(called.length);
  updateRecentCalls();
  updateGameSummary();
  paintBoard();
  renderMineCards();
  playCallVoice(n, letter);

  const ready = updateBingoButton();
  const gameStatusEl = $("game-status");
  if (gameStatusEl) {
    if (ready && !claimed) {
      gameStatusEl.textContent = "BINGO!";
    } else {
      gameStatusEl.textContent = autoMarkingEnabled
        ? "Called " + letter + "-" + n
        : "Called " + letter + "-" + n + " — tap it on the board";
    }
  }

  // Automatically declare Bingo if any card completed!
  if (playerHasBingo(true) && !claimed && playing) {
    claimBingo();
  }
}

function nextCall() {
  if (!playing || !callPool.length) {
    clearInterval(callTimer);
    callTimer = null;
    if (!claimed) {
      playing = false;
      $("game-status").textContent = "No Bingo — round over";
      showRoundResult("lose", "No player");
      markLoserCards();
      toast("NO WINNER", "lose");
      setTimeout(() => {
        returnToCardSelection();
      }, 4000);
    }
    return;
  }
  const n = callPool.pop();
  handleSingleCall(n);

  if (!claimed && called.length >= 26 && Math.random() < 0.055) {
    botWins();
    return;
  }
}

function cellHit(card, index, hit) {
  const value = card.cells[index];
  return value === "FREE" || hit.has(value);
}

function bestWinKind(card, hit) {
  if (!card) return null;

  // 2 lines closed bingo rule
  const completed = completedBingoLines(card, hit);
  if (completed.length < 2) return null;
  return "2 መስመር";
}

function playerHasBingo(useCalled = true) {
  const hit = useCalled ? new Set(called) : activeHitSet();
  for (const id of selected) {
    const card = ensureCard(id);
    if (card && bestWinKind(card, hit)) return true;
  }
  return false;
}

function claimBingo() {
  if (claimed || !playing || !selected.size) return;
  // Always evaluate against called numbers so un-marked cards win automatically
  const hit = new Set(called);
  let kind = null;
  let winCard = null;
  for (const id of selected) {
    const card = ensureCard(id);
    const currentKind = card ? bestWinKind(card, hit) : null;
    if (currentKind) {
      kind = currentKind;
      winCard = id;
      break;
    }
  }
  if (!kind) {
    const manualHit = activeHitSet();
    for (const id of selected) {
      const card = ensureCard(id);
      const currentKind = card ? bestWinKind(card, manualHit) : null;
      if (currentKind) {
        kind = currentKind;
        winCard = id;
        break;
      }
    }
  }
  if (!kind) {
    playNopeVoice();
    toast("FALSE CLAIM", "lose");
    $("bingo-btn").disabled = true;
    return;
  }

  // Ensure all called numbers on this card are marked
  const winDef = ensureCard(winCard);
  if (winDef) {
    winDef.cells.forEach((val) => {
      if (val !== "FREE" && called.includes(val)) {
        manualMarked.add(val);
      }
    });
  }

  claimed = true;
  clearInterval(callTimer);
  callTimer = null;
  playing = false;
  $("bingo-btn").disabled = true;

  const isOnline = Boolean(activeRoomId && typeof LuckyBingoAPI !== "undefined");
  const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
  const serverCards = server ? Number(server.total_cards || 0) : 0;
  const totalCards = Math.max(serverCards, selected.size + takenByOthers.size);
  const win = (server && Number(server.derash) > 0)
    ? Math.round(Number(server.derash))
    : calculateDerash(Math.max(1, totalCards), stake);

  if (!isOnline) {
    balance += win;
    saveBalance();
    renderBalance();
  }
  recordPlayerTransaction({
    type: "win",
    method: "Derash Prize Win",
    amount: win,
    status: "completed",
    details: `${kind} · Card #${winCard}`,
  });
  rememberWinningCard(stake, winCard, PLAYER_NAME, win);
  roundOutcome = "win";
  roundWinnerName = PLAYER_NAME;
  roundWinKind = kind;
  roundWinCardId = winCard;
  const gameStatusEl = $("game-status");
  if (gameStatusEl) {
    gameStatusEl.textContent = `${kind} on card #${winCard} · +${fmt(win)} ETB`;
  }
  renderMineCards();

  if (activeRoomId && winCard && typeof LuckyBingoAPI !== "undefined") {
    LuckyBingoAPI.claimBingo(activeRoomId, winCard).then((res) => {
      syncProfileWithServer();
    }).catch(() => {});
  }

  // Delay winner overlay by 2.8s so the winning ball voice & animation finish first!
  if (winnerPendingTimeout) clearTimeout(winnerPendingTimeout);
  winnerPendingTimeout = setTimeout(() => {
    winnerPendingTimeout = null;
    if (!winnerTimer) {
      showRoundResult("win", PLAYER_NAME, kind, winCard);
      toast(`WON! +${fmt(win)} ETB`, "win");
      showWinnerOverlay("win", PLAYER_NAME, win, winCard, kind, (Array.isArray(called) && called.length) ? called[called.length - 1] : null);
    }
  }, 2800);
}

function botWins() {
  if (activeRoomId) return; // In multiplayer, server determines winner!
  if (claimed || !playing) return;
  claimed = true;
  playing = false;
  clearInterval(callTimer);
  callTimer = null;
  const BOT_WINNER_NAMES = [
    "Abebe T.", "Dawit K.", "Yonas B.", "Bereket F.", "Kidus N.",
    "Henok A.", "Samuel G.", "Daniel M.", "Natnael D.", "Ermias B.",
    "Robel H.", "Binyam Y.", "Solomon K.", "Nahom E.", "Abel D."
  ];
  const winnerName = BOT_WINNER_NAMES[Math.floor(Math.random() * BOT_WINNER_NAMES.length)] || "Dawit K.";
  const botCardId = [...takenByOthers][0] || Math.floor(Math.random() * CARD_COUNT) + 1;
  const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
  const serverCards = server ? Number(server.total_cards || 0) : 0;
  const totalCards = Math.max(serverCards, selected.size + takenByOthers.size);
  const botPrize = (server && Number(server.derash) > 0)
    ? Math.round(Number(server.derash))
    : calculateDerash(Math.max(1, totalCards), stake);
  roundOutcome = "lose";
  roundWinnerName = winnerName;
  roundWinCardId = botCardId;
  const bingoBtn = $("bingo-btn");
  if (bingoBtn) bingoBtn.disabled = true;
  const gameStatusEl = $("game-status");
  if (gameStatusEl) {
    gameStatusEl.textContent = `${winnerName} claimed Bingo!`;
  }
  markLoserCards();
  renderMineCards();

  // Delay winner overlay by 2.8s so the winning ball voice & animation finish first!
  if (winnerPendingTimeout) clearTimeout(winnerPendingTimeout);
  winnerPendingTimeout = setTimeout(() => {
    winnerPendingTimeout = null;
    if (!winnerTimer) {
      showRoundResult("lose", winnerName, "2 መስመር", botCardId);
      toast(`${winnerName} CLAIMED BINGO!`, "lose");
      showWinnerOverlay("lose", winnerName, botPrize, botCardId, "2 መስመር", (Array.isArray(called) && called.length) ? called[called.length - 1] : null);
    }
  }, 2800);
}

function leaveGame() {
  const roomId = activeRoomId;
  hideWinnerOverlay();
  if (roomId && typeof LuckyBingoAPI !== "undefined") {
    LuckyBingoAPI.leaveRoom(roomId).then(() => syncProfileWithServer()).catch(() => {});
  }
  clearInterval(callTimer);
  clearInterval(pickTimer);
  pickEndsAt = 0;
  stopRoomUpdates();
  stopRoomStatusUpdates();
  playing = false;
  gameWaiting = false;
  entryCharged = false;
  manualMarked = new Set();
  activeRoomId = null;
  claimed = false;
  roundOutcome = null;
  roundWinnerName = "";
  roundWinKind = "";
  roundWinCardId = null;
  hideRoundResult();
  selected = new Set();
  selectedPreviewId = null;
  setGameWaitingState(false);
  showView("lobby");
  renderRooms();
}

function updateWalletBalances() {
  const panelBalance = $("panel-balance");
  const withdrawAvailable = $("withdraw-available");
  if (panelBalance) panelBalance.textContent = fmtBal(balance);
  if (withdrawAvailable) withdrawAvailable.textContent = fmtBal(balance);
}

function setWalletTab(tab) {
  const activeTab = tab === "withdraw" ? "withdraw" : "deposit";
  document.querySelectorAll("[data-wallet-tab]").forEach((button) => {
    const active = button.dataset.walletTab === activeTab;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("[data-wallet-view]").forEach((view) => {
    const active = view.dataset.walletView === activeTab;
    view.classList.toggle("is-active", active);
    view.hidden = !active;
  });
  clearWalletFeedback(activeTab);
}

function openWallet(tab = "deposit") {
  const activeTab = tab === "withdraw" ? "withdraw" : "deposit";
  syncProfileWithServer();
  renderBalance();
  updateDepositAccount();
  updateProviderButtons("deposit");
  updateProviderButtons("withdraw");
  setWalletTab(activeTab);
  $("wallet-panel").hidden = false;
  setTimeout(() => document.querySelector(`[data-wallet-tab="${activeTab}"]`)?.focus(), 40);
}

function closeWallet() {
  $("wallet-panel").hidden = true;
}

function clearWalletFeedback(action) {
  const feedback = action === "withdraw" ? $("withdraw-feedback") : $("deposit-feedback");
  if (!feedback) return;
  feedback.hidden = true;
  feedback.textContent = "";
  feedback.classList.remove("is-error");
}

function showWalletFeedback(action, message, isError = false) {
  const feedback = action === "withdraw" ? $("withdraw-feedback") : $("deposit-feedback");
  if (!feedback) return;
  feedback.textContent = message;
  feedback.classList.toggle("is-error", isError);
  feedback.hidden = false;
}

function getDepositPaymentAccount(method) {
  try {
    const adminSettings = JSON.parse(localStorage.getItem(ADMIN_SETTINGS_KEY) || "{}");
    return {
      accountName: adminSettings.depositTelebirrName || "helen",
      accountNumber: adminSettings.depositTelebirrPhone || "0941434534",
    };
  } catch (e) {}

  if (window.LUCKY_BINGO_PAYMENT_METHODS && window.LUCKY_BINGO_PAYMENT_METHODS.Telebirr) {
    const pm = window.LUCKY_BINGO_PAYMENT_METHODS.Telebirr;
    return {
      accountName: pm.account_name || pm.accountName || "helen",
      accountNumber: pm.account_number || pm.accountNumber || "0941434534",
    };
  }

  return PAYMENT_METHODS.Telebirr || { accountName: "helen", accountNumber: "0941434534" };
}

function updateDepositAccount() {
  const method = walletState.deposit;
  const account = getDepositPaymentAccount(method);
  const methodLabel = $("deposit-selected-method");
  const accountName = $("deposit-account-name");
  const accountNumber = $("deposit-account-number");
  if (methodLabel) methodLabel.textContent = method;
  if (accountName) accountName.textContent = account.accountName;
  if (accountNumber) accountNumber.textContent = account.accountNumber;
}

function updateProviderButtons(action) {
  document.querySelectorAll(`[data-provider-action="${action}"]`).forEach((button) => {
    const selectedMethod = walletState[action];
    const active = button.dataset.method === selectedMethod;
    button.classList.toggle("is-selected", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function selectWalletMethod(action, method) {
  if (!walletState[action] || !PAYMENT_METHODS[method]) return;
  walletState[action] = method;
  updateProviderButtons(action);
  clearWalletFeedback(action);
  if (action === "deposit") updateDepositAccount();
  const actionLabel = action === "deposit" ? "Deposit" : "Withdraw";
  toast(`${actionLabel}: ${method} selected`, "win");
}

function normaliseWalletAmount(value) {
  const amount = Math.floor(Number(value));
  return Number.isFinite(amount) ? amount : 0;
}

function makeTransactionId() {
  return `TX-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 90)}`;
}

function getActivePlayerProfile() {
  try {
    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    if (tgUser) {
      const name = `${tgUser.first_name || ""} ${tgUser.last_name || ""}`.trim() || (tgUser.username ? `@${tgUser.username}` : `Player ${tgUser.id}`);
      return {
        id: `TG-${tgUser.id}`,
        name: name,
        username: tgUser.username ? `@${tgUser.username}` : "",
      };
    }
  } catch (e) {}

  if (Array.isArray(window.LUCKY_BINGO_PLAYERS) && window.LUCKY_BINGO_PLAYERS.length) {
    const p = window.LUCKY_BINGO_PLAYERS[0];
    return { id: p.id, name: p.name, username: p.username || "" };
  }

  return { id: PLAYER_ID, name: PLAYER_NAME, username: "" };
}

function saveWalletRequest(request) {
  const profile = getActivePlayerProfile();
  const mUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMobileUser) ? LuckyBingoAPI.getMobileUser() : null;
  const tgUser = (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getTelegramUser) ? LuckyBingoAPI.getTelegramUser() : null;
  const user = mUser || tgUser;
  const transaction = {
    id: makeTransactionId(),
    playerId: profile.id,
    player: profile.name,
    phone: request.phone || (user ? (user.phone || user.username || "") : ""),
    user_id: user ? (user.id || "") : "",
    type: request.type,
    method: request.method,
    amount: request.amount,
    requested: "just now",
    status: "pending",
    reference: request.reference || "",
    accountName: request.accountName || "",
    accountNumber: request.accountNumber || "",
    heldFromBalance: Boolean(request.heldFromBalance),
  };

  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_STATE_KEY) || "{}");
    const transactions = Array.isArray(saved.transactions) ? saved.transactions : [];
    saved.transactions = [transaction, ...transactions].slice(0, 100);
    localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(saved));
  } catch (error) {
    // The player request remains confirmed in the UI even if local admin storage is unavailable.
  }

  return transaction;
}

function handleDepositSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget || event.target;
  const amount = normaliseWalletAmount($("deposit-amount").value);
  const reference = $("deposit-reference").value.trim();
  const method = walletState.deposit;
  const account = PAYMENT_METHODS[method] || PAYMENT_METHODS.Telebirr;
  const submitBtn = form ? (form.querySelector("button[type='submit']") || form.querySelector(".lb-wallet-submit")) : null;

  if (amount < 10) {
    showWalletFeedback("deposit", "ዝቅተኛው የዲፖዚት መጠን 10 ብር ነው። (Minimum deposit is 10 ETB)", true);
    toast("MINIMUM 10 ETB", "lose");
    return;
  }
  if (reference.length < 4) {
    showWalletFeedback("deposit", "ትክክለኛ የግብይት ቁጥር ወይም የ SMS መልዕክት ያስገቡ። (Paste a valid transaction reference or SMS)", true);
    toast("REFERENCE REQUIRED", "lose");
    return;
  }

  // Pre-check local wallet requests to immediately block duplicate submissions on same device
  const cleanRef = reference.replace(/\s+/g, " ").toUpperCase();
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_STATE_KEY) || "{}");
    const localTxns = Array.isArray(saved.transactions) ? saved.transactions : [];
    const isLocalDup = localTxns.some((t) => {
      if (t.type === "deposit" && t.reference) {
        return t.reference.trim().replace(/\s+/g, " ").toUpperCase() === cleanRef;
      }
      return false;
    });
    if (isLocalDup) {
      showWalletFeedback("deposit", "ይህ የግብይት ቁጥር ቀደም ሲል ጥቅም ላይ ውሏል! (This transaction reference has already been used)", true);
      toast("ALREADY USED", "lose");
      return;
    }
  } catch (e) {}

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.style.opacity = "0.7";
    submitBtn.style.pointerEvents = "none";
  }
  showWalletFeedback("deposit", "የተላከው የግብይት ቁጥር እየተረጋገጠ ነው... (Verifying...)", false);

  if (typeof LuckyBingoAPI !== "undefined") {
    LuckyBingoAPI.deposit(amount, method, reference, "").then((res) => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.style.opacity = "";
        submitBtn.style.pointerEvents = "";
      }

      if (!res || res.error || res.ok === false) {
        const errorMsg = res?.error || "ይህ የግብይት ቁጥር ቀደም ሲል ጥቅም ላይ ውሏል! (This transaction reference has already been used)";
        showWalletFeedback("deposit", errorMsg, true);
        toast("ALREADY USED", "lose");
        return;
      }

      const txId = res.id || makeTransactionId();
      saveWalletRequest({
        id: txId,
        type: "deposit",
        method,
        amount,
        reference,
        accountName: account.accountName,
        accountNumber: account.accountNumber,
      });

      const bonus = amount >= 100 ? Math.floor(amount * 0.2) : 0;
      showWalletFeedback(
        "deposit",
        `የተቀማጭ ጥያቄ ቁጥር ${txId} ተልኳል። የአስተዳዳሪ ማረጋገጫ ይጠብቃል። (Deposit request ${txId} was sent. Admin approval is required.)`
      );
      if (form && form.reset) form.reset();
      toast("DEPOSIT REQUEST SENT", "win");
      syncProfileWithServer();
    }).catch((err) => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.style.opacity = "";
        submitBtn.style.pointerEvents = "";
      }
      showWalletFeedback("deposit", "የኔትወርክ ስህተት ተከስቷል፣ እባክዎ እንደገና ይሞክሩ።", true);
      toast("NETWORK ERROR", "lose");
    });
  } else {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.style.opacity = "";
      submitBtn.style.pointerEvents = "";
    }
    const transaction = saveWalletRequest({ type: "deposit", method, amount, reference, accountName: account.accountName, accountNumber: account.accountNumber });
    showWalletFeedback(
      "deposit",
      `Deposit request ${transaction.id} was sent via ${method}. Admin approval is required.`
    );
    if (form && form.reset) form.reset();
    toast("DEPOSIT REQUEST SENT", "win");
  }
}

function handleWithdrawSubmit(event) {
  event.preventDefault();
  const amount = normaliseWalletAmount($("withdraw-amount").value);
  const phone = $("withdraw-phone").value.trim();
  const method = walletState.withdraw;

  if (phone.replace(/\D/g, "").length < 9) {
    showWalletFeedback("withdraw", "Enter the registered phone number for this withdrawal.", true);
    toast("PHONE REQUIRED", "lose");
    return;
  }
  if (amount < 50) {
    showWalletFeedback("withdraw", "ዝቅተኛው የማውጣት መጠን 50 ብር ነው። (Minimum withdrawal is 50 ETB)", true);
    toast("MINIMUM 50 ETB", "lose");
    return;
  }
  if (amount > balance) {
    showWalletFeedback("withdraw", `You can withdraw up to ${fmtBal(balance)} ETB from your available balance.`, true);
    toast("LOW BALANCE", "lose");
    return;
  }

  // Deduct from player balance immediately
  balance = Math.max(0, balance - amount);
  saveBalance();
  renderBalance();
  updatePickInfo();

  const transaction = saveWalletRequest({
    type: "withdraw",
    method,
    amount,
    phone,
    heldFromBalance: true,
    deducted: true,
  });

  showWalletFeedback(
    "withdraw",
    `Withdrawal request ${transaction.id} for ${fmt(amount)} ETB was submitted. Amount is reserved until admin approval.`
  );
  event.currentTarget.reset();
  toast("WITHDRAWAL REQUEST SENT", "win");

  if (typeof LuckyBingoAPI !== "undefined") {
    LuckyBingoAPI.withdraw(amount, method, phone).then((res) => {
      if (res && res.error) {
        // If server provided authoritative balance, sync directly; otherwise re-sync from server
        if (res.balance !== undefined && !isNaN(Number(res.balance))) {
          balance = Number(res.balance);
        } else {
          syncProfileWithServer();
        }
        saveBalance();
        renderBalance();
        updatePickInfo();
        showWalletFeedback("withdraw", res.error || "Failed to submit withdrawal", true);
        toast(res.error || "WITHDRAW FAILED", "lose");
      } else if (res && res.balance !== undefined) {
        balance = Number(res.balance);
        saveBalance();
        renderBalance();
        updatePickInfo();
        syncProfileWithServer();
        toast("WITHDRAWAL REQUEST SENT", "win");
      }
    }).catch(() => {});
  }
}

function syncPlayerWalletFromStorage() {
  // localStorage is not an account ledger. Refresh the signed server profile
  // whenever the tab regains focus instead of copying another tab's cache.
  syncProfileWithServer();
}

window.addEventListener("storage", (event) => {
  if (event.key === BALANCE_KEY || event.key === "habesha_balance" || event.key === ADMIN_STATE_KEY) {
    if (typeof window.HabeshaWallet !== "undefined") {
      balance = window.HabeshaWallet.get();
      renderBalance();
      updatePickInfo();
    }
    syncPlayerWalletFromStorage();
  }
});

if (typeof window.HabeshaWallet !== "undefined") {
  window.HabeshaWallet.subscribe((newBal) => {
    balance = newBal;
    renderBalance();
    updatePickInfo();
  });
}

window.addEventListener("focus", syncPlayerWalletFromStorage);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncPlayerWalletFromStorage();
});

function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    return navigator.clipboard.writeText(text);
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.left = "-9999px";
  document.body.appendChild(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } finally {
    area.remove();
  }
  return copied ? Promise.resolve() : Promise.reject(new Error("Copy unavailable"));
}

function copyDepositAccount() {
  const number = $("deposit-account-number").textContent.trim();
  copyText(number)
    .then(() => {
      showWalletFeedback("deposit", `${walletState.deposit} number copied: ${number}`);
      toast("NUMBER COPIED", "win");
    })
    .catch(() => {
      showWalletFeedback("deposit", `Copy failed. Use this number manually: ${number}`, true);
      toast("COPY FAILED", "lose");
    });
}

function bind() {
  $("start-game").addEventListener("click", startGame);
  $("pick-leave-btn")?.addEventListener("click", leaveGame);
  $("pick-refresh-btn")?.addEventListener("click", () => {
    if (activeRoomId && typeof LuckyBingoAPI !== "undefined") {
      LuckyBingoAPI.getRoomState(activeRoomId).then((data) => {
        syncServerRoomState(data);
      }).catch(() => {});
    }
    paintPicks();
    updatePickInfo();
    toast("REFRESHED", "win");
  });
  $("pick-deselect-all")?.addEventListener("click", () => {
    if (selected.size > 0) {
      selected.clear();
      selectedPreviewId = null;
      onCardSelectionChanged();
    }
  });
  document.querySelectorAll("[data-mobile-nav]").forEach((button) => {
    button.addEventListener("click", () => handleMobileNav(button.dataset.mobileNav));
  });
  $("close-mobile-panel")?.addEventListener("click", closeMobilePanel);
  $("mobile-panel")?.addEventListener("click", (event) => {
    if (event.target === $("mobile-panel")) closeMobilePanel();
  });
  $("random-one").addEventListener("click", () => randomPick(1));
  $("random-two").addEventListener("click", () => randomPick(2));
  $("bingo-btn").addEventListener("click", claimBingo);
  $("leave-game").addEventListener("click", leaveGame);
  const autoBtn = $("auto-toggle");
  if (autoBtn) {
    autoBtn.addEventListener("click", handleAutoToggle);
    updateAutoToggleUI();
  }
  const autoToggle = $("auto-mark-toggle");
  if (autoToggle) {
    autoToggle.checked = autoMarkingEnabled;
    autoToggle.addEventListener("change", handleAutoMarkToggle);
  }
  const mobileAutoToggle = $("mobile-auto-mark");
  if (mobileAutoToggle) {
    mobileAutoToggle.checked = autoMarkingEnabled;
    mobileAutoToggle.addEventListener("change", (e) => setAutoMarking(e.target.checked, true));
  }
  updateAutoToggleUI();
  const voiceToggle = $("voice-toggle");
  if (voiceToggle) {
    voiceToggle.addEventListener("click", handleVoiceToggle);
    updateVoiceToggleUI();
  }
  document.querySelectorAll(".lb-voice-select").forEach((el) => {
    el.value = selectedVoice;
  });
  $("lobby-voice-select")?.addEventListener("change", (e) => setVoice(e.target.value, true));
  $("game-voice-select")?.addEventListener("change", (e) => setVoice(e.target.value, true));
  $("balance-trigger").addEventListener("click", () => openWallet("deposit"));
  $("close-wallet").addEventListener("click", closeWallet);
  $("wallet-panel").addEventListener("click", (event) => {
    if (event.target === $("wallet-panel")) closeWallet();
  });
  $("refresh-rooms")?.addEventListener("click", async () => {
    await syncProfileWithServer();
    renderRooms();
    renderBalance();
    toast("REFRESHED", "win");
  });
  document.querySelectorAll("[data-wallet-tab]").forEach((button) => {
    button.addEventListener("click", () => setWalletTab(button.dataset.walletTab));
  });
  document.querySelectorAll("[data-provider-action]").forEach((button) => {
    button.addEventListener("click", () => selectWalletMethod(button.dataset.providerAction, button.dataset.method));
  });
  $("copy-deposit-account").addEventListener("click", copyDepositAccount);
  $("deposit-form").addEventListener("submit", handleDepositSubmit);
  $("withdraw-form").addEventListener("submit", handleWithdrawSubmit);
  $("game-back-btn")?.addEventListener("click", () => {
    returnToCardSelection();
  });
  $("game-leave-btn")?.addEventListener("click", () => {
    leaveGame();
  });
  $("empty-pick-action-btn")?.addEventListener("click", () => {
    const server = activeRoomId ? serverRoomStates[String(activeRoomId)] : null;
    if (server && server.status === "live") {
      toast("ጨዋታው በሂደት ላይ ነው። ይህ ዙር ሲያልቅ ካርቴላ መምረጥ ይችላሉ!", "win");
    } else {
      returnToCardSelection();
    }
  });
  $("game-refresh-btn")?.addEventListener("click", () => {
    syncProfileWithServer();
    renderMineCards();
    paintBoard();
    if (activeRoomId && typeof LuckyBingoAPI !== "undefined") {
      LuckyBingoAPI.getRoomState(activeRoomId).then((data) => {
        if (data) {
          handleServerRoomState(data);
          syncProfileWithServer();
        }
      }).catch(() => {});
    }
    toast("GAME REFRESHED", "win");
  });
  $("game-wallet-trigger")?.addEventListener("click", () => openWallet("deposit"));
  $("low-balance-close-btn")?.addEventListener("click", closeLowBalanceModal);
  $("low-balance-later-btn")?.addEventListener("click", closeLowBalanceModal);
  $("low-balance-deposit-btn")?.addEventListener("click", () => {
    closeLowBalanceModal();
    openWallet("deposit");
  });
  $("low-balance-modal")?.addEventListener("click", (e) => {
    if (e.target === $("low-balance-modal")) closeLowBalanceModal();
  });
  $("game-user-trigger")?.addEventListener("click", () => openMobilePanel("profile"));
  $("lobby-user-chip")?.addEventListener("click", () => {
    const isUserAdmin = checkIsUserAdmin();
    if (isUserAdmin) {
      if (confirm("👑 ወደ Admin Console መግባት ይፈልጋሉ? (Open Admin Console?)")) {
        window.location.href = "admin.html";
        return;
      }
    }
    openMobilePanel("profile");
  });
  $("install-app-btn")?.addEventListener("click", handleInstallClick);
  setupMobileAuthEvents();
  setupSideDrawerEvents();
  updateDepositAccount();
  updateProviderButtons("deposit");
  updateProviderButtons("withdraw");
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("wallet-panel").hidden) closeWallet();
    if (event.key === "Escape" && $("side-drawer")?.classList.contains("is-open")) closeSideDrawer();
  });
}

function startClock() {
  // Kept as a small lifecycle hook for the game shell; the lobby intentionally has no clock.
}

loadCardCatalog();
renderBalance();
updateGameUserInfo();
syncProfileWithServer();
startServerLobbySync();
window.addEventListener("focus", syncProfileWithServer);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    syncProfileWithServer();
  }
});
bind();
updateGameUserInfo();
if (startingBonusAwarded > 0) toast(`STARTING BONUS +${fmt(startingBonusAwarded)} ETB`, "win");
if (window.location.hash === "#game" || window.location.search.includes("view=game")) {
  showView("game");
  if (!called.length) {
    called = [61, 58, 39, 26, 56, 27, 55, 3];
    paintBoard();
    updateRecentCalls();
    setCallBall("B", 3);
    const countEl = $("call-count");
    if (countEl) countEl.textContent = "8";
  }
  const urlParams = new URLSearchParams(window.location.search);
  const demoCards = urlParams.get("demo_cards");
  if (demoCards) {
    selected = new Set(demoCards.split(",").map(Number));
    renderMineCards();
  }
  syncProfileWithServer();
} else if (window.location.hash === "#pick" || window.location.search.includes("view=pick")) {
  showView("pick");
  stake = 10;
  if ($("pick-stake")) $("pick-stake").textContent = String(stake);
  $("pick-cost").textContent = String(stake);
  selected.clear();
  updatePickInfo();
  buildCardGrid();
  paintPicks();
  renderCartelaPreview();
  updatePickInfo();
  renderPickRoomSummary();
} else if (window.location.hash === "#winner" || window.location.search.includes("view=winner")) {
  showView("game");
  showWinnerOverlay("win", "RAS", 3800, 440, "LINE");
} else {
  showView("lobby");
}

function checkUserPhoneGate(onSuccess = null) {
  let user = null;
  try {
    if (typeof LuckyBingoAPI !== "undefined" && typeof LuckyBingoAPI.getActiveUser === "function") {
      user = LuckyBingoAPI.getActiveUser();
    }
    if (!user && typeof LuckyBingoAPI !== "undefined") {
      user = (LuckyBingoAPI.getMobileUser && LuckyBingoAPI.getMobileUser()) || (LuckyBingoAPI.getTelegramUser && LuckyBingoAPI.getTelegramUser()) || null;
    }
  } catch (_) {}

  const rawP = user ? (user.phone || "") : "";
  const cleanP = String(rawP).trim().replace(/[\s\-()]+/g, "");
  const isValid = /^(\+251|251|0)?[79]\d{8}$/.test(cleanP);

  const isUserAdmin = Boolean(
    sessionStorage.getItem("lb_is_admin") === "1" ||
    (user && (user.role === "admin" || user.isAdmin === true))
  );

  if (isValid || isUserAdmin) {
    return true;
  }

  const modal = $("phone-gate-modal");
  if (!modal) return true;

  modal.style.display = "flex";
  modal.hidden = false;
  initPhoneGate();

  const tgBtn = $("btn-tg-share-contact");
  const divider = $("phone-gate-divider");
  const isTg = Boolean(window.Telegram?.WebApp);

  if (isTg && typeof window.Telegram.WebApp.requestContact === "function") {
    if (tgBtn) tgBtn.style.display = "block";
    if (divider) divider.style.display = "flex";

    // Auto-prompt Telegram contact share right when game opens
    try {
      window.Telegram.WebApp.requestContact(function(shared) {
        if (shared) {
          setTimeout(() => {
            if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMe) {
              LuckyBingoAPI.getMe().then((res) => {
                if (res && res.user && res.user.phone) {
                  modal.style.display = "none";
                  modal.hidden = true;
                  if (onSuccess) onSuccess();
                }
              }).catch(() => {});
            }
          }, 1200);
        }
      });
    } catch (_) {}
  } else {
    if (tgBtn) tgBtn.style.display = "none";
    if (divider) divider.style.display = "none";
  }

  window._pendingPhoneGateSuccess = onSuccess;
  const input = $("phone-gate-input");
  if (input) {
    setTimeout(() => input.focus(), 250);
  }
  return false;
}

function initPhoneGate() {
  const closeBtn = $("btn-phone-gate-close");
  if (closeBtn && !closeBtn._bound) {
    closeBtn._bound = true;
    closeBtn.addEventListener("click", () => {
      const modal = $("phone-gate-modal");
      if (modal) {
        modal.style.display = "none";
        modal.hidden = true;
      }
    });
  }

  const tgBtn = $("btn-tg-share-contact");
  if (tgBtn && !tgBtn._bound) {
    tgBtn._bound = true;
    tgBtn.addEventListener("click", () => {
      if (window.Telegram?.WebApp?.requestContact) {
        window.Telegram.WebApp.requestContact(function(shared) {
          if (shared) {
            setTimeout(() => {
              if (typeof LuckyBingoAPI !== "undefined" && LuckyBingoAPI.getMe) {
                LuckyBingoAPI.getMe().then((res) => {
                  if (res && res.user && res.user.phone) {
                    const modal = $("phone-gate-modal");
                    if (modal) {
                      modal.style.display = "none";
                      modal.hidden = true;
                    }
                    toast("ስልክ ቁጥርዎ ተረጋግጧል!", "win");
                    if (window._pendingPhoneGateSuccess) {
                      const cb = window._pendingPhoneGateSuccess;
                      window._pendingPhoneGateSuccess = null;
                      cb();
                    }
                  }
                }).catch(() => {});
              }
            }, 1000);
          }
        });
      }
    });
  }

  const form = $("phone-gate-form");
  if (form && !form._bound) {
    form._bound = true;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = $("phone-gate-input");
      const errEl = $("phone-gate-error");
      const submitBtn = $("phone-gate-submit-btn");
      const val = (input?.value || "").trim();

      let cleaned = val.replace(/[\s\-()]+/g, "");
      if (cleaned.startsWith("+251")) cleaned = "0" + cleaned.slice(4);
      else if (cleaned.startsWith("251")) cleaned = "0" + cleaned.slice(3);
      else if ((cleaned.startsWith("9") || cleaned.startsWith("7")) && cleaned.length === 9) cleaned = "0" + cleaned;

      if (!/^0[79]\d{8}$/.test(cleaned)) {
        if (errEl) {
          errEl.textContent = "እባክዎ ትክክለኛ ስልክ ቁጥር ያስገቡ (ለምሳሌ 0911223344 ወይም 0712345678)";
          errEl.style.display = "block";
        }
        return;
      }
      if (errEl) errEl.style.display = "none";

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "በማረጋገጥ ላይ...";
      }

      try {
        const res = await LuckyBingoAPI.updateUserPhone(cleaned);
        if (res && res.ok) {
          const modal = $("phone-gate-modal");
          if (modal) {
            modal.style.display = "none";
            modal.hidden = true;
          }
          toast("ስልክ ቁጥርዎ ተረጋግጧል!", "win");
          if (typeof renderProfileView === "function") renderProfileView();
          if (window._pendingPhoneGateSuccess) {
            const cb = window._pendingPhoneGateSuccess;
            window._pendingPhoneGateSuccess = null;
            cb();
          }
        } else {
          if (errEl) {
            errEl.textContent = (res && res.error) ? res.error : "ስልክ ቁጥሩን መመዝገብ አልተቻለም።";
            errEl.style.display = "block";
          }
        }
      } catch (err) {
        if (errEl) {
          errEl.textContent = "የኔትወርክ ችግር አጋጥሟል። እባክዎ እንደገና ይሞክሩ።";
          errEl.style.display = "block";
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "✅ አረጋግጥና ጀምር (Confirm & Play)";
        }
      }
    });
  }
}

checkAdminAccess();
applyTheme(currentTheme);
setLanguage(currentLang);
window.addEventListener("DOMContentLoaded", () => {
  checkAdminAccess();
  initBalancePill();
  initPhoneGate();
  setTimeout(() => checkUserPhoneGate(), 600);
  applyTheme(currentTheme);
  setLanguage(currentLang);
});
window.addEventListener("load", checkAdminAccess);
window.addEventListener("beforeunload", () => {
  // Do not mutate server membership during unload. A refresh or second device
  // must not receive a localStorage-driven refund or room deletion.
});
window.addEventListener("storage", (event) => {
  if (event.key === ROOM_CATALOG_KEY) {
    if (views.lobby && views.lobby.classList.contains("is-on")) renderRooms();
  }
});


"use strict";

/**
 * Lucky Bingo API Client
 * Communicates with the bot.py server-side API for synchronized game state.
 * All game state (balance, rooms, game progress) is managed server-side.
 */
const LuckyBingoAPI = (() => {
  // Auto-detect the API base URL
  let _baseUrl = "";

  function getBaseUrl() {
    if (window.location.pathname.startsWith("/mega")) {
      return window.location.origin + "/mega";
    }
    if (window.location.pathname.startsWith("/waliya")) {
      return window.location.origin + "/waliya";
    }
    if (window.location.pathname.startsWith("/bingo")) {
      return window.location.origin + "/bingo";
    }
    try {
      const params = new URLSearchParams(window.location.search);
      const apiParam = params.get("api");
      if (apiParam && !apiParam.includes(":3005")) {
        _baseUrl = apiParam.replace(/\/+$/, "");
        localStorage.setItem("lb_api_url", _baseUrl);
        return _baseUrl;
      }
    } catch (e) {}

    const configuredUrl = window.LUCKY_BINGO_API_URL || localStorage.getItem("lb_api_url");
    if (configuredUrl && !configuredUrl.includes(":3005")) {
      _baseUrl = configuredUrl.replace(/\/+$/, "");
      return _baseUrl;
    }

    return window.location.origin || "";
  }

  function getInitData() {
    try {
      return window.Telegram?.WebApp?.initData || "";
    } catch (e) {
      return "";
    }
  }

  function getTelegramUser() {
    try {
      // 1. Highest priority: URL search params (?u=... or ?user_id=...)
      const params = new URLSearchParams(window.location.search);
      const urlUid = params.get("u") || params.get("user_id") || params.get("tg_user_id");
      if (urlUid && /^\d+$/.test(urlUid)) {
        const u = {
          id: Number(urlUid),
          username: params.get("username") || params.get("uname") || `Player_${urlUid.slice(-4)}`,
          first_name: params.get("name") || params.get("first_name") || "Player",
          phone: params.get("phone") || "",
        };
        localStorage.setItem("lb_tg_user", JSON.stringify(u));
        localStorage.removeItem("lb_device_player_id");
        return u;
      }

      // 2. Real Telegram WebApp user object from Telegram SDK
      const webAppUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
      if (webAppUser?.id) {
        const u = {
          id: Number(webAppUser.id),
          username: webAppUser.username || `Player_${String(webAppUser.id).slice(-4)}`,
          first_name: webAppUser.first_name || "Player",
          phone: webAppUser.phone || "",
        };
        localStorage.setItem("lb_tg_user", JSON.stringify(u));
        localStorage.removeItem("lb_device_player_id");
        return u;
      }

      // 3. Explicit mobile login (phone + password login)
      const rawMobile = localStorage.getItem("lb_mobile_user");
      if (rawMobile) {
        try {
          const parsed = JSON.parse(rawMobile);
          if (parsed && (parsed.id || parsed.phone) && !parsed.isGuest) {
            return parsed;
          }
        } catch (_) {}
      }

      // 4. Cached real telegram user from previous session (only if NOT a guest)
      const cached = localStorage.getItem("lb_tg_user");
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed && parsed.id && !parsed.isGuest && !localStorage.getItem("lb_device_player_id")) {
            return parsed;
          }
        } catch (_) {}
      }

      // 5. Fallback for standalone browser testing outside Telegram (guest only)
      let deviceId = localStorage.getItem("lb_device_player_id");
      if (!deviceId || !/^\d+$/.test(deviceId)) {
        deviceId = String(Math.floor(8000000000 + Math.random() * 1999999999));
        localStorage.setItem("lb_device_player_id", deviceId);
      }
      return {
        id: Number(deviceId),
        username: `Player_${deviceId.slice(-4)}`,
        first_name: "Mega Player",
        isGuest: true,
      };
    } catch (e) {
      return null;
    }
  }

  function getMobileUser() {
    try {
      const raw = localStorage.getItem("lb_mobile_user");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.id || parsed.phone) && !parsed.isGuest) return parsed;
      }
    } catch (e) {}
    return getTelegramUser();
  }

  function logoutMobile() {
    localStorage.removeItem("lb_mobile_user");
    localStorage.removeItem("lb_tg_user");
    localStorage.removeItem("lb_device_player_id");
    localStorage.removeItem("lb_admin_auth");
    localStorage.removeItem("lb_admin_token");
    localStorage.removeItem("lb_admin_user");
    localStorage.removeItem("lb_admin_password");
    sessionStorage.removeItem("lb_admin_auth");
    sessionStorage.removeItem("lb_admin_token");
    sessionStorage.removeItem("lb_admin_user");
    sessionStorage.removeItem("lb_admin_password");
  }

  async function mobileRegister(phone, fullName = "", password = "", avatar = "") {
    const res = await apiRequest("/api/auth/register-mobile", {
      method: "POST",
      body: JSON.stringify({ phone, name: fullName, nickname: fullName, password, avatar }),
    });
    if (res && res.ok && res.user) {
      localStorage.setItem("lb_mobile_user", JSON.stringify(res.user));
      localStorage.setItem("lb_tg_user", JSON.stringify(res.user));
    }
    return res;
  }

  async function mobileLogin(phone, password = "") {
    const res = await apiRequest("/api/auth/login-mobile", {
      method: "POST",
      body: JSON.stringify({ phone, password }),
    });
    if (res && res.ok && res.user) {
      localStorage.setItem("lb_mobile_user", JSON.stringify(res.user));
      localStorage.setItem("lb_tg_user", JSON.stringify(res.user));
    }
    return res;
  }

  async function apiRequest(path, options = {}) {
    const url = getBaseUrl() + path;
    const initData = getInitData();
    const headers = {
      "Content-Type": "application/json",
      "X-Telegram-Init-Data": initData,
      ...options.headers,
    };

    const adminToken = sessionStorage.getItem("lb_admin_token") || localStorage.getItem("lb_admin_token");
    if (adminToken) {
      headers["X-Admin-Token"] = adminToken;
    }
    const adminPwd = sessionStorage.getItem("lb_admin_password") || localStorage.getItem("lb_admin_password");
    if (adminPwd) {
      headers["X-Admin-Password"] = adminPwd;
    }

    const user = getTelegramUser();
    if (user?.id) {
      headers["X-Telegram-User-Id"] = String(user.id);
      headers["X-Mobile-User-Id"] = String(user.id);
      if (user.username || user.phone) {
        headers["X-Telegram-User-Name"] = encodeURIComponent(String(user.username || user.phone));
        headers["X-Mobile-Phone"] = encodeURIComponent(String(user.phone || user.username));
      }
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      if (!response.ok) {
        let errorMsg = response.status === 404 ? "API_NOT_FOUND" : `HTTP ${response.status}`;
        let parsed = null;
        try {
          const text = await response.text();
          parsed = JSON.parse(text);
          if (parsed && parsed.error) errorMsg = String(parsed.error);
        } catch (e) {}
        return {
          error: errorMsg,
          _status: response.status,
          isNotFound: response.status === 404,
          requires_contact: Boolean(parsed && parsed.requires_contact),
        };
      }

      return await response.json();
    } catch (e) {
      console.warn("[API] Request failed:", path, e);
      _baseUrl = "";

      // Self-healing: if fetch failed, check if Vercel has an updated tunnel URL and retry
      if (!options._retried) {
        try {
          const configRes = await fetch("/app-config.js?_t=" + Date.now(), { cache: "no-store" });
          if (configRes.ok) {
            const configText = await configRes.text();
            const match = configText.match(/DEFAULT_BACKEND_URL\s*=\s*["']([^"']+)["']/);
            if (match && match[1]) {
              const freshUrl = match[1].replace(/\/+$/, "");
              _baseUrl = freshUrl;
              window.LUCKY_BINGO_API_URL = freshUrl;
              try { localStorage.setItem("lb_api_url", freshUrl); } catch (_) {}
              return await apiRequest(path, { ...options, _retried: true });
            }
          }
        } catch (_) {}
      }

      return {
        error: "Network error. Please check your connection.",
        isNetworkError: true,
      };
    }
  }

  // =========================================================================
  // PUBLIC API METHODS
  // =========================================================================

  async function getProfile() {
    return apiRequest("/api/me");
  }

  async function getRooms() {
    return apiRequest("/api/rooms");
  }

  async function getRoomState(roomId) {
    let controller = null;
    let signal = undefined;
    if (typeof AbortController !== "undefined") {
      controller = new AbortController();
      setTimeout(() => controller.abort(), 3500);
      signal = controller.signal;
    }
    return apiRequest(`/api/room-state?room_id=${encodeURIComponent(roomId)}`, { signal });
  }

  async function joinRoom(roomId, cardIds) {
    const user = getTelegramUser();
    return apiRequest("/api/join-room", {
      method: "POST",
      body: JSON.stringify({
        room_id: String(roomId),
        card_ids: cardIds,
        user_id: user?.id,
        username: user?.username,
      }),
    });
  }

  async function leaveRoom(roomId) {
    const user = getTelegramUser();
    return apiRequest("/api/leave-room", {
      method: "POST",
      body: JSON.stringify({
        room_id: String(roomId),
        user_id: user?.id,
        username: user?.username,
      }),
    });
  }

  async function claimBingo(roomId, cardId) {
    const user = getTelegramUser();
    return apiRequest("/api/claim-bingo", {
      method: "POST",
      body: JSON.stringify({
        room_id: String(roomId),
        card_id: cardId,
        user_id: user?.id,
        username: user?.username,
      }),
    });
  }

  async function deposit(amount, method, reference, phone) {
    const user = getTelegramUser();
    return apiRequest("/api/deposit", {
      method: "POST",
      body: JSON.stringify({
        amount,
        method,
        reference,
        phone,
        user_id: user?.id ? String(user.id) : undefined,
        username: user?.username || user?.phone || undefined,
      }),
    });
  }

  async function withdraw(amount, method, phone) {
    const user = getTelegramUser();
    return apiRequest("/api/withdraw", {
      method: "POST",
      body: JSON.stringify({
        amount,
        method,
        phone,
        user_id: user?.id ? String(user.id) : undefined,
        username: user?.username || user?.phone || undefined,
      }),
    });
  }

  // =========================================================================
  // POLLING HELPERS
  // =========================================================================

  let _roomPollTimer = null;
  let _roomPollCallback = null;
  let _roomPollId = null;

  function startRoomPoll(roomId, callback, intervalMs = 800) {
    stopRoomPoll();
    _roomPollId = roomId;
    _roomPollCallback = callback;

    async function poll() {
      if (_roomPollId !== roomId) return;
      try {
        const state = await getRoomState(roomId);
        if (_roomPollId === roomId && _roomPollCallback) {
          _roomPollCallback(state);
        }
      } catch (e) {
        console.warn("[API] Room poll callback error:", e);
      }
      if (_roomPollId === roomId) {
        _roomPollTimer = setTimeout(poll, intervalMs);
      }
    }
    poll();
  }

  function stopRoomPoll() {
    _roomPollId = null;
    _roomPollCallback = null;
    if (_roomPollTimer) {
      clearTimeout(_roomPollTimer);
      _roomPollTimer = null;
    }
  }

  let _lobbyPollTimer = null;
  let _lobbyPollCallback = null;

  function startLobbyPoll(callback, intervalMs = 2000) {
    stopLobbyPoll();
    _lobbyPollCallback = callback;

    async function poll() {
      if (!_lobbyPollCallback) return;
      const data = await getRooms();
      if (_lobbyPollCallback) {
        _lobbyPollCallback(data);
      }
      if (_lobbyPollCallback) {
        _lobbyPollTimer = setTimeout(poll, intervalMs);
      }
    }
    poll();
  }

  function stopLobbyPoll() {
    _lobbyPollCallback = null;
    if (_lobbyPollTimer) {
      clearTimeout(_lobbyPollTimer);
      _lobbyPollTimer = null;
    }
  }

  async function adminLogin(username, password) {
    const res = await apiRequest("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    if (res && res.ok && res.token) {
      sessionStorage.setItem("lb_admin_token", res.token);
      sessionStorage.setItem("lb_admin_auth", "true");
      sessionStorage.setItem("lb_admin_user", res.username || username);
      localStorage.setItem("lb_admin_token", res.token);
      localStorage.setItem("lb_admin_auth", "true");
      localStorage.setItem("lb_admin_user", res.username || username);
      localStorage.setItem("lb_admin_password", password);
    }
    return res;
  }

  async function getAdminOverview() {
    return apiRequest("/api/admin/overview");
  }

  async function updateAdminRoom(roomId, action, extra = {}) {
    return apiRequest("/api/admin/room/update", {
      method: "POST",
      body: JSON.stringify({ room_id: String(roomId), action, ...extra }),
    });
  }

  async function updateAdminTransaction(txId, action) {
    return apiRequest("/api/admin/transaction/update", {
      method: "POST",
      body: JSON.stringify({ id: String(txId), action }),
    });
  }

  function getActiveUser() {
    const mobileUser = getMobileUser();
    if (mobileUser && (mobileUser.id || mobileUser.phone)) return mobileUser;
    const tgUser = getTelegramUser();
    if (tgUser && (tgUser.id || tgUser.phone)) return tgUser;
    try {
      const u = JSON.parse(localStorage.getItem("lb_active_user") || "null");
      if (u) return u;
    } catch (_) {}
    return null;
  }

  async function updateAdminUser(userId, updates = {}) {
    return apiRequest("/api/admin/user/update", {
      method: "POST",
      body: JSON.stringify({ user_id: String(userId), ...updates }),
    });
  }

  async function updateUserPhone(phone) {
    const user = getActiveUser();
    const uid = user ? (user.id || "") : "";
    const res = await apiRequest("/api/user/phone", {
      method: "POST",
      body: JSON.stringify({
        user_id: String(uid),
        phone: String(phone).trim(),
        first_name: user?.first_name || "",
        username: user?.username || "",
      }),
    });
    if (res && res.ok && res.phone) {
      if (user) {
        user.phone = res.phone;
        localStorage.setItem("lb_tg_user", JSON.stringify(user));
      }
      try {
        const m = JSON.parse(localStorage.getItem("lb_mobile_user") || "null");
        if (m) {
          m.phone = res.phone;
          localStorage.setItem("lb_mobile_user", JSON.stringify(m));
        }
      } catch (_) {}
    }
    return res;
  }

  async function getSettings() {
    return apiRequest("/api/settings");
  }

  async function updateAdminSettings(settings = {}) {
    return apiRequest("/api/admin/settings/update", {
      method: "POST",
      body: JSON.stringify(settings),
    });
  }

  let _adminPollTimer = null;
  let _adminPollCallback = null;

  function startAdminPoll(callback, intervalMs = 1500) {
    stopAdminPoll();
    _adminPollCallback = callback;

    async function poll() {
      if (!_adminPollCallback) return;
      try {
        let data = await getAdminOverview();
        if (data && (data._status === 401 || (data.error && String(data.error).toLowerCase().includes("unauthorized")))) {
          const adminUser = (sessionStorage.getItem("lb_admin_user") || localStorage.getItem("lb_admin_user") || "admin").replace(/^@/, "").toLowerCase();
          const adminPass = sessionStorage.getItem("lb_admin_password") || localStorage.getItem("lb_admin_password") || "ASD12@12";
          const loginRes = await adminLogin(adminUser, adminPass);
          if (loginRes && loginRes.ok) {
            data = await getAdminOverview();
          }
        }
        if (_adminPollCallback) {
          _adminPollCallback(data);
        }
      } catch (err) {
        console.warn("[AdminPoll] Poll error:", err);
      } finally {
        if (_adminPollCallback) {
          _adminPollTimer = setTimeout(poll, intervalMs);
        }
      }
    }
    poll();
  }

  function stopAdminPoll() {
    _adminPollCallback = null;
    if (_adminPollTimer) {
      clearTimeout(_adminPollTimer);
      _adminPollTimer = null;
    }
  }

  function setBaseUrl(url) {
    _baseUrl = url.replace(/\/+$/, "");
    try {
      localStorage.setItem("lb_api_url", _baseUrl);
    } catch (e) {}
  }

  return {
    getProfile,
    getRooms,
    getRoomState,
    joinRoom,
    leaveRoom,
    claimBingo,
    deposit,
    withdraw,
    startRoomPoll,
    stopRoomPoll,
    startLobbyPoll,
    stopLobbyPoll,
    setBaseUrl,
    getBaseUrl,
    getActiveUser,
    getTelegramUser,
    getInitData,
    adminLogin,
    getAdminOverview,
    updateAdminRoom,
    updateAdminTransaction,
    updateAdminUser,
    updateUserPhone,
    getSettings,
    updateAdminSettings,
    startAdminPoll,
    stopAdminPoll,
    mobileRegister,
    mobileLogin,
    getMobileUser,
    logoutMobile,
  };
})();

(() => {
  const API = String(window.DAYMARK_API_URL || "").replace(/\/$/, "");
  const TOKEN_KEY = "daymark.auth.token";
  const $ = id => document.getElementById(id);
  let token = localStorage.getItem(TOKEN_KEY) || "";
  let timer = null;
  let busy = false;
  let paused = false;
  const message = text => { const el = $("cloudMessage"); if (el) el.textContent = text; };
  const showAuth = (show = true) => { const el = $("cloudAuth"); if (el) el.classList.toggle("hidden", !show); };
  const api = async (path, options = {}) => {
    if (!API) throw new Error("Cloud API is not configured yet. Deploy the backend and add its URL to config.js.");
    const response = await fetch(API + path, {
      ...options,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(options.headers || {}) }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "Cloud request failed.");
    return body;
  };
  const local = key => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };
  const saveLocal = (tasks, categories) => {
    paused = true;
    localStorage.setItem("daymark.tasks.v1", JSON.stringify(tasks));
    localStorage.setItem("daymark.categories.v1", JSON.stringify(categories));
    paused = false;
  };
  const syncNow = async () => {
    if (!token || busy) return;
    busy = true;
    try {
      await api("/api/data", { method: "PUT", body: JSON.stringify({
        tasks: local("daymark.tasks.v1") || [],
        categories: local("daymark.categories.v1") || ["Personal", "Work", "Study"]
      }) });
      const status = $("cloudStatus");
      if (status) status.textContent = "Synced";
    } catch (error) {
      const status = $("cloudStatus");
      if (status) status.textContent = "Sync paused";
      console.error("Daymark sync:", error);
      if ($("cloudMessage")) message(error.message);
    } finally { busy = false; }
  };
  const scheduleSync = () => {
    if (!token || paused) return;
    clearTimeout(timer);
    timer = setTimeout(syncNow, 800);
  };
  const mergeById = (first, second) => {
    const map = new Map();
    [...first, ...second].forEach(item => { if (item && item.id) map.set(item.id, item); });
    return [...map.values()];
  };
  const hydrate = async () => {
    if (!token) return;
    try {
      const remote = await api("/api/data");
      const localTasks = local("daymark.tasks.v1") || [];
      const localCategories = local("daymark.categories.v1") || ["Personal", "Work", "Study"];
      const tasks = remote.exists ? (remote.tasks || []) : localTasks;
      const categories = remote.exists ? (remote.categories || ["Personal", "Work", "Study"]) : localCategories;
      const changed = JSON.stringify(tasks) !== JSON.stringify(localTasks) || JSON.stringify(categories) !== JSON.stringify(localCategories);
      saveLocal(tasks, categories);
      if (!remote.exists) await syncNow();
      if (changed) { location.reload(); return; }
      const status = $("cloudStatus");
      if (status) status.textContent = "Synced";
    } catch (error) {
      console.error("Daymark cloud load:", error);
      const status = $("cloudStatus");
      if (status) status.textContent = "Offline";
      message(error.message + " Your locally saved tasks are still available.");
    }
  };
  const setAccount = email => {
    const label = $("accountButton");
    if (label) label.textContent = email ? "☁ Sign out" : "☁ Sign in";
  };
  const auth = async mode => {
    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;
    if (!email || !password) return message("Enter your email and password.");
    try {
      message(mode === "register" ? "Creating your account…" : "Signing in…");
      const result = await api("/api/auth/" + mode, { method: "POST", body: JSON.stringify({ email, password }) });
      token = result.token;
      localStorage.setItem(TOKEN_KEY, token);
      setAccount(result.user.email);
      const remote = await api("/api/data");
      const localTasks = local("daymark.tasks.v1") || [];
      const localCategories = local("daymark.categories.v1") || ["Personal", "Work", "Study"];
      const previousEmail = localStorage.getItem("daymark.account.email");
      const switchingAccount = previousEmail && previousEmail !== result.user.email;
      const safeLocalTasks = switchingAccount ? [] : localTasks;
      const safeLocalCategories = switchingAccount ? ["Personal", "Work", "Study"] : localCategories;
      const tasks = remote.exists ? (remote.tasks || []) : safeLocalTasks;
      const categories = remote.exists ? (remote.categories || ["Personal", "Work", "Study"]) : safeLocalCategories;
      localStorage.setItem("daymark.account.email", result.user.email);
      saveLocal(tasks, categories);
      await syncNow();
      showAuth(false);
      location.reload();
    } catch (error) { message(error.message); }
  };
  const logout = () => {
    if (!confirm("Sign out of Daymark on this device? Your cloud tasks will remain in your account.")) return;
    token = "";
    localStorage.removeItem(TOKEN_KEY);
    setAccount("");
    showAuth(true);
    message("Signed out. Sign in again to sync your tasks.");
  };
  const originalSetItem = localStorage.setItem.bind(localStorage);
  localStorage.setItem = (key, value) => {
    originalSetItem(key, value);
    if (key === "daymark.tasks.v1" || key === "daymark.categories.v1") scheduleSync();
  };
  window.daymarkCloud = { syncNow, logout, open: () => showAuth(true) };
  document.addEventListener("DOMContentLoaded", () => {
    $("accountButton")?.addEventListener("click", () => token ? logout() : showAuth(true));
    $("authClose")?.addEventListener("click", () => showAuth(false));
    $("loginButton")?.addEventListener("click", () => auth("login"));
    $("registerButton")?.addEventListener("click", () => auth("register"));
    if (!API) {
      setAccount(token ? "Account" : "");
      showAuth(true);
      message("Backend setup is the next step. Your existing local tasks are safe.");
    } else if (token) {
      setAccount("Account");
      showAuth(false);
      hydrate();
      setInterval(hydrate, 30000);
    } else {
      setAccount("");
      showAuth(true);
      message("Sign in or create an account to sync tasks between devices.");
    }
  });
})();
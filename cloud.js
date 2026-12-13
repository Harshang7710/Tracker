(() => {
  const URL = String(window.DAYMARK_SUPABASE_URL || "").replace(/\/$/, "");
  const KEY = String(window.DAYMARK_SUPABASE_PUBLISHABLE_KEY || "");
  const TOKEN_KEY = "daymark.auth.token";
  const EMAIL_KEY = "daymark.account.email";
  const $ = id => document.getElementById(id);
  const defaults = ["Personal", "Work", "Study"];
  const local = key => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };
  let client = null, user = null, timer = null, pollTimer = null, busy = false, paused = false, lastUpdated = "";

  const message = value => { if ($("cloudMessage")) $("cloudMessage").textContent = value; };
  const status = value => { if ($("cloudStatus")) $("cloudStatus").textContent = value; };
  const showAuth = show => { if ($("cloudAuth")) $("cloudAuth").classList.toggle("hidden", !show); };
  const setAccount = email => { if ($("accountButton")) $("accountButton").textContent = email ? "☁ Sign out" : "☁ Sign in"; };
  const localData = () => ({
    tasks: local("daymark.tasks.v1") || [],
    categories: local("daymark.categories.v1") || defaults
  });
  const saveLocal = (tasks, categories) => {
    paused = true;
    localStorage.setItem("daymark.tasks.v1", JSON.stringify(tasks));
    localStorage.setItem("daymark.categories.v1", JSON.stringify(categories));
    paused = false;
  };

  const syncNow = async () => {
    if (!client || !user || busy || paused) return;
    busy = true;
    try {
      const data = localData();
      const { data: saved, error } = await client.from("daymark_data").upsert({
        user_id: user.id, tasks: data.tasks, categories: data.categories,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id" }).select("updated_at").single();
      if (error) throw error;
      lastUpdated = saved?.updated_at || lastUpdated;
      status("Synced");
      message("Your tasks are synced across devices.");
    } catch (error) {
      console.error("Daymark sync:", error);
      status("Sync paused");
      message(error.message || "Sync failed. Your tasks remain saved on this device.");
    } finally { busy = false; }
  };

  const scheduleSync = () => {
    if (!user || paused) return;
    clearTimeout(timer);
    timer = setTimeout(syncNow, 900);
  };

  const loadCloudData = async (initial = false) => {
    if (!client || !user || busy) return;
    busy = true;
    try {
      const { data: remote, error } = await client.from("daymark_data")
        .select("tasks,categories,updated_at").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      if (!remote) {
        busy = false;
        await syncNow();
        return;
      }
      if (initial || (remote.updated_at && remote.updated_at !== lastUpdated)) {
        const current = localData();
        const tasks = Array.isArray(remote.tasks) ? remote.tasks : [];
        const categories = Array.isArray(remote.categories) && remote.categories.length ? remote.categories : defaults;
        const changed = JSON.stringify(current.tasks) !== JSON.stringify(tasks) ||
          JSON.stringify(current.categories) !== JSON.stringify(categories);
        if (changed) {
          paused = true;
          localStorage.setItem("daymark.tasks.v1", JSON.stringify(tasks));
          localStorage.setItem("daymark.categories.v1", JSON.stringify(categories));
          paused = false;
        }
        lastUpdated = remote.updated_at || "";
        status("Synced");
        if (changed && !initial) location.reload();
      }
    } catch (error) {
      console.error("Daymark cloud load:", error);
      status("Offline");
      message((error.message || "Could not load cloud data.") + " Your local tasks are still available.");
    } finally { busy = false; }
  };

  const startSession = async sessionUser => {
    user = sessionUser || null;
    if (!user) {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      localStorage.removeItem(TOKEN_KEY);
      setAccount("");
      status("Not connected");
      showAuth(true);
      message("Sign in or create an account to sync tasks between devices.");
      return;
    }
    if (!pollTimer) pollTimer = setInterval(() => loadCloudData(), 12000);
    localStorage.setItem(TOKEN_KEY, "supabase-session");
    localStorage.setItem(EMAIL_KEY, user.email || "");
    setAccount(user.email || "Account");
    showAuth(false);
    status("Connecting…");
    lastUpdated = "";
    await loadCloudData(true);
  };

  const auth = async mode => {
    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;
    if (!email || !password) return message("Enter your email and password.");
    if (password.length < 8) return message("Use a password with at least 8 characters.");
    try {
      message(mode === "register" ? "Creating your account…" : "Signing in…");
      const result = mode === "register"
        ? await client.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + window.location.pathname } })
        : await client.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (mode === "register" && !result.data.session) {
        message("Account created. Check your email for a confirmation link, then return here to sign in.");
        return;
      }
      if (result.data.user) await startSession(result.data.user);
    } catch (error) { message(error.message || "Account request failed."); }
  };

  const logout = async () => {
    if (!confirm("Sign out of Daymark on this device? Your cloud tasks will remain in your account.")) return;
    const { error } = await client.auth.signOut();
    if (error) { message(error.message); return; }
    user = null;
    localStorage.removeItem(TOKEN_KEY);
    setAccount("");
    status("Not connected");
    showAuth(true);
    message("Signed out. Your cloud tasks remain in your account.");
  };

  const originalSetItem = localStorage.setItem.bind(localStorage);
  localStorage.setItem = (key, value) => {
    originalSetItem(key, value);
    if (key === "daymark.tasks.v1" || key === "daymark.categories.v1") scheduleSync();
  };

  window.daymarkCloud = { syncNow, logout, open: () => showAuth(true) };

  document.addEventListener("DOMContentLoaded", async () => {
    $("accountButton")?.addEventListener("click", () => user ? logout() : showAuth(true));
    $("authClose")?.addEventListener("click", () => showAuth(false));
    $("loginButton")?.addEventListener("click", () => auth("login"));
    $("registerButton")?.addEventListener("click", () => auth("register"));

    if (!URL || !KEY || !window.supabase?.createClient) {
      setAccount("");
      showAuth(true);
      status("Setup needed");
      message("Supabase setup is incomplete. Check the project URL and publishable key.");
      return;
    }
    client = window.supabase.createClient(URL, KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        user = null;
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
        setAccount("");
        status("Not connected");
        showAuth(true);
      } else if (session?.user && !user) {
        setTimeout(() => startSession(session.user), 0);
      }
    });
    const { data, error } = await client.auth.getSession();
    if (error) { message(error.message); showAuth(true); return; }
    if (data.session?.user) {
      await startSession(data.session.user);
    } else {
      setAccount("");
      showAuth(true);
      status("Not connected");
      message("Sign in or create an account to sync tasks between devices.");
    }
  });
})();

(() => {
  const SUPABASE_URL = String(window.DAYMARK_SUPABASE_URL || "").replace(/\/$/, "");
  const KEY = String(window.DAYMARK_SUPABASE_PUBLISHABLE_KEY || "");
  const TOKEN_KEY = "daymark.auth.token", EMAIL_KEY = "daymark.account.email";
  const OWNER_KEY = "daymark.account.owner", defaults = ["Personal", "Work", "Study"];
  const STORE = "daymark.tasks.v1", CATEGORY = "daymark.categories.v1";
  const $ = id => document.getElementById(id);
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };
  const cacheKey = id => "daymark.account.cache." + (id || "guest");
  const dirtyKey = id => "daymark.account.dirty." + id;
  const migrationKey = id => "daymark.account.migrate." + id;
  const baseKey = id => "daymark.account.base." + id;
  const authParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const verificationError = authParams.get("error_description") || hashParams.get("error_description") || authParams.get("error") || hashParams.get("error") || "";
  let verificationReturn = authParams.has("code") || hashParams.has("access_token") || hashParams.get("type")==="signup";
  const redirectUrl = () => new URL(window.location.pathname,window.location.origin).toString();
  let client = null, user = null, timer = null, pollTimer = null, busy = false, paused = false, queued = false, lastUpdated = "", blocked = false;
  const message = value => { if ($("cloudMessage")) $("cloudMessage").textContent = value; };
  const status = value => { if ($("cloudStatus")) $("cloudStatus").textContent = value; };
  const showAuth = show => { if ($("cloudAuth")) $("cloudAuth").classList.toggle("hidden", !show); };
  const setAccount = email => {
    if ($("accountButton")) $("accountButton").textContent = email ? "☁ Sign out" : "☁ Sign in";
    const initial=(email||"S").trim().charAt(0).toUpperCase()||"S";
    if($("profileButton"))$("profileButton").textContent=initial;
    const avatar=$("sidebarProfile")?.querySelector(".profile-avatar");if(avatar)avatar.textContent=initial;
  };
  const localData = () => ({ tasks: read(STORE) || [], categories: read(CATEGORY) || defaults });
  const saveCache = id => { try { localStorage.setItem(cacheKey(id), JSON.stringify(localData())); } catch {} };
  const saveLocal = data => {
    paused = true;
    try {
      localStorage.setItem(STORE, JSON.stringify(Array.isArray(data.tasks) ? data.tasks : []));
      localStorage.setItem(CATEGORY, JSON.stringify(Array.isArray(data.categories) && data.categories.length ? data.categories : defaults));
    } finally { paused = false; }
  };
  const setDirty = value => { if (user) localStorage.setItem(dirtyKey(user.id), value ? "1" : "0"); };
  const isDirty = () => !!user && localStorage.getItem(dirtyKey(user.id)) === "1";
  const conflict = () => {
    blocked = true; status("Sync conflict");
    message("Cloud data changed while this device had unsynced edits. Your local copy is preserved; export a backup before resolving the conflict.");
  };
  const syncNow = async () => {
    if (!client || !user || paused || blocked) return;
    if (busy) { queued = true; return; }
    busy = true; queued = false;
    const target = user, snapshot = localData(), base = lastUpdated;
    try {
      const row = { user_id: target.id, tasks: snapshot.tasks, categories: snapshot.categories, updated_at: new Date().toISOString() };
      let result;
      if (base) result = await client.from("daymark_data").update({ tasks: row.tasks, categories: row.categories, updated_at: row.updated_at }).eq("user_id", target.id).eq("updated_at", base).select("updated_at").maybeSingle();
      else result = await client.from("daymark_data").insert(row).select("updated_at").maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) { conflict(); return; }
      lastUpdated = result.data.updated_at || row.updated_at;
      localStorage.setItem(baseKey(target.id), lastUpdated);
      if (JSON.stringify(snapshot) === JSON.stringify(localData())) { setDirty(false); status("Synced"); message("Your tasks are synced across devices."); }
      else { queued = true; }
    } catch (error) {
      console.error("Daymark sync:", error); status("Sync paused");
      message(error.message || "Sync failed. Your tasks remain saved on this device.");
    } finally {
      busy = false;
      if (queued && !blocked) { queued = false; setTimeout(syncNow, 150); }
    }
  };
  const scheduleSync = () => {
    if (!user || paused || blocked) return;
    setDirty(true); queued = true; clearTimeout(timer); timer = setTimeout(syncNow, 900);
  };
  const loadCloudData = async initial => {
    if (!client || !user || busy || blocked) return;
    busy = true;
    const target = user;
    try {
      const { data: remote, error } = await client.from("daymark_data").select("tasks,categories,updated_at").eq("user_id", target.id).maybeSingle();
      if (error) throw error;
      if (!remote) {
        busy = false;
        if (isDirty()) { await syncNow(); return; }
        const guest = read(cacheKey("guest"));
        if (localStorage.getItem(migrationKey(target.id)) === "1" && guest && Array.isArray(guest.tasks) && guest.tasks.length) {
          if (!confirm("Upload " + guest.tasks.length + " device-only task(s) to " + (target.email || "this account") + "?")) {
            blocked = true; status("Sync paused"); message("Sign-in is active, but device-only tasks were not uploaded.");
            return;
          }
          saveLocal(guest); setDirty(true);
          localStorage.removeItem(migrationKey(target.id));
        }
        await syncNow(); return;
      }
      const base = localStorage.getItem(baseKey(target.id)) || "";
      if (isDirty()) {
        if (base && remote.updated_at !== base) { conflict(); return; }
        busy = false; await syncNow(); return;
      }
      const normalized = { tasks: Array.isArray(remote.tasks) ? remote.tasks : [], categories: Array.isArray(remote.categories) && remote.categories.length ? remote.categories : defaults };
      const changed = JSON.stringify(localData()) !== JSON.stringify(normalized);
      if (changed) saveLocal(normalized);
      lastUpdated = remote.updated_at || "";
      localStorage.setItem(baseKey(target.id), lastUpdated);
      setDirty(false); status("Synced");
      if (changed) location.reload();
    } catch (error) {
      console.error("Daymark cloud load:", error); status("Offline");
      message((error.message || "Could not load cloud data.") + " Your local tasks are still available.");
    } finally { busy = false; }
  };
  const startSession = async sessionUser => {
    if (!sessionUser) return;
    const previous = localStorage.getItem(OWNER_KEY) || "";
    if (previous !== sessionUser.id) {
      const priorData = localData();
      saveCache(previous || "guest");
      if (!previous && Array.isArray(priorData.tasks) && priorData.tasks.length) localStorage.setItem(migrationKey(sessionUser.id), "1");
      const targetCache = read(cacheKey(sessionUser.id));
      saveLocal(targetCache || { tasks: [], categories: defaults });
      localStorage.setItem(OWNER_KEY, sessionUser.id);
      location.reload();
      return;
    }
    user = sessionUser;
    blocked = false; lastUpdated = localStorage.getItem(baseKey(user.id)) || "";
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => loadCloudData(false), 12000);
    localStorage.setItem(TOKEN_KEY, "supabase-session"); localStorage.setItem(EMAIL_KEY, user.email || "");
    setAccount(user.email || "Account"); showAuth(false); status("Connecting…");
    await loadCloudData(true);
    if(verificationReturn&&sessionUser.email_confirmed_at){message("Email verified. Your account is ready.");history.replaceState({},document.title,window.location.pathname);verificationReturn=false;}
  };
  const auth = async mode => {
    const email = $("authEmail").value.trim(), password = $("authPassword").value;
    if (!email || !password) return message("Enter your email and password.");
    if (password.length < 8) return message("Use a password with at least 8 characters.");
    try {
      message(mode === "register" ? "Creating your account…" : "Signing in…");
      const result = mode === "register" ? await client.auth.signUp({ email, password, options: { emailRedirectTo: redirectUrl() } }) : await client.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (mode === "register" && !result.data.session) { message("Account created. Open the verification email on this device, then sign in. Use Resend verification email if it does not arrive."); return; }
      if (result.data.user) await startSession(result.data.user);
    } catch (error) {
      if(error.code==="email_not_confirmed"||/email not confirmed/i.test(error.message||"")){message("Verify your email before signing in. Use Resend verification email if the message is missing.");return;}
      message(error.message || "Account request failed.");
    }
  };
  const resendVerification = async () => {
    const email=$("authEmail").value.trim();if(!email){message("Enter your email first.");$("authEmail").focus();return;}
    try{message("Requesting a new verification email…");const {error}=await client.auth.resend({type:"signup",email,options:{emailRedirectTo:redirectUrl()}});if(error)throw error;message("Verification email requested. Check your inbox and spam folder.");}
    catch(error){message(error.message||"Could not resend the verification email.");}
  };
  const logout = async () => {
    if (!confirm("Sign out of Daymark on this device? Your cloud tasks will remain in your account.")) return;
    saveCache(user?.id || localStorage.getItem(OWNER_KEY) || "guest");
    const { error } = await client.auth.signOut();
    if (error) { message(error.message); return; }
    user = null; blocked = false; localStorage.removeItem(TOKEN_KEY); setAccount(""); status("Not connected"); showAuth(true);
    message("Signed out. Your cloud tasks remain in your account.");
  };
  const originalSetItem = localStorage.setItem.bind(localStorage);
  localStorage.setItem = (key, value) => {
    originalSetItem(key, value);
    if (key === STORE || key === CATEGORY) scheduleSync();
  };
  window.daymarkCloud = { syncNow, logout, open: () => showAuth(true), getUser: () => user ? {id:user.id,email:user.email||""} : null };
  document.addEventListener("DOMContentLoaded", async () => {
    $("accountButton")?.addEventListener("click", () => user ? logout() : showAuth(true));
    $("authClose")?.addEventListener("click", () => showAuth(false));
    $("loginButton")?.addEventListener("click", () => auth("login"));
    $("registerButton")?.addEventListener("click", () => auth("register"));
    $("resendButton")?.addEventListener("click", resendVerification);
    if (!SUPABASE_URL || !KEY || !window.supabase?.createClient) { setAccount(""); showAuth(true); status("Setup needed"); message("Supabase setup is incomplete. Check the project URL and publishable key."); return; }
    client = window.supabase.createClient(SUPABASE_URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") { user = null; blocked = false; if (pollTimer) clearInterval(pollTimer); pollTimer = null; setAccount(""); status("Not connected"); showAuth(true); }
      else if (session?.user && (!user || user.id !== session.user.id)) setTimeout(() => startSession(session.user), 0);
    });
    if(verificationError){showAuth(true);message("Verification link error: "+verificationError+". Check that the production URL is allowed in Supabase Auth redirect settings, then request a new email.");}
    const { data, error } = await client.auth.getSession();
    if (error) { message(error.message); showAuth(true); return; }
    if (data.session?.user) await startSession(data.session.user);
    else { setAccount(""); showAuth(true); status("Not connected"); if(!verificationError)message("Sign in or create an account to sync tasks between devices."); }
  });
})();
// Connects the app to Supabase. If the database cannot be reached, shows the saved copy in data.json.
(function () {
  const cfg = window.IBP_CONFIG || {};
  const url = String(cfg.url || "").replace(/\/+$/, "");
  const key = String(cfg.key || "");
  const ready = url.startsWith("http") && !key.startsWith("PASTE") && key.length > 0;
  const NAMES = ["countries", "categories", "parties", "entries", "reviews", "flags"];
  const SKEY = "ibp-session";
  let session = null, role = null, offline = false, docs = [], lastLoad = 0;
  const listeners = [];
  try { session = JSON.parse(localStorage.getItem(SKEY)); } catch {}

  function keep(s) {
    session = s;
    try { s ? localStorage.setItem(SKEY, JSON.stringify(s)) : localStorage.removeItem(SKEY); } catch {}
  }
  function fromAuth(j) {
    return { access_token: j.access_token, refresh_token: j.refresh_token, expires: Date.now() + j.expires_in * 1000, uid: j.user.id, email: j.user.email };
  }
  const authCall = (grant, body) => fetch(url + "/auth/v1/token?grant_type=" + grant, {
    method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
  async function refresh() {
    if (!session || session.expires - Date.now() > 60000) return;
    try {
      const r = await authCall("refresh_token", { refresh_token: session.refresh_token });
      if (r.ok) keep(fromAuth(await r.json()));
      else if (r.status === 400 || r.status === 401 || r.status === 403) keep(null);
    } catch {}
  }
  async function rest(path, opts = {}) {
    await refresh();
    const headers = { apikey: key, ...opts.headers };
    if (session) headers.Authorization = "Bearer " + session.access_token;
    const r = await fetch(url + "/rest/v1/" + path, { ...opts, headers, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw Object.assign(new Error("Request failed " + r.status), { code: [400, 401, 403, 409].includes(r.status) ? "invalid_argument" : "unavailable" });
    return r;
  }
  async function readAll() {
    const all = [];
    for (;;) {
      const page = await (await rest("docs?select=collection,id,data&order=collection.asc,id.asc&limit=1000&offset=" + all.length)).json();
      all.push(...page);
      if (page.length < 1000) return all;
    }
  }
  function publish() {
    for (const l of listeners) {
      const rows = docs.filter(d => d.collection === l.name);
      const text = JSON.stringify(rows);
      if (text === l.last) continue;
      l.last = text;
      l.next({ docs: rows.map(d => ({ id: d.id, data: () => d.data })), metadata: { fromCache: false } });
    }
  }
  async function load() {
    try {
      if (!ready) throw new Error("not configured");
      docs = await readAll();
      offline = false;
      banner("");
    } catch {
      try {
        const copy = await (await fetch("data.json", { cache: "no-cache" })).json();
        docs = copy.docs;
        offline = true;
        banner("The live database cannot be reached. You are seeing a saved copy from " + String(copy.saved || "an earlier date").slice(0, 10) + ". Adding and editing are off.");
      } catch {
        banner("No data could be loaded. Try again later.");
        listeners.forEach(l => l.fail && l.fail());
        return;
      }
    }
    lastLoad = Date.now();
    publish();
  }
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; start.then(load); }, 0);
  }

  const db = {
    collection: name => {
      const c = {
        limit: () => c,
        doc: () => ({ id: crypto.randomUUID() }),
        onSnapshot: (next, fail) => { listeners.push({ name, next, fail }); schedule(); }
      };
      return c;
    },
    doc: path => ({
      set: async data => {
        const [collection, id] = path.split("/");
        const review = collection === "reviews";
        await rest("docs" + (review ? "?on_conflict=collection,id" : ""), {
          method: "POST",
          headers: { "Content-Type": "application/json", Prefer: "return=minimal" + (review ? ",resolution=merge-duplicates" : "") },
          body: JSON.stringify({ collection, id, data })
        });
        await load();
      }
    })
  };
  const user = {
    id: async () => (session ? session.uid : null),
    canEdit: async () => role === "reviewer" && !offline,
    can: async () => !!role && !offline
  };
  function saveFile(filename, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const downloads = { save: async ({ filename, data }) => saveFile(filename, data) };

  function el(tag, props, ...kids) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  }
  function banner(text) {
    const b = document.getElementById("banner");
    b.textContent = text;
    b.hidden = !text;
  }
  function account() {
    const box = document.getElementById("account");
    box.replaceChildren();
    if (!ready) return;
    if (session) {
      const backup = el("button", { type: "button", textContent: "Download backup (data.json)" });
      backup.onclick = async () => {
        try { saveFile("data.json", JSON.stringify({ saved: new Date().toISOString(), docs: await readAll() })); }
        catch { alert("The backup could not be made. Try again."); }
      };
      const out = el("button", { type: "button", textContent: "Sign out" });
      out.onclick = () => { keep(null); location.reload(); };
      box.append(el("div", { className: "row" }, el("span", { className: "mute", textContent: session.email + " (" + (role || "no editing rights yet") + ")" }), backup, out));
      return;
    }
    const email = el("input", { type: "email", required: true, autocomplete: "username" });
    const pass = el("input", { type: "password", required: true, autocomplete: "current-password" });
    const note = el("span", { className: "mute", textContent: "Accounts are created by the project owner. Reading needs no account." });
    const form = el("form", {}, el("label", {}, "Email", email), el("label", {}, "Password", pass), el("div", { className: "row" }, el("button", { className: "main", textContent: "Sign in" })), note);
    form.onsubmit = async ev => {
      ev.preventDefault();
      try {
        const r = await authCall("password", { email: email.value.trim(), password: pass.value });
        if (!r.ok) { note.textContent = "Sign-in failed. Check the email and password."; return; }
        keep(fromAuth(await r.json()));
        location.reload();
      } catch { note.textContent = "The sign-in service cannot be reached."; }
    };
    box.append(el("details", {}, el("summary", { textContent: "Editor sign in" }), form));
  }

  const start = (async () => {
    if (ready) {
      await refresh();
      if (session) {
        try {
          const rows = await (await rest("members?select=role&user_id=eq." + encodeURIComponent(session.uid))).json();
          role = rows[0] ? rows[0].role : null;
        } catch {}
      }
    }
    account();
  })();

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && listeners.length && Date.now() - lastLoad > 300000) load();
  });
  window.claude = {
    use: async name => {
      await start;
      return name === "db" ? db : name === "user" ? user : name === "downloads" ? downloads : null;
    }
  };
})();

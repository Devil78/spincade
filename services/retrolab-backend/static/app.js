/* RetroLab OS — Web Companion Client (app.js) */

(() => {
  const appState = {
    ws: null,
    wsConnected: false,
    angle: 0,
    target_angle: 0,
    orientation: "horizontal",
    rotating: false,
    p2_connected: false,
    smart_stay: true,
    theme: "cyber-neon",
    shader_preset: "zfast-crt",
    integer_scaling: true,
    language: "it",
    endstop_horiz: true,
    endstop_vert: false,
    selectedSystem: "all",
    selectedOrientation: "all",
    searchQuery: "",
    systems: [],
    games: [],
    audioMuted: false,
  };

  // --- Utilities ---
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  async function api(path, options = {}) {
    const res = await fetch(path, options);
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(txt || `HTTP ${res.status}`);
    }
    return res.json();
  }

  function sendWS(payload) {
    if (appState.ws && appState.ws.readyState === WebSocket.OPEN) {
      appState.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  // --- Tabs ---
  function initTabs() {
    $$(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        $$(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
        $$(".tab-panel").forEach((p) =>
          p.classList.toggle("active", p.id === `tab-${target}`)
        );
        if (target === "roms") loadGames();
        if (target === "system") loadSystemPanel();
      });
    });
  }

  // --- WebSocket Hub ---
  function connectWS() {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const wsUrl = `${proto}://${location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    appState.ws = ws;

    ws.onopen = () => {
      appState.wsConnected = true;
      $("#ws-badge").className = "status-pill connected";
      $("#ws-status-text").textContent = "Live Sync Attivo";
    };

    ws.onclose = () => {
      appState.wsConnected = false;
      $("#ws-badge").className = "status-pill disconnected";
      $("#ws-status-text").textContent = "Riconnessione...";
      setTimeout(connectWS, 1500);
    };

    ws.onerror = () => {
      ws.close();
    };

    ws.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      switch (msg.type) {
        case "state":
          Object.assign(appState, msg);
          renderDashboardState();
          break;

        case "rotation_progress":
          appState.angle = msg.angle;
          appState.target_angle = msg.target_angle;
          appState.orientation = msg.orientation;
          appState.rotating = true;
          appState.endstop_horiz = msg.angle <= 0.8;
          appState.endstop_vert = msg.angle >= 89.2;
          renderDashboardState();
          break;

        case "rotation_complete":
          appState.angle = msg.angle;
          appState.orientation = msg.orientation;
          appState.rotating = false;
          appState.endstop_horiz = msg.endstop_horiz;
          appState.endstop_vert = msg.endstop_vert;
          renderDashboardState();
          showToast(
            `Rotazione completata: ${msg.orientation === "vertical" ? "Verticale 90°" : "Orizzontale 0°"}`
          );
          break;

        case "theme_changed":
          appState.theme = msg.theme;
          renderThemeSelector();
          $("#kpi-theme").textContent = msg.theme;
          showToast(`Tema SpinCade aggiornato: ${msg.theme}`);
          break;

        case "settings_changed":
          if (msg.settings) {
            if (msg.settings.shader_preset) appState.shader_preset = msg.settings.shader_preset;
            if (msg.settings.language) appState.language = msg.settings.language;
            if (typeof msg.settings.integer_scaling === "boolean") {
              appState.integer_scaling = msg.settings.integer_scaling;
            }
            if (msg.settings.theme) appState.theme = msg.settings.theme;
            renderRetroArchQuickSettings();
            renderThemeSelector();
          }
          break;

        case "update_progress":
          renderUpdateProgress(msg);
          if (msg.status === "completed") {
            showToast(`Pacchetto v${msg.version} scaricato e verificato!`);
          }
          break;

        case "theme_installed":
          showToast(`Tema community installato: ${msg.theme?.name || msg.theme_id}`);
          break;

        case "p2_status":
          appState.p2_connected = msg.p2_connected;
          renderP2Status();
          showToast(
            msg.p2_connected
              ? "DB15 Player 2 COLLEGATO!"
              : "DB15 Player 2 scollegato"
          );
          break;

        case "scrape_progress":
          renderScrapeProgress(msg);
          if (msg.status === "completed") {
            loadGames();
            showToast("Scraping completato! gamelist.xml aggiornato.");
          }
          break;

        case "hardware_inputs":
          renderHardwareInputs(msg.p1_inputs, msg.p2_inputs);
          break;

        case "spinner_update":
          renderSpinner(msg.angle, msg.rpm);
          break;
      }
    };
  }

  // --- Dashboard Rendering ---
  function renderDashboardState() {
    const deg = Number(appState.angle || 0).toFixed(1);
    const isVert = appState.orientation === "vertical";

    $("#kpi-orientation").textContent = isVert ? "VERTICALE" : "ORIZZONTALE";
    $("#kpi-angle").textContent = `Angolo: ${deg}°`;
    $("#kpi-theme").textContent = appState.theme;

    const preview = $("#monitor-preview");
    preview.style.transform = `rotate(${appState.angle}deg)`;
    $("#monitor-deg-text").textContent = `${deg}°`;
    $("#monitor-screen-text").textContent = isVert ? "9:16 TATE" : "16:9 HORIZ";

    const motorBadge = $("#motor-state-badge");
    if (appState.rotating) {
      motorBadge.textContent = "IN ROTAZIONE...";
      motorBadge.className = "badge busy";
    } else {
      motorBadge.textContent = "FERMO";
      motorBadge.className = "badge ok";
    }

    $("#btn-rotate-horiz").disabled = appState.rotating;
    $("#btn-rotate-vert").disabled = appState.rotating;

    $("#toggle-smart-stay").checked = Boolean(appState.smart_stay);

    // Hall endstops (Dashboard + Hardware tab)
    $("#dash-hall-horiz").classList.toggle("on", Boolean(appState.endstop_horiz));
    $("#dash-hall-vert").classList.toggle("on", Boolean(appState.endstop_vert));
    $("#hw-hall-horiz").classList.toggle("on", Boolean(appState.endstop_horiz));
    $("#hw-hall-vert").classList.toggle("on", Boolean(appState.endstop_vert));

    renderThemeSelector();
    renderRetroArchQuickSettings();
    renderP2Status();
  }

  function renderRetroArchQuickSettings() {
    const shaderEl = $("#select-shader");
    const langEl = $("#select-language");
    const intEl = $("#toggle-integer-scaling");
    if (shaderEl && appState.shader_preset) shaderEl.value = appState.shader_preset;
    if (langEl && appState.language) langEl.value = appState.language;
    if (intEl) intEl.checked = Boolean(appState.integer_scaling);
  }

  function renderUpdateProgress(msg) {
    const wrap = $("#update-progress-wrap");
    if (!wrap) return;
    wrap.style.display = "block";
    const pct = Math.max(0, Math.min(100, Number(msg.percent || 0)));
    $("#update-bar").style.width = `${pct}%`;
    $("#update-percent").textContent = `${pct}%`;
    $("#update-stage").textContent = msg.stage || "Download...";
    const dlBtn = $("#btn-download-update");
    if (dlBtn) dlBtn.disabled = msg.status === "downloading" || msg.status === "verifying";
  }

  function renderThemeSelector() {
    $$(".theme-option").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.theme === appState.theme);
    });
  }

  function renderP2Status() {
    const on = Boolean(appState.p2_connected);
    $("#kpi-p2").textContent = on ? "COLLEGATO" : "SCOLLEGATO";
    $("#kpi-p2").style.color = on ? "#34d399" : "#94a3b8";

    const badge = $("#hw-p2-badge");
    badge.textContent = on ? "COLLEGATO" : "SCOLLEGATO";
    badge.className = on ? "badge ok" : "badge idle";

    $("#p2-mini-controls").classList.toggle("disabled", !on);
  }

  function renderScrapeProgress(msg) {
    const pct = Math.max(0, Math.min(100, Number(msg.percent || 0)));
    $("#scrape-bar").style.width = `${pct}%`;
    $("#scrape-percent").textContent = `${pct}%`;
    const box = Number(msg.found_boxarts || 0);
    const snap = Number(msg.found_snaps || 0);
    const src = msg.source ? ` [${msg.source}]` : "";
    const stats = box || snap ? ` • 🖼️ ${box} boxart, 📸 ${snap} snap` : "";
    $("#scrape-current").textContent =
      msg.status === "running"
        ? `Scraping${src}: ${msg.current_game}...${stats}`
        : `${msg.current_game || "Completato"}${src}`;
    $("#btn-start-scrape").disabled = msg.status === "running";
  }

  function renderHardwareInputs(p1, p2) {
    if (p1) {
      Object.entries(p1).forEach(([ctrl, pressed]) => {
        const el = document.querySelector(`[data-p="1"][data-ctrl="${ctrl}"]`);
        if (el) el.classList.toggle("pressed", Boolean(pressed));
      });
    }
    if (p2) {
      Object.entries(p2).forEach(([ctrl, pressed]) => {
        const el = document.querySelector(`[data-p="2"][data-ctrl="${ctrl}"]`);
        if (el) el.classList.toggle("pressed", Boolean(pressed));
      });
    }
  }

  function renderSpinner(angle, rpm) {
    $("#spinner-dial").style.transform = `rotate(${angle}deg)`;
    $("#spinner-deg").textContent = `${Number(angle).toFixed(1)}°`;
    $("#spinner-rpm").textContent = `${Number(rpm).toFixed(1)} RPM`;
  }

  // --- Telemetry Poll ---
  async function refreshTelemetry() {
    try {
      const data = await api("/api/v1/state");
      const tel = data.hardware?.telemetry;
      if (tel) {
        $("#kpi-temp").textContent = `${tel.cpu_temp_c.toFixed(1)}°C`;
        $("#kpi-cpu").textContent = `Carico: ${tel.cpu_usage_pct.toFixed(0)}% • ${tel.voltage_v}V`;
        $("#driver-badge").textContent =
          data.hardware.driver_mode === "mock" ? "MOCK PI 5" : "PI 5 REALE";
      }
      $("#kpi-clients").textContent = `Client WS: ${data.ws_clients ?? 1}`;
      if (data.hardware?.spinner) {
        renderSpinner(data.hardware.spinner.angle, data.hardware.spinner.rpm);
      }
    } catch {
      // ignora errori transitori
    }
  }

  // --- Dashboard Controls ---
  function initDashboardControls() {
    $("#btn-rotate-horiz").addEventListener("click", () => {
      if (!sendWS({ type: "rotate", target_angle: 0 })) {
        api("/api/v1/motor/rotate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target_angle: 0 }),
        });
      }
    });

    $("#btn-rotate-vert").addEventListener("click", () => {
      if (!sendWS({ type: "rotate", target_angle: 90 })) {
        api("/api/v1/motor/rotate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target_angle: 90 }),
        });
      }
    });

    $("#toggle-smart-stay").addEventListener("change", (e) => {
      const enabled = e.target.checked;
      if (!sendWS({ type: "set_smart_stay", enabled })) {
        api("/api/v1/settings/smart-stay", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled }),
        });
      }
      showToast(`Smart Stay: ${enabled ? "ATTIVO" : "DISATTIVATO"}`);
    });

    $$(".theme-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        const theme = btn.dataset.theme;
        if (!sendWS({ type: "set_theme", theme })) {
          api("/api/v1/settings/theme", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ theme }),
          });
        }
      });
    });
  }

  // --- ROM & Scraper ---
  async function loadSystems() {
    const data = await api("/api/v1/systems");
    appState.systems = data.systems || [];
    const container = $("#system-pills");
    const total = appState.systems.reduce((sum, s) => sum + s.game_count, 0);

    const pills = [
      { id: "all", label: `Tutti (${total})` },
      ...appState.systems.map((s) => ({
        id: s.id,
        label: `${s.short} (${s.game_count})`,
      })),
    ];

    container.innerHTML = pills
      .map(
        (p) =>
          `<button class="sys-pill ${appState.selectedSystem === p.id ? "active" : ""}" data-sys="${p.id}">${p.label}</button>`
      )
      .join("");

    $$(".sys-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        appState.selectedSystem = btn.dataset.sys;
        $("#btn-export-xml").href = `/api/v1/games/${appState.selectedSystem}/gamelist.xml`;
        $$(".sys-pill").forEach((b) =>
          b.classList.toggle("active", b.dataset.sys === appState.selectedSystem)
        );
        loadGames();
      });
    });
  }

  async function loadGames() {
    const params = new URLSearchParams();
    if (appState.selectedSystem !== "all") params.set("system", appState.selectedSystem);
    if (appState.selectedOrientation !== "all")
      params.set("orientation", appState.selectedOrientation);
    if (appState.searchQuery) params.set("q", appState.searchQuery);

    const data = await api(`/api/v1/games?${params.toString()}`);
    appState.games = data.games || [];
    $("#games-count").textContent = appState.games.length;

    const tbody = $("#games-tbody");
    tbody.innerHTML = appState.games
      .map((g) => {
        const effVert = g.effective_orientation === "vertical";
        const badges = [
          `<span class="badge ${effVert ? "vert" : "horiz"}">${effVert ? "TATE 90°" : "HORIZ"}</span>`,
          g.spinner_supported ? `<span class="badge ok">SPINNER</span>` : "",
          g.scraped
            ? `<span class="badge idle" title="${escapeHtml(g.scrape_source || "Scraped")}">SCRAPED</span>`
            : `<span class="badge busy">NUOVO</span>`,
        ].join(" ");

        const thumbSrc = g.boxart_url || g.snap_url || "";
        const thumbHtml = thumbSrc
          ? `<img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(g.title)}" class="game-thumb" loading="lazy" onerror="this.style.display='none'" />`
          : `<div class="game-thumb-placeholder">🎮</div>`;

        return `
          <tr data-id="${g.id}">
            <td>
              <button class="fav-btn ${g.favorite ? "active" : ""}" data-action="fav" title="Preferito">★</button>
            </td>
            <td class="game-title-cell">
              <div class="game-title-wrap">
                ${thumbHtml}
                <div>
                  <strong>${escapeHtml(g.title)}</strong>
                  <small>${escapeHtml(g.filename)} • ${escapeHtml(g.developer)} (${g.year})</small>
                </div>
              </div>
            </td>
            <td><code>${escapeHtml(g.system.toUpperCase())}</code></td>
            <td>
              <select class="input-select" data-action="orientation">
                <option value="auto" ${g.orientation === "auto" ? "selected" : ""}>Auto (${g.detected_orientation === "horizontal" ? "Horiz" : "Vert"})</option>
                <option value="horizontal" ${g.orientation === "horizontal" ? "selected" : ""}>Orizzontale (0°)</option>
                <option value="vertical_90" ${g.orientation === "vertical_90" ? "selected" : ""}>Verticale (90°)</option>
                <option value="vertical_270" ${g.orientation === "vertical_270" ? "selected" : ""}>Verticale (270°)</option>
              </select>
            </td>
            <td>
              <label class="switch" title="Rimappa Salto C64 su pulsante dedicato">
                <input type="checkbox" data-action="c64_jump" ${g.c64_jump_button ? "checked" : ""} />
                <span class="slider"></span>
              </label>
            </td>
            <td>${badges}</td>
          </tr>
        `;
      })
      .join("");

    // Bind row events
    tbody.querySelectorAll("tr").forEach((tr) => {
      const id = tr.dataset.id;
      tr.querySelector('[data-action="fav"]').addEventListener("click", async (e) => {
        const next = !e.currentTarget.classList.contains("active");
        await patchGame(id, { favorite: next });
        loadGames();
      });

      tr.querySelector('[data-action="orientation"]').addEventListener("change", async (e) => {
        await patchGame(id, { orientation: e.target.value });
        showToast("Orientamento gioco salvato");
        loadGames();
      });

      tr.querySelector('[data-action="c64_jump"]').addEventListener("change", async (e) => {
        await patchGame(id, { c64_jump_button: e.target.checked });
        showToast(`C64 Salto = UP: ${e.target.checked ? "ATTIVO" : "DISATTIVO"}`);
      });
    });
  }

  async function patchGame(gameId, patch) {
    await api(`/api/v1/games/${gameId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  }

  function initRomControls() {
    $("#filter-orientation").addEventListener("change", (e) => {
      appState.selectedOrientation = e.target.value;
      loadGames();
    });

    $("#filter-search").addEventListener("input", (e) => {
      appState.searchQuery = e.target.value;
      loadGames();
    });

    $("#btn-start-scrape").addEventListener("click", () => {
      if (!sendWS({ type: "start_scrape" })) {
        api("/api/v1/scraper/start", { method: "POST" });
      }
      showToast("Scraping reale avviato (Libretro Thumbnails)...");
    });

    $("#btn-save-ss")?.addEventListener("click", async () => {
      const user = ($("#ss-user")?.value || "").trim();
      const pass = ($("#ss-pass")?.value || "").trim();
      const tgdbKey = ($("#tgdb-key")?.value || "").trim();
      try {
        await api("/api/v1/retroarch/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            screenscraper_user: user,
            screenscraper_pass: pass,
            thegamesdb_api_key: tgdbKey,
          }),
        });
        const enabled = [];
        if (user && pass) enabled.push("ScreenScraper.fr");
        if (tgdbKey) enabled.push("TheGamesDB");
        showToast(
          enabled.length
            ? `Chiavi salvate (${enabled.join(" + ")})!`
            : "Chiavi opzionali rimosse (modalità zero-account attiva)"
        );
      } catch (err) {
        showToast(`Errore salvataggio credenziali: ${err.message}`);
      }
    });

    // Drag & Drop Upload
    const dz = $("#dropzone");
    const fileInput = $("#rom-file-input");

    dz.addEventListener("click", () => fileInput.click());
    dz.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.classList.add("dragover");
    });
    dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("dragover");
      if (e.dataTransfer.files?.length) uploadRomFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener("change", () => {
      if (fileInput.files?.length) uploadRomFile(fileInput.files[0]);
      fileInput.value = "";
    });
  }

  async function uploadRomFile(file) {
    const sys = appState.selectedSystem === "all" ? "arcade" : appState.selectedSystem;
    const form = new FormData();
    form.append("system", sys);
    form.append("file", file);

    try {
      await api("/api/v1/games/upload", { method: "POST", body: form });
      showToast(`ROM "${file.name}" caricata in ${sys.toUpperCase()}!`);
      await loadSystems();
      await loadGames();
    } catch (err) {
      showToast(`Errore upload: ${err.message}`);
    }
  }

  // --- Hardware Live Tester ---
  function initHardwareTester() {
    // Microswitch P1 & P2 pointer interactions
    $$("[data-ctrl]").forEach((btn) => {
      const player = Number(btn.dataset.p);
      const control = btn.dataset.ctrl;

      const press = (e) => {
        e.preventDefault();
        btn.classList.add("pressed");
        sendWS({ type: "simulate_input", player, control, pressed: true });
      };
      const release = () => {
        btn.classList.remove("pressed");
        sendWS({ type: "simulate_input", player, control, pressed: false });
      };

      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointerleave", release);
      btn.addEventListener("pointercancel", release);
    });

    // Keyboard shortcuts when Hardware tab is active
    const keyMap = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      z: "btn1",
      x: "btn2",
      c: "btn3",
      a: "btn4",
      s: "btn5",
      d: "btn6",
      Enter: "start",
      Shift: "select",
    };

    window.addEventListener("keydown", (e) => {
      if (!$("#tab-hardware").classList.contains("active")) return;
      const ctrl = keyMap[e.key] || keyMap[e.key.toLowerCase()];
      if (!ctrl || e.repeat) return;
      sendWS({ type: "simulate_input", player: 1, control: ctrl, pressed: true });
    });

    window.addEventListener("keyup", (e) => {
      if (!$("#tab-hardware").classList.contains("active")) return;
      const ctrl = keyMap[e.key] || keyMap[e.key.toLowerCase()];
      if (!ctrl) return;
      sendWS({ type: "simulate_input", player: 1, control: ctrl, pressed: false });
    });

    // DB15 P2 Plug / Unplug
    $("#btn-toggle-p2").addEventListener("click", () => {
      if (!sendWS({ type: "toggle_p2_mock" })) {
        api("/api/v1/hardware/p2/toggle", { method: "POST" });
      }
    });

    // Optical Spinner
    const spin = (delta) => {
      if (!sendWS({ type: "simulate_spinner", delta_deg: delta })) {
        api("/api/v1/hardware/spinner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ delta_deg: delta }),
        });
      }
    };

    $("#btn-spin-ccw").addEventListener("click", () => spin(-45));
    $("#btn-spin-cw").addEventListener("click", () => spin(45));
    $("#spinner-dial").addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        spin(e.deltaY > 0 ? 22 : -22);
      },
      { passive: false }
    );
  }

  // --- System Panel (Wi-Fi / BT / Audio) ---
  async function loadSystemPanel() {
    const [net, bt, audio] = await Promise.all([
      api("/api/v1/system/network"),
      api("/api/v1/system/bluetooth"),
      api("/api/v1/system/audio"),
    ]);

    // Wi-Fi
    $("#wifi-meta").textContent = `${net.hostname} • ${net.ip_address} • Connesso a ${net.connected_ssid}`;
    $("#wifi-list").innerHTML = net.networks
      .map(
        (n) => `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(n.ssid)}</strong>
            <small>${n.band} • ${n.security} • Segnale ${n.signal}%</small>
          </div>
          ${
            n.connected
              ? `<span class="badge ok">CONNESSO</span>`
              : `<button class="btn btn-outline btn-sm" data-wifi="${escapeHtml(n.ssid)}">Connetti</button>`
          }
        </div>
      `
      )
      .join("");

    $$("[data-wifi]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await api("/api/v1/system/network/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ssid: btn.dataset.wifi }),
        });
        showToast(`Connesso a ${btn.dataset.wifi}`);
        loadSystemPanel();
      });
    });

    // Bluetooth
    $("#bt-list").innerHTML = bt.devices
      .map(
        (d) => `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(d.name)}</strong>
            <small>${d.type.toUpperCase()} • ${d.mac}${d.battery ? ` • 🔋 ${d.battery}%` : ""}</small>
          </div>
          <button class="btn ${d.connected ? "btn-outline" : "btn-primary"} btn-sm"
            data-bt-mac="${d.mac}"
            data-bt-action="${d.connected ? "disconnect" : d.paired ? "connect" : "pair"}">
            ${d.connected ? "Disconnetti" : d.paired ? "Connetti" : "Abbina"}
          </button>
        </div>
      `
      )
      .join("");

    $$("[data-bt-mac]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await api("/api/v1/system/bluetooth/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mac: btn.dataset.btMac,
            action: btn.dataset.btAction,
          }),
        });
        showToast(`Bluetooth: ${btn.dataset.btAction} eseguito`);
        loadSystemPanel();
      });
    });

    // Audio
    appState.audioMuted = Boolean(audio.muted);
    $("#audio-volume").value = audio.volume;
    $("#audio-vol-label").textContent = audio.muted ? "MUTO" : `${audio.volume}%`;
    $("#btn-audio-mute").textContent = audio.muted ? "🔇 Mutato" : "🔊 Attivo";
    $("#audio-sink").innerHTML = (audio.sinks || [])
      .map(
        (s) =>
          `<option value="${s.id}" ${s.id === audio.output_sink ? "selected" : ""}>${escapeHtml(s.label)}</option>`
      )
      .join("");
  }

  function initSystemControls() {
    $("#btn-refresh-wifi").addEventListener("click", () => {
      loadSystemPanel();
      showToast("Scansione reti Wi-Fi completata");
    });

    $("#btn-refresh-bt").addEventListener("click", () => {
      loadSystemPanel();
      showToast("Dispositivi Bluetooth aggiornati");
    });

    $("#audio-volume").addEventListener("input", async (e) => {
      const vol = Number(e.target.value);
      $("#audio-vol-label").textContent = `${vol}%`;
      await api("/api/v1/system/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ volume: vol, muted: false }),
      });
    });

    $("#btn-audio-mute").addEventListener("click", async () => {
      appState.audioMuted = !appState.audioMuted;
      await api("/api/v1/system/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ muted: appState.audioMuted }),
      });
      loadSystemPanel();
    });

    $("#audio-sink").addEventListener("change", async (e) => {
      await api("/api/v1/system/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ output_sink: e.target.value }),
      });
      showToast("Uscita audio PipeWire aggiornata");
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  // --- Quick v0.2.0 Controls (RetroArch Shader, Lingua, BIOS/ROMset, Updates) ---
  async function loadRetroArchSettings() {
    try {
      const s = await api("/api/v1/retroarch/settings");
      appState.shader_preset = s.shader_preset || "zfast-crt";
      appState.language = s.language || "it";
      appState.integer_scaling = Boolean(s.integer_scaling);
      if ($("#ss-user") && typeof s.screenscraper_user === "string") {
        $("#ss-user").value = s.screenscraper_user;
      }
      if ($("#ss-pass") && typeof s.screenscraper_pass === "string") {
        $("#ss-pass").value = s.screenscraper_pass;
      }
      if ($("#tgdb-key") && typeof s.thegamesdb_api_key === "string") {
        $("#tgdb-key").value = s.thegamesdb_api_key;
      }
      renderRetroArchQuickSettings();
    } catch {
      // ignora errori transitori
    }
  }

  function initQuickV02Controls() {
    const saveRetroArch = async (patch, label) => {
      try {
        const updated = await api("/api/v1/retroarch/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        appState.shader_preset = updated.shader_preset;
        appState.language = updated.language;
        appState.integer_scaling = updated.integer_scaling;
        renderRetroArchQuickSettings();
        showToast(label);
      } catch (err) {
        showToast(`Errore impostazioni: ${err.message}`);
      }
    };

    $("#select-shader")?.addEventListener("change", (e) => {
      saveRetroArch({ shader_preset: e.target.value }, `Shader RetroArch: ${e.target.value}`);
    });

    $("#select-language")?.addEventListener("change", (e) => {
      saveRetroArch({ language: e.target.value }, `Lingua aggiornata: ${e.target.value.toUpperCase()}`);
    });

    $("#toggle-integer-scaling")?.addEventListener("change", (e) => {
      saveRetroArch(
        { integer_scaling: e.target.checked },
        `Integer Scaling: ${e.target.checked ? "ATTIVO" : "DISATTIVO"}`
      );
    });

    $("#btn-check-bios")?.addEventListener("click", async () => {
      try {
        const data = await api("/api/v1/diagnostics/bios");
        const s = data.summary || {};
        const badge = $("#diag-status-badge");
        badge.textContent = s.healthy ? "BIOS OK" : `${s.missing || 0} MANCANTI`;
        badge.className = `badge ${s.healthy ? "ok" : "busy"}`;
        $("#diag-output").innerHTML = (data.items || [])
          .map((item) => {
            const cls = item.status === "ok" ? "ok" : item.status === "bad_hash" ? "err" : "busy";
            return `
              <div class="diag-row">
                <div><strong>${escapeHtml(item.filename)}</strong> <span class="muted">(${escapeHtml(item.system.toUpperCase())})</span></div>
                <span class="badge ${cls}">${escapeHtml(item.status.toUpperCase())}</span>
              </div>
            `;
          })
          .join("");
        showToast(`Verifica BIOS completata (${s.ok}/${s.total} OK)`);
      } catch (err) {
        showToast(`Errore BIOS: ${err.message}`);
      }
    });

    $("#btn-check-romset")?.addEventListener("click", async () => {
      try {
        const data = await api("/api/v1/diagnostics/romset");
        const s = data.summary || {};
        const badge = $("#diag-status-badge");
        badge.textContent = data.status === "ok" ? "ROMSET OK" : `${s.warnings_count || 0} AVVISI`;
        badge.className = `badge ${data.status === "ok" ? "ok" : data.status === "error" ? "err" : "busy"}`;

        const header = `
          <div class="diag-row">
            <strong>Catalogo: ${s.catalog_games} • Su disco: ${s.disk_files}</strong>
            <span class="muted">No artwork: ${s.missing_artwork}</span>
          </div>
        `;
        const warns = (data.warnings || [])
          .slice(0, 6)
          .map(
            (w) => `
            <div class="diag-row">
              <span>${escapeHtml(w.message)}</span>
              <span class="badge ${w.severity === "error" ? "err" : "busy"}">${escapeHtml(w.severity)}</span>
            </div>
          `
          )
          .join("");
        $("#diag-output").innerHTML = header + (warns || '<p class="muted">Nessun problema rilevato.</p>');
        showToast(`Scansione ROMset completata (${s.warnings_count} avvisi)`);
      } catch (err) {
        showToast(`Errore ROMset: ${err.message}`);
      }
    });

    $("#btn-check-updates")?.addEventListener("click", async () => {
      try {
        const data = await api("/api/v1/updates/check");
        const badge = $("#update-status-badge");
        badge.textContent = data.update_available ? `v${data.latest_version}` : "AGGIORNATO";
        badge.className = `badge ${data.update_available ? "busy" : "ok"}`;
        $("#update-info").innerHTML = `
          <div class="diag-row"><strong>Corrente</strong><span>v${escapeHtml(data.current_version)}</span></div>
          <div class="diag-row"><strong>Ultima Release</strong><span>v${escapeHtml(data.latest_version)} (${escapeHtml(data.source)})</span></div>
          <div class="diag-row"><strong>Repository</strong><code>${escapeHtml(data.repository)}</code></div>
        `;
        showToast(
          data.update_available
            ? `Aggiornamento disponibile: v${data.latest_version}`
            : `RetroLab OS v${data.current_version} è aggiornato`
        );
      } catch (err) {
        showToast(`Errore verifica aggiornamenti: ${err.message}`);
      }
    });

    $("#btn-download-update")?.addEventListener("click", async () => {
      try {
        await api("/api/v1/updates/download", { method: "POST" });
        showToast("Download pacchetto release avviato...");
      } catch (err) {
        showToast(`Errore download: ${err.message}`);
      }
    });
  }

  // --- Bootstrap ---
  initTabs();
  initDashboardControls();
  initQuickV02Controls();
  initRomControls();
  initHardwareTester();
  initSystemControls();
  connectWS();
  loadRetroArchSettings();
  loadSystems();
  loadGames();
  refreshTelemetry();
  setInterval(refreshTelemetry, 3000);
})();


// v0.5.0: Selective per-platform ROM scan from Web Companion
(() => {
  const btn = document.getElementById('btn-scan-selected');
  const sel = document.getElementById('scan-system-select');
  const out = document.getElementById('diag-output');
  const badge = document.getElementById('diag-status-badge');
  if (!btn || !sel) return;
  btn.addEventListener('click', async () => {
    const sys = sel.value || '';
    const qs = sys ? `?system=${encodeURIComponent(sys)}&force=true` : '?force=true';
    btn.disabled = true;
    if (badge) { badge.textContent = 'SCANSIONE...'; badge.className = 'badge warn'; }
    if (out) out.innerHTML = `<p class="muted">Scansione in corso (${sys || 'tutti i sistemi'})...</p>`;
    try {
      const res = await fetch(`/api/v1/roms/scan${qs}`, { method: 'POST' });
      const data = await res.json();
      if (badge) { badge.textContent = 'OK'; badge.className = 'badge ok'; }
      if (out) out.innerHTML = `<p><strong>Scansione completata!</strong> Giochi totali: <strong>${data.total_games ?? 0}</strong> (sistemi scansionati: ${data.scanned_systems ?? 1}).</p>`;
    } catch (err) {
      if (badge) { badge.textContent = 'ERRORE'; badge.className = 'badge err'; }
      if (out) out.innerHTML = `<p class="muted">Errore durante la scansione: ${String(err)}</p>`;
    } finally {
      btn.disabled = false;
    }
  });
})();

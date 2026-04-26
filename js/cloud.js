const Cloud = (() => {
  let psk = null;
  let pid = null;
  let ws = null;
  let enabled = false;
  let reconnectTimer = null;
  let suppressNextEmit = false;
  let initialCloudData = null;

  function init() {
    const params = new URLSearchParams(window.location.search);
    psk = params.get("psk");
    if (psk !== "pokers") return;

    pid = params.get("pid");
    enabled = true;
    initialCloudData = Store.exportState();

    // Clear local data and disable localStorage saving
    Store.enableCloudMode();

    if (pid) {
      // Load existing cloud data, then connect WS
      fetchCloudData().then(() => connectWS());
    } else {
      // Create new cloud file with current local state
      createCloudFile(initialCloudData).then(() => connectWS());
    }

    // Listen for state changes to push to cloud
    document.addEventListener("state-changed", onStateChanged);

    showCloudStatus("连接中...", "pending");
  }

  async function createCloudFile(data = initialCloudData || Store.exportState()) {
    try {
      const res = await fetch("/api/cloud/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ psk, data }),
      });
      const result = await res.json();
      pid = result.pid;
      // Update URL without reload
      const url = new URL(window.location);
      url.searchParams.set("pid", pid);
      window.history.replaceState(null, "", url);
      initialCloudData = null;
    } catch (e) {
      console.error("Failed to create cloud file:", e);
      showCloudStatus("创建失败", "error");
    }
  }

  async function fetchCloudData() {
    try {
      const res = await fetch(`/api/cloud/${pid}?psk=${encodeURIComponent(psk)}`);
      if (!res.ok) {
        if (res.status === 404) {
          // pid not found, create new
          await createCloudFile();
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data && data.rooms) {
        suppressNextEmit = true;
        Store.importState(data);
      }
    } catch (e) {
      console.error("Failed to fetch cloud data:", e);
      showCloudStatus("加载失败", "error");
    }
  }

  function connectWS() {
    if (!pid) return;

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/?psk=${encodeURIComponent(psk)}&pid=${encodeURIComponent(pid)}`;

    ws = new WebSocket(wsUrl);

    ws.addEventListener("open", () => {
      clearTimeout(reconnectTimer);
      showCloudStatus(`已连接 ${pid}`, "connected");
    });

    ws.addEventListener("message", (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      if (msg.type === "sync" && msg.data) {
        suppressNextEmit = true;
        Store.importState(msg.data);
      }
    });

    ws.addEventListener("close", () => {
      showCloudStatus("已断开，重连中...", "error");
      scheduleReconnect();
    });

    ws.addEventListener("error", () => {
      // close event will follow
    });
  }

  function scheduleReconnect() {
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => connectWS(), 3000);
  }

  function onStateChanged() {
    if (suppressNextEmit) {
      suppressNextEmit = false;
      return;
    }
    if (!enabled || !ws || ws.readyState !== WebSocket.OPEN) return;
    const data = Store.exportState();
    ws.send(JSON.stringify({ type: "sync", data }));
  }

  function showCloudStatus(text, status) {
    let el = document.getElementById("cloud-status");
    if (!el) {
      el = document.createElement("div");
      el.id = "cloud-status";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.className = "cloud-status cloud-" + status;
  }

  function isEnabled() { return enabled; }
  function getPid() { return pid; }

  return { init, isEnabled, getPid };
})();

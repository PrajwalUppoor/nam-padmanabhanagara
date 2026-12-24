/**
 * Lightweight bridge client for GDevelop islands / future GDJS exports.
 * Include before scene scripts: <script src="../bridge-client.js"></script>
 */
(function (global) {
  function qs(name) {
    return new URLSearchParams(location.search).get(name) || "";
  }

  function create() {
    const sessionId = qs("sessionId");
    const sceneId = qs("sceneId");
    let state = null;
    const initListeners = [];

    function post(msg) {
      if (global.parent && global.parent !== global) {
        global.parent.postMessage(msg, "*");
      }
    }

    global.addEventListener("message", (ev) => {
      const data = ev.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "pnagar:init" && data.sessionId === sessionId) {
        state = data.state;
        initListeners.forEach((fn) => fn(state));
      }
    });

    // Notify host we are ready to receive init
    post({ type: "pnagar:ready", sessionId, sceneId });

    return {
      sessionId,
      sceneId,
      get state() {
        return state;
      },
      onInit(fn) {
        initListeners.push(fn);
        if (state) fn(state);
      },
      toast(message) {
        post({ type: "pnagar:toast", sessionId, message });
      },
      exit(result) {
        post({ type: "pnagar:exit", sessionId, result: result || {} });
      },
    };
  }

  global.PNagarBridge = { create };
})(window);

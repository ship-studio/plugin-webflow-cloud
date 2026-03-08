import { jsx, jsxs, Fragment } from "data:text/javascript,export const jsx=window.__SHIPSTUDIO_REACT__.createElement;export const jsxs=window.__SHIPSTUDIO_REACT__.createElement;export const Fragment=window.__SHIPSTUDIO_REACT__.Fragment;";
import { useState, useEffect, useCallback } from "data:text/javascript,export default window.__SHIPSTUDIO_REACT__;export const useState=window.__SHIPSTUDIO_REACT__.useState;export const useEffect=window.__SHIPSTUDIO_REACT__.useEffect;export const useCallback=window.__SHIPSTUDIO_REACT__.useCallback;export const useMemo=window.__SHIPSTUDIO_REACT__.useMemo;export const useRef=window.__SHIPSTUDIO_REACT__.useRef;export const useContext=window.__SHIPSTUDIO_REACT__.useContext;export const createElement=window.__SHIPSTUDIO_REACT__.createElement;export const Fragment=window.__SHIPSTUDIO_REACT__.Fragment;";
function usePluginContext() {
  const React = window.__SHIPSTUDIO_REACT__;
  const CtxRef = window.__SHIPSTUDIO_PLUGIN_CONTEXT_REF__;
  if (CtxRef && (React == null ? void 0 : React.useContext)) {
    const ctx = React.useContext(CtxRef);
    if (ctx) return ctx;
  }
  throw new Error("Plugin context not available.");
}
function useShell() {
  return usePluginContext().shell;
}
function useToast() {
  return usePluginContext().actions.showToast;
}
function usePluginStorage() {
  return usePluginContext().storage;
}
function useAppActions() {
  return usePluginContext().actions;
}
function useTheme() {
  return usePluginContext().theme;
}
const WEBFLOW_STATES = ["loading", "not-installed", "not-authenticated", "not-linked", "connected"];
const WEBFLOW_CSS = `
@keyframes webflow-pulse {
  0%, 100% { opacity: 0.4; }
  50% { opacity: 0.7; }
}

.webflow-button {
  position: relative;
}

.webflow-button-loading svg {
  opacity: 0.4;
  animation: webflow-pulse 2s ease-in-out infinite;
}

.webflow-button-not-installed {
  color: var(--text-muted);
  position: relative;
}

.webflow-button-not-auth {
  color: var(--text-muted);
}

.webflow-button-not-linked {
  /* inherits normal color from host */
}

.webflow-button-connected {
  position: relative;
}

.webflow-button-container {
  position: relative;
}

.webflow-badge-warning {
  position: absolute;
  bottom: 2px;
  right: 2px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f97316;
  border: 1px solid var(--bg-primary);
  pointer-events: none;
}

.webflow-badge-connected {
  position: absolute;
  bottom: 2px;
  right: 2px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22c55e;
  border: 1px solid var(--bg-primary);
  pointer-events: none;
}

.webflow-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 4px;
  min-width: 240px;
  background: var(--bg-primary);
  border: 1px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 9999;
  overflow: hidden;
}

.webflow-dropdown-inner {
  padding: 4px;
}

.webflow-dropdown-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--text-primary);
  cursor: pointer;
  border-radius: 4px;
  border: none;
  background: none;
  width: 100%;
  text-align: left;
}

.webflow-dropdown-item:hover {
  background: var(--bg-tertiary);
}

.webflow-dropdown-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.webflow-dropdown-separator {
  height: 1px;
  background: var(--border);
  margin: 4px 0;
}

.webflow-dropdown-action {
  color: var(--text-muted);
}

.webflow-dropdown-action:hover {
  color: var(--error, #ef4444);
}

.webflow-modal {
  max-width: 480px;
}

.webflow-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  font-size: 14px;
  font-weight: 600;
  border-bottom: 1px solid var(--border);
}

.webflow-modal-header button {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 4px;
  font-size: 16px;
  line-height: 1;
}

.webflow-modal-header button:hover {
  color: var(--text-primary);
}

.webflow-modal-body {
  padding: 20px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.webflow-modal-body code {
  display: block;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 10px 14px;
  margin-top: 12px;
  font-family: monospace;
  font-size: 12px;
  color: var(--text-primary);
}

.webflow-btn {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  border: 1px solid var(--border);
  background: var(--bg-secondary);
  color: var(--text-primary);
  cursor: pointer;
  transition: opacity 0.15s;
}

.webflow-btn:hover {
  opacity: 0.85;
}

.webflow-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.webflow-placeholder-text {
  color: var(--text-muted);
  font-size: 12px;
  font-style: italic;
}

.webflow-site-url {
  font-family: monospace;
  font-size: 12px;
  color: var(--text-secondary);
  padding: 2px 0;
}
`;
function WebflowIcon() {
  return /* @__PURE__ */ jsx("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "currentColor", children: /* @__PURE__ */ jsx("path", { d: "M17.802 8.56s-1.946 6.103-2.105 6.607a4778.8 4778.8 0 0 0-1.484-11.473c-3.316 0-5.089 2.36-6.026 4.851l-2.565 6.637c-.015-.476-.36-6.565-.36-6.565-.204-3.052-3-4.91-5.262-4.91l2.739 16.6c3.474-.015 5.347-2.361 6.328-4.852 0 0 2.09-5.398 2.176-5.643.015.23 1.5 10.494 1.5 10.494 3.488 0 5.362-2.202 6.37-4.606L24 3.708c-3.445 0-5.261 2.346-6.198 4.851Z" }) });
}
function ExternalLinkIcon() {
  return /* @__PURE__ */ jsxs("svg", { width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: [
    /* @__PURE__ */ jsx("path", { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" }),
    /* @__PURE__ */ jsx("polyline", { points: "15 3 21 3 21 9" }),
    /* @__PURE__ */ jsx("line", { x1: "10", y1: "14", x2: "21", y2: "3" })
  ] });
}
function DisconnectIcon() {
  return /* @__PURE__ */ jsxs("svg", { width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: [
    /* @__PURE__ */ jsx("line", { x1: "18", y1: "6", x2: "6", y2: "18" }),
    /* @__PURE__ */ jsx("line", { x1: "6", y1: "6", x2: "18", y2: "18" })
  ] });
}
function WarningBadge() {
  return /* @__PURE__ */ jsx("span", { className: "webflow-badge-warning" });
}
function ConnectedDot() {
  return /* @__PURE__ */ jsx("span", { className: "webflow-badge-connected" });
}
function PlaceholderModal({ title, children, onClose }) {
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);
  return /* @__PURE__ */ jsx("div", { className: "modal-overlay", onClick: onClose, children: /* @__PURE__ */ jsxs("div", { className: "modal webflow-modal", onClick: (e) => e.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "webflow-modal-header", children: [
      /* @__PURE__ */ jsx("span", { children: title }),
      /* @__PURE__ */ jsx("button", { onClick: onClose, "aria-label": "Close", children: "×" })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "webflow-modal-body", children })
  ] }) });
}
function InstallModal({ onClose }) {
  return /* @__PURE__ */ jsxs(PlaceholderModal, { title: "Install Webflow CLI", onClose, children: [
    /* @__PURE__ */ jsx("p", { children: "The Webflow CLI is required to connect your project to Webflow Cloud. Install it globally using npm:" }),
    /* @__PURE__ */ jsx("code", { children: "npm install -g @webflow/webflow-cli" }),
    /* @__PURE__ */ jsxs("div", { className: "modal-actions", style: { marginTop: 20 }, children: [
      /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, children: "Cancel" }),
      /* @__PURE__ */ jsx(
        "button",
        {
          className: "btn-primary",
          disabled: true,
          title: "Available in Phase 2",
          children: "Install CLI"
        }
      )
    ] })
  ] });
}
function AuthModal({ onClose }) {
  return /* @__PURE__ */ jsxs(PlaceholderModal, { title: "Log in to Webflow", onClose, children: [
    /* @__PURE__ */ jsx("p", { children: "You need to authenticate with your Webflow account to connect your project to Webflow Cloud. This will open an interactive login session." }),
    /* @__PURE__ */ jsxs("div", { className: "modal-actions", style: { marginTop: 20 }, children: [
      /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, children: "Cancel" }),
      /* @__PURE__ */ jsx(
        "button",
        {
          className: "btn-primary",
          disabled: true,
          title: "Available in Phase 2",
          children: "Log In"
        }
      )
    ] })
  ] });
}
function SetupModal({ onClose }) {
  return /* @__PURE__ */ jsxs(PlaceholderModal, { title: "Connect to Webflow Cloud", onClose, children: [
    /* @__PURE__ */ jsx("p", { children: "Connect your project to a Webflow site. You will be able to select a site from your account, configure the mount path, and establish the connection to Webflow Cloud for deployments." }),
    /* @__PURE__ */ jsxs("div", { className: "modal-actions", style: { marginTop: 20 }, children: [
      /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, children: "Cancel" }),
      /* @__PURE__ */ jsx(
        "button",
        {
          className: "btn-primary",
          disabled: true,
          title: "Available in Phase 3",
          children: "Connect"
        }
      )
    ] })
  ] });
}
function ConnectedDropdown() {
  return /* @__PURE__ */ jsx("div", { className: "webflow-dropdown", children: /* @__PURE__ */ jsxs("div", { className: "webflow-dropdown-inner", children: [
    /* @__PURE__ */ jsx("div", { className: "webflow-dropdown-item", children: /* @__PURE__ */ jsx("span", { className: "webflow-site-url", children: "mysite.webflow.io/app" }) }),
    /* @__PURE__ */ jsx("div", { className: "webflow-dropdown-separator" }),
    /* @__PURE__ */ jsxs(
      "button",
      {
        className: "webflow-dropdown-item",
        disabled: true,
        title: "Available in Phase 4",
        children: [
          /* @__PURE__ */ jsx(ExternalLinkIcon, {}),
          /* @__PURE__ */ jsx("span", { children: "Open Dashboard" })
        ]
      }
    ),
    /* @__PURE__ */ jsx("div", { className: "webflow-dropdown-separator" }),
    /* @__PURE__ */ jsxs(
      "button",
      {
        className: "webflow-dropdown-item webflow-dropdown-action",
        disabled: true,
        title: "Available in Phase 4",
        children: [
          /* @__PURE__ */ jsx(DisconnectIcon, {}),
          /* @__PURE__ */ jsx("span", { children: "Disconnect" })
        ]
      }
    )
  ] }) });
}
function WebflowToolbar() {
  const [state, setState] = useState("loading");
  const [showModal, setShowModal] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  useEffect(() => {
    const style = document.createElement("style");
    style.setAttribute("data-webflow-plugin", "true");
    style.textContent = WEBFLOW_CSS;
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setState("not-installed"), 500);
    return () => clearTimeout(timer);
  }, []);
  const handleDevCycle = useCallback((e) => {
    if (e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      setState((current) => {
        const idx = WEBFLOW_STATES.indexOf(current);
        return WEBFLOW_STATES[(idx + 1) % WEBFLOW_STATES.length];
      });
    }
  }, []);
  if (state === "loading") {
    return /* @__PURE__ */ jsx(
      "button",
      {
        className: "toolbar-icon-btn webflow-button webflow-button-loading",
        disabled: true,
        title: "Checking Webflow status...",
        onClick: handleDevCycle,
        children: /* @__PURE__ */ jsx(WebflowIcon, {})
      }
    );
  }
  if (state === "not-installed") {
    return /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsxs(
        "button",
        {
          className: "toolbar-icon-btn webflow-button webflow-button-not-installed",
          onClick: (e) => {
            if (e.altKey) {
              handleDevCycle(e);
              return;
            }
            setShowModal(true);
          },
          title: "Webflow CLI not installed",
          children: [
            /* @__PURE__ */ jsx(WebflowIcon, {}),
            /* @__PURE__ */ jsx(WarningBadge, {})
          ]
        }
      ),
      showModal && /* @__PURE__ */ jsx(InstallModal, { onClose: () => setShowModal(false) })
    ] });
  }
  if (state === "not-authenticated") {
    return /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx(
        "button",
        {
          className: "toolbar-icon-btn webflow-button webflow-button-not-auth",
          onClick: (e) => {
            if (e.altKey) {
              handleDevCycle(e);
              return;
            }
            setShowModal(true);
          },
          title: "Log in to Webflow",
          children: /* @__PURE__ */ jsx(WebflowIcon, {})
        }
      ),
      showModal && /* @__PURE__ */ jsx(AuthModal, { onClose: () => setShowModal(false) })
    ] });
  }
  if (state === "not-linked") {
    return /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx(
        "button",
        {
          className: "toolbar-icon-btn webflow-button webflow-button-not-linked",
          onClick: (e) => {
            if (e.altKey) {
              handleDevCycle(e);
              return;
            }
            setShowModal(true);
          },
          title: "Connect to Webflow Cloud",
          children: /* @__PURE__ */ jsx(WebflowIcon, {})
        }
      ),
      showModal && /* @__PURE__ */ jsx(SetupModal, { onClose: () => setShowModal(false) })
    ] });
  }
  return /* @__PURE__ */ jsxs(
    "div",
    {
      className: "webflow-button-container",
      onMouseEnter: () => setShowDropdown(true),
      onMouseLeave: () => setShowDropdown(false),
      children: [
        /* @__PURE__ */ jsxs(
          "button",
          {
            className: "toolbar-icon-btn webflow-button webflow-button-connected",
            onClick: handleDevCycle,
            title: "Webflow Cloud: Connected",
            children: [
              /* @__PURE__ */ jsx(WebflowIcon, {}),
              /* @__PURE__ */ jsx(ConnectedDot, {})
            ]
          }
        ),
        showDropdown && /* @__PURE__ */ jsx(ConnectedDropdown, {})
      ]
    }
  );
}
const name = "Webflow Cloud";
const slots = {
  toolbar: WebflowToolbar
};
function onActivate() {
  console.log("[webflow-cloud] Plugin activated");
}
function onDeactivate() {
  console.log("[webflow-cloud] Plugin deactivated");
}
export {
  name,
  onActivate,
  onDeactivate,
  slots,
  useAppActions,
  usePluginContext,
  usePluginStorage,
  useShell,
  useTheme,
  useToast
};

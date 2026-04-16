import { jsx, jsxs, Fragment } from "data:text/javascript,export const jsx=window.__SHIPSTUDIO_REACT__.createElement;export const jsxs=window.__SHIPSTUDIO_REACT__.createElement;export const Fragment=window.__SHIPSTUDIO_REACT__.Fragment;";
import { useState, useCallback, useEffect, useRef } from "data:text/javascript,export default window.__SHIPSTUDIO_REACT__;export const useState=window.__SHIPSTUDIO_REACT__.useState;export const useEffect=window.__SHIPSTUDIO_REACT__.useEffect;export const useCallback=window.__SHIPSTUDIO_REACT__.useCallback;export const useMemo=window.__SHIPSTUDIO_REACT__.useMemo;export const useRef=window.__SHIPSTUDIO_REACT__.useRef;export const useContext=window.__SHIPSTUDIO_REACT__.useContext;export const createElement=window.__SHIPSTUDIO_REACT__.createElement;export const Fragment=window.__SHIPSTUDIO_REACT__.Fragment;";
function usePluginContext() {
  const _w = window;
  const React = _w.__SHIPSTUDIO_REACT__;
  const CtxRef = _w.__SHIPSTUDIO_PLUGIN_CONTEXT_REF__;
  if (CtxRef && (React == null ? void 0 : React.useContext)) {
    const ctx = React.useContext(CtxRef);
    if (ctx) return ctx;
  }
  const directCtx = _w.__SHIPSTUDIO_PLUGIN_CONTEXT__;
  if (directCtx) return directCtx;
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
async function hashToken(token) {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}
function useWebflowStatus(shell, storage, _project) {
  const [state, setState] = useState("loading");
  const [siteId, setSiteId] = useState(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [dashboardUrl, setDashboardUrl] = useState(null);
  const [siteDomain, setSiteDomain] = useState(null);
  const [mountPath, setMountPath] = useState(null);
  const [mismatchDetected, setMismatchDetected] = useState(false);
  const shellRef = useRef(shell);
  shellRef.current = shell;
  const storageRef = useRef(storage);
  storageRef.current = storage;
  const checkStatus = useCallback(async () => {
    var _a, _b, _c, _d, _e;
    const sh = shellRef.current;
    const st = storageRef.current;
    let cachedTokenHash;
    try {
      const cached = await st.read();
      cachedTokenHash = cached.connectedTokenHash;
    } catch {
    }
    const versionResult = await sh.exec("webflow", ["--version"]).catch(() => null);
    if (!versionResult || versionResult.exit_code !== 0) {
      setState("not-installed");
      await st.write({ webflowState: "not-installed", webflowSiteId: null, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: cachedTokenHash || null, cachedAt: Date.now() });
      return;
    }
    const wfCheck = await sh.exec("test", ["-f", "webflow.json"]).catch(() => null);
    if (!wfCheck || wfCheck.exit_code !== 0) {
      await sh.exec("sh", ["-c", `echo '{"name":"","cloud":{}}' > webflow.json`]).catch(() => {
      });
    }
    const envResult = await sh.exec("cat", [".env"]).catch(() => null);
    const hasToken = envResult && envResult.exit_code === 0 && envResult.stdout.includes("WEBFLOW_SITE_API_TOKEN=");
    if (!hasToken) {
      setState("not-authenticated");
      setSiteId(null);
      await st.write({ webflowState: "not-authenticated", webflowSiteId: null, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: cachedTokenHash || null, cachedAt: Date.now() });
      return;
    }
    const siteIdMatch = envResult == null ? void 0 : envResult.stdout.match(/WEBFLOW_SITE_ID=["']?(\S+?)["']?\s*$/m);
    const parsedSiteId = siteIdMatch ? siteIdMatch[1] : null;
    setSiteId(parsedSiteId);
    const hasSiteId = envResult && envResult.exit_code === 0 && envResult.stdout.includes("WEBFLOW_SITE_ID=");
    let hasProjectId = false;
    let config = null;
    try {
      const wfResult = await sh.exec("cat", ["webflow.json"]).catch(() => null);
      if (wfResult && wfResult.exit_code === 0) {
        config = JSON.parse(wfResult.stdout);
        hasProjectId = !!((_a = config == null ? void 0 : config.cloud) == null ? void 0 : _a.projectId);
      }
    } catch {
    }
    if (hasProjectId || hasSiteId) {
      const connDashboardUrl = ((_b = config == null ? void 0 : config.cloud) == null ? void 0 : _b.dashboardUrl) || "https://webflow.com/dashboard";
      const connSiteDomain = ((_c = config == null ? void 0 : config.cloud) == null ? void 0 : _c.siteUrl) || ((_d = config == null ? void 0 : config.cloud) == null ? void 0 : _d.domain) || null;
      const connMountPath = ((_e = config == null ? void 0 : config.cloud) == null ? void 0 : _e.mountPath) || null;
      setDashboardUrl(connDashboardUrl);
      setSiteDomain(connSiteDomain);
      setMountPath(connMountPath);
      setState("connected");
      const tokenMatch = envResult == null ? void 0 : envResult.stdout.match(/WEBFLOW_SITE_API_TOKEN=["']?(\S+?)["']?\s*$/m);
      const tokenValue = tokenMatch ? tokenMatch[1] : null;
      let hashToStore = cachedTokenHash || null;
      if (tokenValue) {
        const currentHash = await hashToken(tokenValue);
        if (cachedTokenHash && cachedTokenHash !== currentHash) {
          setMismatchDetected(true);
        } else {
          setMismatchDetected(false);
        }
        if (!cachedTokenHash) {
          hashToStore = currentHash;
        }
      } else {
        setMismatchDetected(false);
      }
      await st.write({ webflowState: "connected", webflowSiteId: parsedSiteId, dashboardUrl: connDashboardUrl, siteDomain: connSiteDomain, mountPath: connMountPath, connectedTokenHash: hashToStore, cachedAt: Date.now() });
      return;
    }
    setState("not-linked");
    await st.write({ webflowState: "not-linked", webflowSiteId: parsedSiteId, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: cachedTokenHash || null, cachedAt: Date.now() });
  }, []);
  useEffect(() => {
    const st = storageRef.current;
    const init = async () => {
      try {
        const cached = await st.read();
        if (cached.webflowState) {
          setState(cached.webflowState);
          if (cached.webflowSiteId) {
            setSiteId(cached.webflowSiteId.replace(/^["']|["']$/g, ""));
          }
          if (cached.dashboardUrl) {
            setDashboardUrl(cached.dashboardUrl.replace(/%22|%27/g, ""));
          }
          if (cached.siteDomain) setSiteDomain(cached.siteDomain);
          if (cached.mountPath) setMountPath(cached.mountPath);
        }
      } catch {
      }
      await checkStatus();
    };
    init();
  }, []);
  return { state, siteId, isLoggingIn, checkStatus, setState, setIsLoggingIn, setSiteId, dashboardUrl, siteDomain, mountPath, setDashboardUrl, setSiteDomain, setMountPath, mismatchDetected, setMismatchDetected };
}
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

.webflow-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
}

.webflow-modal {
  width: 400px;
  max-height: 80vh;
  border-radius: 12px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--bg-primary);
  color: var(--text-primary);
  border: 1px solid var(--border);
}

.webflow-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  font-size: 13px;
  font-weight: 600;
  border-bottom: 1px solid var(--border);
}

.webflow-modal-header button {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 2px 6px;
  font-size: 14px;
  line-height: 1;
  border-radius: 4px;
  opacity: 0.4;
}

.webflow-modal-header button:hover {
  opacity: 0.8;
  background: rgba(255, 255, 255, 0.06);
}

.webflow-modal-body {
  padding: 12px 16px 16px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-secondary);
  overflow-y: auto;
  flex: 1;
  min-height: 0;
}

.webflow-modal-body p {
  margin: 12px 0 0;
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
  background: var(--bg-tertiary);
}

.webflow-btn-primary {
  padding: 6px 14px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  border: none;
  background: var(--action);
  color: var(--action-text);
  cursor: pointer;
  transition: filter 0.12s, opacity 0.12s;
}

.webflow-btn-primary:hover:not(:disabled) {
  filter: brightness(0.9);
}

.webflow-btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.webflow-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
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

.webflow-warning-banner {
  background: rgba(249, 115, 22, 0.1);
  border: 1px solid rgba(249, 115, 22, 0.3);
  border-radius: 6px;
  padding: 10px 14px;
  margin-bottom: 12px;
  font-size: 12px;
  color: #f97316;
}

.webflow-error-message {
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 6px;
  padding: 10px 14px;
  margin-top: 12px;
  font-size: 12px;
  color: #ef4444;
}

.webflow-button-logging-in svg {
  animation: webflow-pulse 1.5s ease-in-out infinite;
}

.webflow-error-paste {
  display: block;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 10px 14px;
  margin-top: 8px;
  font-family: monospace;
  font-size: 11px;
  color: var(--text-secondary);
  user-select: all;
  cursor: text;
}

.webflow-wizard-steps {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0;
  margin-bottom: 20px;
  padding: 0 8px;
}

.webflow-wizard-step {
  display: flex;
  align-items: center;
  gap: 6px;
}

.webflow-wizard-step-circle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 600;
  background: var(--bg-tertiary);
  color: var(--text-muted);
  border: 1px solid var(--border);
  flex-shrink: 0;
}

.webflow-wizard-step-label {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
}

.webflow-wizard-step-active .webflow-wizard-step-circle {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
}

.webflow-wizard-step-active .webflow-wizard-step-label {
  color: var(--text-primary);
  font-weight: 500;
}

.webflow-wizard-step-complete .webflow-wizard-step-circle {
  background: var(--success, #22c55e);
  color: #fff;
  border-color: var(--success, #22c55e);
}

.webflow-wizard-step-complete .webflow-wizard-step-label {
  color: var(--text-secondary);
}

.webflow-wizard-step-line {
  width: 24px;
  height: 1px;
  background: var(--border);
  margin: 0 4px;
  flex-shrink: 0;
}

.webflow-wizard-body {
  min-height: 120px;
}

.webflow-wizard-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
}

.webflow-success-message {
  background: rgba(34, 197, 94, 0.1);
  border: 1px solid rgba(34, 197, 94, 0.3);
  border-radius: 6px;
  padding: 10px 14px;
  font-size: 12px;
  color: #22c55e;
}

.webflow-check-status {
  font-size: 12px;
  color: var(--text-muted);
  animation: webflow-pulse 2s ease-in-out infinite;
}
`;
function WebflowIcon() {
  return /* @__PURE__ */ jsx("svg", { width: "14", height: "14", viewBox: "0 0 1080 674", fill: "currentColor", children: /* @__PURE__ */ jsx("path", { fillRule: "evenodd", clipRule: "evenodd", d: "M1080 0L735.385 673.684H411.695L555.915 394.481H549.444C430.463 548.934 252.941 650.61 -0.000976562 673.684V398.344C-0.000976562 398.344 161.812 388.787 256.938 288.776H-0.000976562V0.0053214H288.77V237.515L295.252 237.489L413.254 0.0053214H631.644V236.009L638.125 235.999L760.555 0H1080Z" }) });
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
function ConfirmModal({ title, message, confirmLabel, onConfirm, onCancel }) {
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onCancel]);
  return /* @__PURE__ */ jsx("div", { className: "webflow-overlay", onClick: onCancel, children: /* @__PURE__ */ jsxs("div", { className: "webflow-modal", onClick: (e) => e.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "webflow-modal-header", children: [
      /* @__PURE__ */ jsx("span", { children: title }),
      /* @__PURE__ */ jsx("button", { onClick: onCancel, "aria-label": "Close", children: "✕" })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "webflow-modal-body", children: [
      /* @__PURE__ */ jsx("p", { style: { color: "var(--text-muted)", fontSize: 13 }, children: message }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-modal-actions", children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onCancel, children: "Cancel" }),
        /* @__PURE__ */ jsx("button", { className: "webflow-btn-primary", onClick: onConfirm, children: confirmLabel || "Confirm" })
      ] })
    ] })
  ] }) });
}
function PlaceholderModal({ title, children, onClose }) {
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);
  return /* @__PURE__ */ jsx("div", { className: "webflow-overlay", onClick: onClose, children: /* @__PURE__ */ jsxs("div", { className: "webflow-modal", onClick: (e) => e.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "webflow-modal-header", children: [
      /* @__PURE__ */ jsx("span", { children: title }),
      /* @__PURE__ */ jsx("button", { onClick: onClose, "aria-label": "Close", children: "✕" })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "webflow-modal-body", children })
  ] }) });
}
function InstallModal({ onClose, onInstallComplete, shell }) {
  const [lockFileWarning, setLockFileWarning] = useState(null);
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    const checkLockFiles = async () => {
      const yarnCheck = await shell.exec("test", ["-f", "yarn.lock"]).catch(() => null);
      if (!cancelled && (yarnCheck == null ? void 0 : yarnCheck.exit_code) === 0) {
        setLockFileWarning("yarn.lock");
        return;
      }
      const pnpmCheck = await shell.exec("test", ["-f", "pnpm-lock.yaml"]).catch(() => null);
      if (!cancelled && (pnpmCheck == null ? void 0 : pnpmCheck.exit_code) === 0) {
        setLockFileWarning("pnpm-lock.yaml");
      }
    };
    checkLockFiles();
    return () => {
      cancelled = true;
    };
  }, [shell]);
  const handleInstall = useCallback(async () => {
    setInstalling(true);
    setInstallError(null);
    try {
      const result = await shell.exec("npm", ["install", "-g", "@webflow/webflow-cli"]);
      if (result.exit_code !== 0) {
        const errorMsg = result.stderr || result.stdout || "Installation failed";
        setInstallError(errorMsg);
        return;
      }
      onInstallComplete();
      onClose();
    } catch (err) {
      setInstallError(String(err));
    } finally {
      setInstalling(false);
    }
  }, [shell, onInstallComplete, onClose]);
  return /* @__PURE__ */ jsxs(PlaceholderModal, { title: "Install Webflow CLI", onClose, children: [
    /* @__PURE__ */ jsx("p", { children: "The Webflow CLI is required to connect your project to Webflow Cloud." }),
    lockFileWarning && /* @__PURE__ */ jsxs("div", { className: "webflow-warning-banner", style: { marginTop: 8 }, children: [
      "Found ",
      /* @__PURE__ */ jsx("strong", { children: lockFileWarning }),
      ". Webflow Cloud requires npm. Remove the lock file first."
    ] }),
    installError && /* @__PURE__ */ jsxs("div", { className: "webflow-error-message", style: { marginTop: 8 }, children: [
      /* @__PURE__ */ jsx("strong", { children: "Installation failed:" }),
      " ",
      installError
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "webflow-modal-actions", style: { marginTop: 16 }, children: [
      /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, disabled: installing, children: "Cancel" }),
      /* @__PURE__ */ jsx(
        "button",
        {
          className: "webflow-btn-primary",
          disabled: !!lockFileWarning || installing,
          onClick: handleInstall,
          children: installing ? "Installing..." : "Install CLI"
        }
      )
    ] })
  ] });
}
function AuthModal({ onClose, onAuthComplete, actions, setIsLoggingIn }) {
  const [loggingIn, setLoggingIn] = useState(false);
  const handleLogin = useCallback(async () => {
    setLoggingIn(true);
    setIsLoggingIn(true);
    onClose();
    try {
      await actions.openTerminal("webflow", ["auth", "login"], { title: "Webflow Account" });
    } catch {
    } finally {
      setIsLoggingIn(false);
      onAuthComplete();
    }
  }, [actions, onAuthComplete, onClose, setIsLoggingIn]);
  return /* @__PURE__ */ jsxs(PlaceholderModal, { title: "Log in to Webflow", onClose, children: [
    /* @__PURE__ */ jsx("p", { children: "You need to authenticate with your Webflow account to connect your project to Webflow Cloud. This will open an interactive login session in the terminal." }),
    /* @__PURE__ */ jsxs("div", { className: "webflow-modal-actions", style: { marginTop: 20 }, children: [
      /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, disabled: loggingIn, children: "Cancel" }),
      /* @__PURE__ */ jsx(
        "button",
        {
          className: "webflow-btn-primary",
          onClick: handleLogin,
          disabled: loggingIn,
          children: loggingIn ? "Opening terminal..." : "Log In"
        }
      )
    ] })
  ] });
}
function SetupModal({ onClose, shell, actions, onConnected }) {
  const [status, setStatus] = useState("checking");
  const [framework, setFramework] = useState(null);
  const [frameworkVersion, setFrameworkVersion] = useState("");
  const [gitRemote, setGitRemote] = useState(null);
  const [issues, setIssues] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [nextStepsGit, setNextStepsGit] = useState(null);
  const [dashboardUrl, setDashboardUrl] = useState(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    if (status !== "next-steps") return;
    (async () => {
      var _a;
      try {
        const wfResult = await shell.exec("cat", ["webflow.json"]).catch(() => null);
        if (wfResult && wfResult.exit_code === 0) {
          const config = JSON.parse(wfResult.stdout);
          if ((_a = config == null ? void 0 : config.cloud) == null ? void 0 : _a.dashboardUrl) setDashboardUrl(config.cloud.dashboardUrl);
        }
      } catch {
      }
      let hasUncommitted = false;
      let hasUnpushed = false;
      let branch = "main";
      try {
        const statusResult = await shell.exec("git", ["status", "--porcelain"]);
        if (statusResult.exit_code === 0 && statusResult.stdout.trim()) {
          hasUncommitted = true;
        }
      } catch {
      }
      try {
        const branchResult = await shell.exec("git", ["branch", "--show-current"]);
        if (branchResult.exit_code === 0 && branchResult.stdout.trim()) {
          branch = branchResult.stdout.trim();
        }
      } catch {
      }
      try {
        const logResult = await shell.exec("git", ["log", `origin/${branch}..HEAD`, "--oneline"]);
        if (logResult.exit_code === 0 && logResult.stdout.trim()) {
          hasUnpushed = true;
        }
      } catch {
        hasUnpushed = true;
      }
      if (mountedRef.current) {
        setNextStepsGit({ hasUncommitted, hasUnpushed, branch });
      }
    })();
  }, [status, shell]);
  const runChecks = useCallback(async () => {
    setStatus("checking");
    setIssues([]);
    const problems = [];
    const pkgResult = await shell.exec("cat", ["package.json"]).catch(() => null);
    if (!mountedRef.current) return;
    if (!pkgResult || pkgResult.exit_code !== 0) {
      problems.push("No package.json found in project root.");
    } else {
      try {
        const pkg = JSON.parse(pkgResult.stdout);
        const deps = { ...pkg.dependencies || {}, ...pkg.devDependencies || {} };
        if (deps["next"]) {
          const version = deps["next"];
          const cleaned = version.replace(/[\^~>=<\s]/g, "");
          const major = parseInt(cleaned.split(".")[0], 10);
          if (!isNaN(major) && major < 15) {
            problems.push(`Next.js ${cleaned} detected — Webflow Cloud requires 15+.`);
          } else {
            setFramework("nextjs");
            setFrameworkVersion(cleaned);
          }
        } else if (deps["astro"]) {
          setFramework("astro");
          setFrameworkVersion(deps["astro"].replace(/[\^~>=<\s]/g, ""));
        } else {
          problems.push("No supported framework found. Webflow Cloud requires Next.js 15+ or Astro.");
        }
      } catch {
        problems.push("Failed to parse package.json.");
      }
    }
    const remoteResult = await shell.exec("git", ["remote", "-v"]).catch(() => null);
    if (!mountedRef.current) return;
    if (!remoteResult || remoteResult.exit_code !== 0) {
      problems.push("Not a git repository. Run git init first.");
    } else {
      const lines = remoteResult.stdout.split("\n").filter((l) => l.trim());
      const githubLine = lines.find((l) => l.includes("github.com"));
      if (githubLine) {
        const urlMatch = githubLine.match(/\t(.+)\s+\(/);
        setGitRemote(urlMatch ? urlMatch[1] : "github.com");
      } else if (lines.some((l) => l.includes("gitlab.com"))) {
        problems.push("Webflow Cloud requires GitHub. Your remote points to GitLab.");
      } else if (lines.some((l) => l.includes("bitbucket.org"))) {
        problems.push("Webflow Cloud requires GitHub. Your remote points to Bitbucket.");
      } else if (lines.length === 0) {
        problems.push("No git remote found. Add one with: git remote add origin <github-url>");
      } else {
        problems.push("No GitHub remote found.");
      }
    }
    if (problems.length === 0) {
      let config = {};
      const existingResult = await shell.exec("cat", ["webflow.json"]).catch(() => null);
      if (existingResult && existingResult.exit_code === 0) {
        try {
          config = JSON.parse(existingResult.stdout);
        } catch {
        }
      }
      if (!config.cloud) config.cloud = {};
      const fw = deps_framework();
      if (fw) config.cloud.framework = fw;
      const jsonContent = JSON.stringify(config, null, 2);
      await shell.exec("sh", ["-c", `cat > webflow.json << 'WEOF'
${jsonContent}
WEOF`]).catch(() => {
      });
    }
    if (!mountedRef.current) return;
    setIssues(problems);
    setStatus(problems.length > 0 ? "error" : "ready");
    function deps_framework() {
      return framework || null;
    }
  }, [shell]);
  useEffect(() => {
    runChecks();
  }, []);
  const handleConnect = useCallback(async () => {
    var _a;
    setStatus("connecting");
    setErrorMessage("");
    try {
      await actions.openTerminal("webflow", ["cloud", "init"]);
    } catch {
    }
    if (!mountedRef.current) return;
    let connected = false;
    try {
      const envResult = await shell.exec("cat", [".env"]).catch(() => null);
      const wfResult = await shell.exec("cat", ["webflow.json"]).catch(() => null);
      const hasSiteId = envResult && envResult.exit_code === 0 && envResult.stdout.includes("WEBFLOW_SITE_ID=");
      let hasProjectId = false;
      if (wfResult && wfResult.exit_code === 0) {
        try {
          const config = JSON.parse(wfResult.stdout);
          hasProjectId = !!((_a = config == null ? void 0 : config.cloud) == null ? void 0 : _a.projectId);
        } catch {
        }
      }
      connected = !!(hasSiteId || hasProjectId);
    } catch {
    }
    if (!mountedRef.current) return;
    if (connected) {
      if (framework) {
        setStatus("configuring");
        await autoConfigureMountPath(framework);
      }
      if (!mountedRef.current) return;
      setStatus("next-steps");
    } else {
      setStatus("error");
      setErrorMessage("Connection was not completed. Try again.");
    }
  }, [actions, shell, framework, onConnected]);
  const autoConfigureMountPath = useCallback(async (fw) => {
    var _a;
    let mountPath = "/app";
    try {
      const wfResult = await shell.exec("cat", ["webflow.json"]).catch(() => null);
      if (wfResult && wfResult.exit_code === 0) {
        const config = JSON.parse(wfResult.stdout);
        if ((_a = config == null ? void 0 : config.cloud) == null ? void 0 : _a.mountPath) mountPath = config.cloud.mountPath;
      }
    } catch {
    }
    const configFiles = fw === "nextjs" ? ["next.config.ts", "next.config.mjs", "next.config.js"] : ["astro.config.mjs", "astro.config.js", "astro.config.ts"];
    let foundFile = null;
    for (const f of configFiles) {
      const check = await shell.exec("test", ["-f", f]).catch(() => null);
      if (check && check.exit_code === 0) {
        foundFile = f;
        break;
      }
    }
    if (!foundFile) return;
    const readResult = await shell.exec("cat", [foundFile]).catch(() => null);
    if (!readResult || readResult.exit_code !== 0) return;
    let content = readResult.stdout;
    let modified = content;
    let applied = false;
    if (fw === "nextjs") {
      if (/basePath\s*:/.test(content)) {
        modified = content.replace(/basePath\s*:\s*['"][^'"]*['"]/, `basePath: '${mountPath}'`);
        modified = modified.replace(/assetPrefix\s*:\s*['"][^'"]*['"]/, `assetPrefix: '${mountPath}'`);
        if (!/assetPrefix\s*:/.test(modified)) {
          modified = modified.replace(/basePath\s*:\s*'[^']*'/, `basePath: '${mountPath}',
  assetPrefix: '${mountPath}'`);
        }
        applied = true;
      } else {
        for (const pat of [/const\s+nextConfig\s*(?::\s*NextConfig\s*)?=\s*\{/, /export\s+default\s*\{/, /module\.exports\s*=\s*\{/]) {
          if (pat.test(modified)) {
            modified = modified.replace(pat, (m) => `${m}
  basePath: '${mountPath}',
  assetPrefix: '${mountPath}',`);
            applied = true;
            break;
          }
        }
      }
    } else {
      if (/base\s*:/.test(content)) {
        modified = content.replace(/base\s*:\s*['"][^'"]*['"]/, `base: '${mountPath}'`);
        if (/assetsPrefix/.test(modified)) {
          modified = modified.replace(/assetsPrefix\s*:\s*['"][^'"]*['"]/, `assetsPrefix: '${mountPath}'`);
        } else {
          modified = modified.replace(/base\s*:\s*'[^']*'/, `base: '${mountPath}',
  build: { assetsPrefix: '${mountPath}' }`);
        }
        applied = true;
      } else if (/defineConfig\s*\(\s*\{/.test(modified)) {
        modified = modified.replace(/defineConfig\s*\(\s*\{/, (m) => `${m}
  base: '${mountPath}',
  build: { assetsPrefix: '${mountPath}' },`);
        applied = true;
      }
    }
    if (applied && modified !== content) {
      const escaped = modified.replace(/'/g, "'\\''");
      await shell.exec("sh", ["-c", `printf '%s' '${escaped}' > '${foundFile}'`]).catch(() => {
      });
    }
  }, [shell]);
  const frameworkLabel = framework === "nextjs" ? "Next.js" : framework === "astro" ? "Astro" : null;
  if (status === "connecting") {
    return null;
  }
  return /* @__PURE__ */ jsxs(PlaceholderModal, { title: status === "next-steps" ? "Finish setup in Webflow" : "Connect to Webflow Cloud", onClose: status === "next-steps" ? onConnected : onClose, children: [
    status === "checking" && /* @__PURE__ */ jsx("p", { style: { color: "var(--text-muted)" }, children: "Checking project..." }),
    status === "ready" && /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("p", { style: { fontSize: 12, color: "var(--text-secondary)", margin: "0 0 12px", lineHeight: 1.5 }, children: "This plugin configures your local project for Webflow Cloud — setting up the CLI connection, environment variables, and framework mount path. You'll finish the deployment setup in the Webflow dashboard afterward." }),
      /* @__PURE__ */ jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6, fontSize: 12 }, children: [
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, color: "var(--success, #22c55e)" }, children: [
          /* @__PURE__ */ jsx("span", { children: "✓" }),
          " ",
          frameworkLabel,
          " ",
          frameworkVersion
        ] }),
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, color: "var(--success, #22c55e)" }, children: [
          /* @__PURE__ */ jsx("span", { children: "✓" }),
          " GitHub remote connected"
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-modal-actions", children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, children: "Cancel" }),
        /* @__PURE__ */ jsx("button", { className: "webflow-btn-primary", onClick: handleConnect, children: "Connect" })
      ] })
    ] }),
    status === "configuring" && /* @__PURE__ */ jsx("p", { style: { color: "var(--text-muted)" }, children: "Configuring mount path..." }),
    status === "done" && /* @__PURE__ */ jsx("div", { style: { color: "var(--success, #22c55e)", fontSize: 13 }, children: "✓ Connected to Webflow Cloud!" }),
    status === "next-steps" && /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("div", { className: "webflow-success-message", style: { marginBottom: 12 }, children: "✓ Local project configured for Webflow Cloud" }),
      /* @__PURE__ */ jsx("p", { style: { fontSize: 12, color: "var(--text-secondary)", margin: "0 0 14px", lineHeight: 1.5 }, children: "Your project's environment variables and framework config have been set up. To finish connecting deployments, you'll need to complete a few steps in the Webflow dashboard — the Webflow API doesn't support this part yet, so it has to be done there." }),
      /* @__PURE__ */ jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10, fontSize: 12, color: "var(--text-secondary)" }, children: [
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", gap: 8, alignItems: "flex-start" }, children: [
          /* @__PURE__ */ jsx("span", { style: {
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 20,
            height: 20,
            borderRadius: "50%",
            fontSize: 11,
            fontWeight: 600,
            flexShrink: 0,
            background: "var(--bg-tertiary)",
            color: "var(--text-muted)",
            border: "1px solid var(--border)"
          }, children: "1" }),
          /* @__PURE__ */ jsxs("div", { style: { paddingTop: 1 }, children: [
            /* @__PURE__ */ jsx("span", { style: { fontWeight: 500, color: "var(--text-primary)" }, children: "Commit & push to GitHub" }),
            nextStepsGit ? /* @__PURE__ */ jsxs("div", { style: { marginTop: 4, fontSize: 11, color: "var(--text-muted)" }, children: [
              nextStepsGit.hasUncommitted && /* @__PURE__ */ jsx("div", { style: { marginBottom: 2 }, children: "You have uncommitted changes — commit them first." }),
              nextStepsGit.hasUnpushed && /* @__PURE__ */ jsxs("div", { children: [
                "Push with: ",
                /* @__PURE__ */ jsxs("code", { style: { display: "inline", background: "var(--bg-tertiary)", padding: "1px 5px", borderRadius: 3, fontSize: 11, border: "none", margin: 0 }, children: [
                  "git push origin ",
                  nextStepsGit.branch
                ] })
              ] }),
              !nextStepsGit.hasUncommitted && !nextStepsGit.hasUnpushed && /* @__PURE__ */ jsx("div", { style: { color: "var(--success, #22c55e)" }, children: "✓ Already up to date with remote." })
            ] }) : /* @__PURE__ */ jsx("div", { style: { marginTop: 4, fontSize: 11, color: "var(--text-muted)" }, children: "Checking..." })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", gap: 8, alignItems: "flex-start" }, children: [
          /* @__PURE__ */ jsx("span", { style: {
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 20,
            height: 20,
            borderRadius: "50%",
            fontSize: 11,
            fontWeight: 600,
            flexShrink: 0,
            background: "var(--bg-tertiary)",
            color: "var(--text-muted)",
            border: "1px solid var(--border)"
          }, children: "2" }),
          /* @__PURE__ */ jsxs("div", { style: { paddingTop: 1 }, children: [
            /* @__PURE__ */ jsx("span", { style: { fontWeight: 500, color: "var(--text-primary)" }, children: "Log in to GitHub on the Webflow dashboard" }),
            /* @__PURE__ */ jsxs("div", { style: { marginTop: 4, fontSize: 11, color: "var(--text-muted)" }, children: [
              "Go to your site's Webflow Cloud page and click ",
              /* @__PURE__ */ jsx("strong", { children: '"Log in to GitHub"' }),
              "."
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", gap: 8, alignItems: "flex-start" }, children: [
          /* @__PURE__ */ jsx("span", { style: {
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 20,
            height: 20,
            borderRadius: "50%",
            fontSize: 11,
            fontWeight: 600,
            flexShrink: 0,
            background: "var(--bg-tertiary)",
            color: "var(--text-muted)",
            border: "1px solid var(--border)"
          }, children: "3" }),
          /* @__PURE__ */ jsxs("div", { style: { paddingTop: 1 }, children: [
            /* @__PURE__ */ jsx("span", { style: { fontWeight: 500, color: "var(--text-primary)" }, children: "Select your repository & deploy" }),
            /* @__PURE__ */ jsx("div", { style: { marginTop: 4, fontSize: 11, color: "var(--text-muted)" }, children: "Pick your GitHub repo on the dashboard. Deploys will trigger automatically on every push." })
          ] })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-modal-actions", style: { marginTop: 16 }, children: [
        dashboardUrl && /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: () => actions.openUrl(dashboardUrl), children: "Open Dashboard" }),
        /* @__PURE__ */ jsx("button", { className: "webflow-btn-primary", onClick: onConnected, children: "Done" })
      ] })
    ] }),
    status === "error" && issues.length > 0 && /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6, fontSize: 12 }, children: issues.map((issue, i) => /* @__PURE__ */ jsxs("div", { style: { display: "flex", alignItems: "flex-start", gap: 6, color: "var(--error, #ef4444)" }, children: [
        /* @__PURE__ */ jsx("span", { children: "✗" }),
        " ",
        /* @__PURE__ */ jsx("span", { children: issue })
      ] }, i)) }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-modal-actions", children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, children: "Cancel" }),
        /* @__PURE__ */ jsx("button", { className: "webflow-btn-primary", onClick: runChecks, children: "Re-check" })
      ] })
    ] }),
    status === "error" && issues.length === 0 && /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("div", { style: { color: "var(--error, #ef4444)", fontSize: 12 }, children: errorMessage || "Something went wrong." }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-modal-actions", children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, children: "Cancel" }),
        /* @__PURE__ */ jsx("button", { className: "webflow-btn-primary", onClick: handleConnect, children: "Try Again" })
      ] })
    ] })
  ] });
}
function ConnectedDropdown({ siteId, dashboardUrl, siteUrl, mountPath, onDisconnect, onLogout, mismatchDetected, onReconnect }) {
  const { actions } = usePluginContext();
  const displayUrl = siteUrl || mountPath || "Connected";
  const [mismatchDismissed, setMismatchDismissed] = useState(false);
  return /* @__PURE__ */ jsx("div", { className: "webflow-dropdown", children: /* @__PURE__ */ jsxs("div", { className: "webflow-dropdown-inner", children: [
    mismatchDetected && !mismatchDismissed && /* @__PURE__ */ jsxs("div", { className: "webflow-warning-banner", style: { margin: "4px 8px 4px 8px", fontSize: 11, position: "relative", paddingRight: 20 }, children: [
      /* @__PURE__ */ jsx("span", { children: "You may be logged in with a different Webflow account than the one used to connect this project. " }),
      /* @__PURE__ */ jsx(
        "button",
        {
          onClick: (e) => {
            e.stopPropagation();
            onReconnect();
          },
          style: { background: "none", border: "none", color: "rgb(249, 115, 22)", cursor: "pointer", padding: 0, fontSize: 11, textDecoration: "underline", fontWeight: 500 },
          children: "Reconnect"
        }
      ),
      /* @__PURE__ */ jsx(
        "button",
        {
          onClick: (e) => {
            e.stopPropagation();
            setMismatchDismissed(true);
          },
          style: { position: "absolute", top: 4, right: 6, background: "none", border: "none", cursor: "pointer", padding: 0, fontSize: 12, lineHeight: 1, color: "rgb(249, 115, 22)", opacity: 0.7 },
          title: "Dismiss",
          children: "x"
        }
      )
    ] }),
    /* @__PURE__ */ jsxs(
      "button",
      {
        className: "webflow-dropdown-item",
        onClick: () => siteUrl && actions.openUrl("https://" + siteUrl),
        disabled: !siteUrl,
        title: siteUrl ? siteUrl : "Site URL not available",
        children: [
          /* @__PURE__ */ jsx("span", { className: "webflow-site-url", children: displayUrl }),
          siteUrl && /* @__PURE__ */ jsx(ExternalLinkIcon, {})
        ]
      }
    ),
    /* @__PURE__ */ jsx("div", { className: "webflow-dropdown-separator" }),
    /* @__PURE__ */ jsxs(
      "button",
      {
        className: "webflow-dropdown-item",
        onClick: () => dashboardUrl && actions.openUrl(dashboardUrl),
        disabled: !dashboardUrl,
        title: dashboardUrl ? "Open Webflow Dashboard" : "Dashboard URL not available",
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
        onClick: onDisconnect,
        children: [
          /* @__PURE__ */ jsx(DisconnectIcon, {}),
          /* @__PURE__ */ jsx("span", { children: "Disconnect" })
        ]
      }
    ),
    /* @__PURE__ */ jsx(
      "button",
      {
        className: "webflow-dropdown-item",
        onClick: onLogout,
        children: /* @__PURE__ */ jsx("span", { children: "Log Out" })
      }
    )
  ] }) });
}
function WebflowToolbar() {
  const ctx = usePluginContext();
  const { state, siteId, isLoggingIn, checkStatus, setState, setIsLoggingIn, setSiteId, dashboardUrl, siteDomain, mountPath, setDashboardUrl, setSiteDomain, setMountPath, mismatchDetected, setMismatchDetected } = useWebflowStatus(ctx.shell, ctx.storage, ctx.project);
  const [showModal, setShowModal] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showConfirm, setShowConfirm] = useState(null);
  const handleLogout = useCallback(async () => {
    try {
      await ctx.shell.exec("sh", ["-c", "grep -v '^WEBFLOW_' .env > .env.tmp && mv .env.tmp .env"]);
    } catch {
    }
    setState("not-authenticated");
    setSiteId(null);
    setDashboardUrl(null);
    setSiteDomain(null);
    setMountPath(null);
    setShowDropdown(false);
    await ctx.storage.write({ webflowState: "not-authenticated", webflowSiteId: null, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: null, cachedAt: Date.now() });
  }, [ctx.shell, ctx.storage, setState, setSiteId, setDashboardUrl, setSiteDomain, setMountPath]);
  const handleDisconnect = useCallback(async () => {
    setState("not-linked");
    setShowDropdown(false);
    setShowConfirm(null);
    try {
      const wfResult = await ctx.shell.exec("cat", ["webflow.json"]);
      if (wfResult.exit_code === 0) {
        const config = JSON.parse(wfResult.stdout);
        if (config == null ? void 0 : config.cloud) {
          delete config.cloud.projectId;
          if (config.cloud.mountPath) delete config.cloud.mountPath;
        }
        const jsonContent = JSON.stringify(config, null, 2);
        await ctx.shell.exec("sh", ["-c", `cat > webflow.json << 'WEOF'
${jsonContent}
WEOF`]);
      }
    } catch {
    }
    setDashboardUrl(null);
    setSiteDomain(null);
    setMountPath(null);
    setMismatchDetected(false);
    await ctx.storage.write({ webflowState: "not-linked", webflowSiteId: siteId, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: null, cachedAt: Date.now() });
    ctx.actions.showToast("Disconnected from Webflow Cloud", "success");
  }, [ctx.shell, ctx.storage, ctx.actions, setState, siteId, setDashboardUrl, setSiteDomain, setMountPath, setMismatchDetected]);
  const handleReconnect = useCallback(async () => {
    setState("not-linked");
    setShowDropdown(false);
    try {
      const wfResult = await ctx.shell.exec("cat", ["webflow.json"]);
      if (wfResult.exit_code === 0) {
        const config = JSON.parse(wfResult.stdout);
        if (config == null ? void 0 : config.cloud) {
          delete config.cloud.projectId;
          if (config.cloud.mountPath) delete config.cloud.mountPath;
        }
        const jsonContent = JSON.stringify(config, null, 2);
        await ctx.shell.exec("sh", ["-c", `cat > webflow.json << 'WEOF'
${jsonContent}
WEOF`]);
      }
    } catch {
    }
    setDashboardUrl(null);
    setSiteDomain(null);
    setMountPath(null);
    setMismatchDetected(false);
    await ctx.storage.write({ webflowState: "not-linked", webflowSiteId: siteId, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: null, cachedAt: Date.now() });
    setShowModal(true);
  }, [ctx.shell, ctx.storage, setState, siteId, setDashboardUrl, setSiteDomain, setMountPath, setMismatchDetected]);
  useEffect(() => {
    const style = document.createElement("style");
    style.setAttribute("data-webflow-plugin", "true");
    style.textContent = WEBFLOW_CSS;
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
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
    return /* @__PURE__ */ jsxs("div", { className: "webflow-button-container", children: [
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
      showModal && /* @__PURE__ */ jsx(InstallModal, { onClose: () => setShowModal(false), onInstallComplete: () => checkStatus(), shell: ctx.shell })
    ] });
  }
  if (state === "not-authenticated") {
    return /* @__PURE__ */ jsxs("div", { className: "webflow-button-container", children: [
      /* @__PURE__ */ jsx(
        "button",
        {
          className: `toolbar-icon-btn webflow-button webflow-button-not-auth${isLoggingIn ? " webflow-button-logging-in" : ""}`,
          onClick: (e) => {
            if (e.altKey) {
              handleDevCycle(e);
              return;
            }
            setShowModal(true);
          },
          title: isLoggingIn ? "Logging in to Webflow..." : "Log in to Webflow",
          children: /* @__PURE__ */ jsx(WebflowIcon, {})
        }
      ),
      showModal && /* @__PURE__ */ jsx(AuthModal, { onClose: () => setShowModal(false), onAuthComplete: () => checkStatus(), actions: ctx.actions, setIsLoggingIn })
    ] });
  }
  if (state === "not-linked") {
    return /* @__PURE__ */ jsxs("div", { className: "webflow-button-container", children: [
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
          title: `Webflow: ${siteId || "Authenticated"}`,
          children: /* @__PURE__ */ jsx(WebflowIcon, {})
        }
      ),
      showModal && /* @__PURE__ */ jsx(SetupModal, { onClose: () => setShowModal(false), shell: ctx.shell, actions: ctx.actions, onConnected: () => {
        setShowModal(false);
        checkStatus();
      } })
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
            title: `Webflow: ${siteId || "Connected"}`,
            children: [
              /* @__PURE__ */ jsx(WebflowIcon, {}),
              /* @__PURE__ */ jsx(ConnectedDot, {})
            ]
          }
        ),
        showDropdown && /* @__PURE__ */ jsx(ConnectedDropdown, { siteId, dashboardUrl, siteUrl: siteDomain && mountPath ? siteDomain + mountPath : siteDomain || null, mountPath, onDisconnect: () => {
          setShowDropdown(false);
          setShowConfirm("disconnect");
        }, onLogout: handleLogout, mismatchDetected, onReconnect: handleReconnect }),
        showConfirm === "disconnect" && /* @__PURE__ */ jsx(
          ConfirmModal,
          {
            title: "Disconnect",
            message: "Disconnect from Webflow Cloud? You can reconnect anytime.",
            confirmLabel: "Disconnect",
            onConfirm: handleDisconnect,
            onCancel: () => setShowConfirm(null)
          }
        )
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

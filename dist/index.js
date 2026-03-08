import { jsx, jsxs, Fragment } from "data:text/javascript,export const jsx=window.__SHIPSTUDIO_REACT__.createElement;export const jsxs=window.__SHIPSTUDIO_REACT__.createElement;export const Fragment=window.__SHIPSTUDIO_REACT__.Fragment;";
import { useState, useCallback, useEffect, useRef } from "data:text/javascript,export default window.__SHIPSTUDIO_REACT__;export const useState=window.__SHIPSTUDIO_REACT__.useState;export const useEffect=window.__SHIPSTUDIO_REACT__.useEffect;export const useCallback=window.__SHIPSTUDIO_REACT__.useCallback;export const useMemo=window.__SHIPSTUDIO_REACT__.useMemo;export const useRef=window.__SHIPSTUDIO_REACT__.useRef;export const useContext=window.__SHIPSTUDIO_REACT__.useContext;export const createElement=window.__SHIPSTUDIO_REACT__.createElement;export const Fragment=window.__SHIPSTUDIO_REACT__.Fragment;";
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
function useWebflowStatus(shell, storage, _project) {
  const [state, setState] = useState("loading");
  const [siteId, setSiteId] = useState(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const mountedRef = useRef(true);
  const checkStatus = useCallback(async () => {
    var _a;
    const versionResult = await shell.exec("webflow", ["--version"]);
    if (!mountedRef.current) return;
    if (versionResult.exit_code !== 0) {
      setState("not-installed");
      await storage.write({ webflowState: "not-installed", webflowSiteId: null, cachedAt: Date.now() });
      return;
    }
    const envResult = await shell.exec("cat", [".env"]);
    if (!mountedRef.current) return;
    const hasToken = envResult.exit_code === 0 && envResult.stdout.includes("WEBFLOW_SITE_API_TOKEN=");
    if (!hasToken) {
      setState("not-authenticated");
      setSiteId(null);
      await storage.write({ webflowState: "not-authenticated", webflowSiteId: null, cachedAt: Date.now() });
      return;
    }
    const siteIdMatch = envResult.stdout.match(/WEBFLOW_SITE_ID=(\S+)/);
    const parsedSiteId = siteIdMatch ? siteIdMatch[1] : null;
    if (!mountedRef.current) return;
    setSiteId(parsedSiteId);
    try {
      const wfResult = await shell.exec("cat", ["webflow.json"]);
      if (!mountedRef.current) return;
      if (wfResult.exit_code === 0) {
        const config = JSON.parse(wfResult.stdout);
        if ((_a = config == null ? void 0 : config.cloud) == null ? void 0 : _a.projectId) {
          setState("connected");
          await storage.write({ webflowState: "connected", webflowSiteId: parsedSiteId, cachedAt: Date.now() });
          return;
        }
      }
    } catch {
    }
    if (!mountedRef.current) return;
    setState("not-linked");
    await storage.write({ webflowState: "not-linked", webflowSiteId: parsedSiteId, cachedAt: Date.now() });
  }, [shell, storage]);
  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;
    const init = async () => {
      try {
        const cached = await storage.read();
        if (!cancelled && cached.webflowState) {
          setState(cached.webflowState);
          if (cached.webflowSiteId) {
            setSiteId(cached.webflowSiteId);
          }
        }
      } catch {
      }
      if (!cancelled) {
        await checkStatus();
      }
    };
    init();
    return () => {
      cancelled = true;
      mountedRef.current = false;
    };
  }, [storage, checkStatus]);
  return { state, siteId, isLoggingIn, checkStatus, setState, setIsLoggingIn, setSiteId };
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
function InstallModal({ onClose, onInstallComplete, shell }) {
  const [lockFileWarning, setLockFileWarning] = useState(null);
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    const checkLockFiles = async () => {
      const yarnCheck = await shell.exec("test", ["-f", "yarn.lock"]);
      if (!cancelled && yarnCheck.exit_code === 0) {
        setLockFileWarning("yarn.lock");
        return;
      }
      const pnpmCheck = await shell.exec("test", ["-f", "pnpm-lock.yaml"]);
      if (!cancelled && pnpmCheck.exit_code === 0) {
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
    /* @__PURE__ */ jsx("p", { children: "The Webflow CLI is required to connect your project to Webflow Cloud. Install it globally using npm:" }),
    /* @__PURE__ */ jsx("code", { children: "npm install -g @webflow/webflow-cli" }),
    lockFileWarning && /* @__PURE__ */ jsxs("div", { className: "webflow-warning-banner", style: { marginTop: 12 }, children: [
      "Found ",
      /* @__PURE__ */ jsx("strong", { children: lockFileWarning }),
      ". Webflow Cloud requires npm. Remove the lock file and run ",
      /* @__PURE__ */ jsx("code", { style: { display: "inline", background: "none", border: "none", padding: 0, margin: 0, fontSize: "inherit", color: "inherit" }, children: "npm install" }),
      " before installing the CLI."
    ] }),
    installError && /* @__PURE__ */ jsxs("div", { className: "webflow-error-message", children: [
      /* @__PURE__ */ jsx("strong", { children: "Installation failed:" }),
      " ",
      installError,
      /* @__PURE__ */ jsxs("span", { className: "webflow-error-paste", children: [
        "I tried to install the Webflow CLI but got this error: ",
        installError,
        ". Can you help me install @webflow/webflow-cli globally?"
      ] })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "modal-actions", style: { marginTop: 20 }, children: [
      /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, disabled: installing, children: "Cancel" }),
      /* @__PURE__ */ jsx(
        "button",
        {
          className: "btn-primary",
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
      onAuthComplete();
    } finally {
      setIsLoggingIn(false);
    }
  }, [actions, onAuthComplete, onClose, setIsLoggingIn]);
  return /* @__PURE__ */ jsxs(PlaceholderModal, { title: "Log in to Webflow", onClose, children: [
    /* @__PURE__ */ jsx("p", { children: "You need to authenticate with your Webflow account to connect your project to Webflow Cloud. This will open an interactive login session in the terminal." }),
    /* @__PURE__ */ jsxs("div", { className: "modal-actions", style: { marginTop: 20 }, children: [
      /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onClose, disabled: loggingIn, children: "Cancel" }),
      /* @__PURE__ */ jsx(
        "button",
        {
          className: "btn-primary",
          onClick: handleLogin,
          disabled: loggingIn,
          children: loggingIn ? "Opening terminal..." : "Log In"
        }
      )
    ] })
  ] });
}
const WIZARD_STEPS = ["Framework", "Git", "Connect"];
function StepIndicator({ currentStep }) {
  return /* @__PURE__ */ jsx("div", { className: "webflow-wizard-steps", children: WIZARD_STEPS.map((label, i) => {
    const stepNum = i + 1;
    const isComplete = stepNum < currentStep;
    const isActive = stepNum === currentStep;
    return /* @__PURE__ */ jsxs("div", { style: { display: "flex", alignItems: "center" }, children: [
      i > 0 && /* @__PURE__ */ jsx("div", { className: "webflow-wizard-step-line" }),
      /* @__PURE__ */ jsxs("div", { className: `webflow-wizard-step${isActive ? " webflow-wizard-step-active" : ""}${isComplete ? " webflow-wizard-step-complete" : ""}`, children: [
        /* @__PURE__ */ jsx("span", { className: "webflow-wizard-step-circle", children: isComplete ? "✓" : stepNum }),
        /* @__PURE__ */ jsx("span", { className: "webflow-wizard-step-label", children: label })
      ] })
    ] }, label);
  }) });
}
function FrameworkStep({ shell, onNext }) {
  const [result, setResult] = useState({ status: "loading" });
  const mountedRef = useRef(true);
  const runDetection = useCallback(async () => {
    setResult({ status: "loading" });
    const pkgResult = await shell.exec("cat", ["package.json"]);
    if (!mountedRef.current) return;
    if (pkgResult.exit_code !== 0) {
      setResult({ status: "error", message: "No package.json found in project root. Make sure you are in the correct project directory." });
      return;
    }
    let pkg;
    try {
      pkg = JSON.parse(pkgResult.stdout);
    } catch {
      setResult({ status: "error", message: "Failed to parse package.json. The file may be malformed." });
      return;
    }
    const deps = { ...pkg.dependencies || {}, ...pkg.devDependencies || {} };
    let framework = null;
    let version = "";
    if (deps["next"]) {
      framework = "nextjs";
      version = deps["next"];
      const cleaned = version.replace(/[\^~>=<\s]/g, "");
      const major = parseInt(cleaned.split(".")[0], 10);
      if (!isNaN(major) && major < 15) {
        setResult({
          status: "error",
          framework: "nextjs",
          version,
          message: `Next.js ${version} detected — Webflow Cloud requires 15+. Update with: npm install next@latest`
        });
        return;
      }
    } else if (deps["astro"]) {
      framework = "astro";
      version = deps["astro"];
    }
    if (!framework) {
      setResult({
        status: "error",
        message: "No supported framework found. Webflow Cloud requires Next.js 15+ or Astro."
      });
      return;
    }
    if (!mountedRef.current) return;
    let config = {};
    const existingResult = await shell.exec("cat", ["webflow.json"]);
    if (!mountedRef.current) return;
    if (existingResult.exit_code === 0) {
      try {
        config = JSON.parse(existingResult.stdout);
      } catch {
      }
    }
    if (!config.cloud) config.cloud = {};
    config.cloud.framework = framework;
    const jsonContent = JSON.stringify(config, null, 2);
    await shell.exec("sh", ["-c", `cat > webflow.json << 'WEOF'
${jsonContent}
WEOF`]);
    if (!mountedRef.current) return;
    const displayName = framework === "nextjs" ? "Next.js" : "Astro";
    const cleanVersion = version.replace(/[\^~>=<\s]/g, "");
    setResult({
      status: "success",
      framework,
      version,
      message: `Detected ${displayName} ${cleanVersion}. webflow.json configured with framework: ${framework}`
    });
  }, [shell]);
  useEffect(() => {
    mountedRef.current = true;
    runDetection();
    return () => {
      mountedRef.current = false;
    };
  }, [runDetection]);
  return /* @__PURE__ */ jsxs("div", { children: [
    result.status === "loading" && /* @__PURE__ */ jsx("div", { className: "webflow-check-status", children: "Checking framework..." }),
    result.status === "error" && /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("div", { className: "webflow-warning-banner", children: result.message }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-wizard-footer", children: [
        /* @__PURE__ */ jsx("span", {}),
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", gap: 8 }, children: [
          /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: runDetection, children: "Re-check" }),
          /* @__PURE__ */ jsx("button", { className: "btn-primary", disabled: true, children: "Next" })
        ] })
      ] })
    ] }),
    result.status === "success" && /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("div", { className: "webflow-success-message", children: result.message }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-wizard-footer", children: [
        /* @__PURE__ */ jsx("span", {}),
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", gap: 8 }, children: [
          /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: runDetection, children: "Re-check" }),
          /* @__PURE__ */ jsx("button", { className: "btn-primary", onClick: () => result.framework && onNext(result.framework), children: "Next" })
        ] })
      ] })
    ] })
  ] });
}
function GitCheckStep({ shell, onNext, onBack }) {
  const [result, setResult] = useState({ status: "loading" });
  const mountedRef = useRef(true);
  const runCheck = useCallback(async () => {
    setResult({ status: "loading" });
    const remoteResult = await shell.exec("git", ["remote", "-v"]);
    if (!mountedRef.current) return;
    if (remoteResult.exit_code !== 0) {
      setResult({
        status: "error",
        message: "Not a git repository. Initialize with: git init"
      });
      return;
    }
    const lines = remoteResult.stdout.split("\n").filter((l) => l.trim());
    const githubLine = lines.find((l) => l.includes("github.com"));
    if (githubLine) {
      const urlMatch = githubLine.match(/\t(.+)\s+\(/);
      const url = urlMatch ? urlMatch[1] : "github.com";
      setResult({
        status: "success",
        remoteUrl: url,
        message: `GitHub remote found: ${url}`
      });
      return;
    }
    const hasGitlab = lines.some((l) => l.includes("gitlab.com"));
    const hasBitbucket = lines.some((l) => l.includes("bitbucket.org"));
    if (hasGitlab) {
      setResult({
        status: "error",
        message: "Webflow Cloud requires a GitHub repository. Your remote points to GitLab. Push your code to GitHub and add a GitHub remote."
      });
      return;
    }
    if (hasBitbucket) {
      setResult({
        status: "error",
        message: "Webflow Cloud requires a GitHub repository. Your remote points to Bitbucket. Push your code to GitHub and add a GitHub remote."
      });
      return;
    }
    if (lines.length === 0) {
      setResult({
        status: "error",
        message: "No git remote found. Add one with: git remote add origin https://github.com/your-user/your-repo.git"
      });
    } else {
      setResult({
        status: "error",
        message: "No GitHub remote found. Add one with: git remote add origin https://github.com/your-user/your-repo.git"
      });
    }
  }, [shell]);
  useEffect(() => {
    mountedRef.current = true;
    runCheck();
    return () => {
      mountedRef.current = false;
    };
  }, [runCheck]);
  return /* @__PURE__ */ jsxs("div", { children: [
    result.status === "loading" && /* @__PURE__ */ jsx("div", { className: "webflow-check-status", children: "Checking git remote..." }),
    result.status === "error" && /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("div", { className: "webflow-warning-banner", children: result.message }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-wizard-footer", children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onBack, children: "Back" }),
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", gap: 8 }, children: [
          /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: runCheck, children: "Re-check" }),
          /* @__PURE__ */ jsx("button", { className: "btn-primary", disabled: true, children: "Next" })
        ] })
      ] })
    ] }),
    result.status === "success" && /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("div", { className: "webflow-success-message", children: result.message }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-wizard-footer", children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onBack, children: "Back" }),
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", gap: 8 }, children: [
          /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: runCheck, children: "Re-check" }),
          /* @__PURE__ */ jsx("button", { className: "btn-primary", onClick: onNext, children: "Next" })
        ] })
      ] })
    ] })
  ] });
}
function ConnectStep({ shell, actions, onBack, onConnected, framework }) {
  const [phase, setPhase] = useState("initial");
  const [connectionData, setConnectionData] = useState({ siteId: null, projectId: null });
  const [errorMessage, setErrorMessage] = useState("");
  const [mountPath, setMountPath] = useState("/app");
  const [configPhase, setConfigPhase] = useState("none");
  const [existingBasePath, setExistingBasePath] = useState(null);
  const [configFile, setConfigFile] = useState(null);
  const [configMessage, setConfigMessage] = useState("");
  const [manualInstructions, setManualInstructions] = useState("");
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const detectConnection = useCallback(async () => {
    var _a;
    let siteId = null;
    let projectId = null;
    try {
      const envResult = await shell.exec("cat", [".env"]);
      if (envResult.exit_code === 0) {
        const match = envResult.stdout.match(/WEBFLOW_SITE_ID=(\S+)/);
        if (match) siteId = match[1];
      }
    } catch {
    }
    try {
      const wfResult = await shell.exec("cat", ["webflow.json"]);
      if (wfResult.exit_code === 0) {
        const config = JSON.parse(wfResult.stdout);
        if ((_a = config == null ? void 0 : config.cloud) == null ? void 0 : _a.projectId) projectId = config.cloud.projectId;
      }
    } catch {
    }
    const success = !!(siteId || projectId);
    return { success, siteId, projectId };
  }, [shell]);
  const handleConnect = useCallback(async () => {
    var _a;
    setPhase("waiting");
    setErrorMessage("");
    try {
      await actions.openTerminal("webflow", ["cloud", "init"]);
    } catch {
    }
    if (!mountedRef.current) return;
    const result = await detectConnection();
    if (!mountedRef.current) return;
    if (result.success) {
      setConnectionData({ siteId: result.siteId, projectId: result.projectId });
      setPhase("success");
      setConfigPhase("input");
      try {
        const wfResult = await shell.exec("cat", ["webflow.json"]);
        if (wfResult.exit_code === 0) {
          const config = JSON.parse(wfResult.stdout);
          if ((_a = config == null ? void 0 : config.cloud) == null ? void 0 : _a.mountPath) {
            setMountPath(config.cloud.mountPath);
          }
        }
      } catch {
      }
    } else {
      setPhase("error");
      setErrorMessage("Connection was not completed. The terminal may have been closed before setup finished.");
    }
  }, [actions, detectConnection, shell]);
  const handleReset = useCallback(() => {
    setPhase("initial");
    setErrorMessage("");
    setConfigPhase("none");
  }, []);
  const applyMountPathConfig = useCallback(async (path) => {
    setConfigPhase("applying");
    const configFiles = framework === "nextjs" ? ["next.config.ts", "next.config.mjs", "next.config.js"] : ["astro.config.mjs", "astro.config.js", "astro.config.ts"];
    let foundFile = null;
    for (const f of configFiles) {
      const check = await shell.exec("test", ["-f", f]);
      if (check.exit_code === 0) {
        foundFile = f;
        break;
      }
    }
    if (!mountedRef.current) return;
    if (!foundFile) {
      const configName = framework === "nextjs" ? "next.config.js" : "astro.config.mjs";
      const snippet = framework === "nextjs" ? `// ${configName}
const nextConfig = {
  basePath: '${path}',
  assetPrefix: '${path}',
};
export default nextConfig;` : `// ${configName}
import { defineConfig } from 'astro/config';
export default defineConfig({
  base: '${path}',
  build: { assetsPrefix: '${path}' },
});`;
      setManualInstructions(`No config file found. Create ${configName} with:

${snippet}`);
      setConfigPhase("manual");
      return;
    }
    setConfigFile(foundFile);
    const readResult = await shell.exec("cat", [foundFile]);
    if (!mountedRef.current) return;
    if (readResult.exit_code !== 0) {
      setManualInstructions(`Could not read ${foundFile}. Add basePath: '${path}' manually.`);
      setConfigPhase("manual");
      return;
    }
    const content = readResult.stdout;
    const basePathPattern = framework === "nextjs" ? /basePath\s*:\s*['"]([^'"]+)['"]/ : /base\s*:\s*['"]([^'"]+)['"]/;
    const existingMatch = content.match(basePathPattern);
    if (existingMatch && existingMatch[1] !== path) {
      setExistingBasePath(existingMatch[1]);
      setConfigPhase("conflict");
      return;
    }
    await writeConfigFile(foundFile, content, path);
  }, [framework, shell]);
  const writeConfigFile = useCallback(async (file, content, path) => {
    setConfigPhase("applying");
    let modified = content;
    let applied = false;
    if (framework === "nextjs") {
      if (/basePath\s*:/.test(content)) {
        modified = content.replace(/basePath\s*:\s*['"][^'"]*['"]/, `basePath: '${path}'`);
        modified = modified.replace(/assetPrefix\s*:\s*['"][^'"]*['"]/, `assetPrefix: '${path}'`);
        if (!/assetPrefix\s*:/.test(modified)) {
          modified = modified.replace(/basePath\s*:\s*'[^']*'/, `basePath: '${path}',
  assetPrefix: '${path}'`);
        }
        applied = true;
      } else {
        const patterns = [
          /const\s+nextConfig\s*(?::\s*NextConfig\s*)?=\s*\{/,
          /export\s+default\s*\{/,
          /module\.exports\s*=\s*\{/
        ];
        for (const pat of patterns) {
          if (pat.test(modified)) {
            modified = modified.replace(pat, (match) => `${match}
  basePath: '${path}',
  assetPrefix: '${path}',`);
            applied = true;
            break;
          }
        }
      }
    } else {
      if (/base\s*:/.test(content)) {
        modified = content.replace(/base\s*:\s*['"][^'"]*['"]/, `base: '${path}'`);
        if (/build\s*:\s*\{[^}]*assetsPrefix/.test(modified)) {
          modified = modified.replace(/assetsPrefix\s*:\s*['"][^'"]*['"]/, `assetsPrefix: '${path}'`);
        } else if (!/assetsPrefix/.test(modified)) {
          modified = modified.replace(/base\s*:\s*'[^']*'/, `base: '${path}',
  build: { assetsPrefix: '${path}' }`);
        }
        applied = true;
      } else {
        const defineConfigPat = /defineConfig\s*\(\s*\{/;
        if (defineConfigPat.test(modified)) {
          modified = modified.replace(defineConfigPat, (match) => `${match}
  base: '${path}',
  build: { assetsPrefix: '${path}' },`);
          applied = true;
        }
      }
    }
    if (!applied) {
      const snippet = framework === "nextjs" ? `basePath: '${path}',
  assetPrefix: '${path}',` : `base: '${path}',
  build: { assetsPrefix: '${path}' },`;
      setManualInstructions(`Could not auto-modify ${file}. Add these properties manually:

${snippet}`);
      setConfigPhase("manual");
      return;
    }
    const escaped = modified.replace(/'/g, "'\\''");
    const writeResult = await shell.exec("sh", ["-c", `printf '%s' '${escaped}' > '${file}'`]);
    if (!mountedRef.current) return;
    if (writeResult.exit_code !== 0) {
      setManualInstructions(`Failed to write ${file}. Apply changes manually.`);
      setConfigPhase("manual");
      return;
    }
    const propName = framework === "nextjs" ? "basePath" : "base";
    const prefixName = framework === "nextjs" ? "assetPrefix" : "build.assetsPrefix";
    setConfigMessage(`Updated ${file}: ${propName} = ${path}, ${prefixName} = ${path}`);
    setConfigPhase("done");
  }, [framework, shell]);
  const handleApplyMountPath = useCallback(async () => {
    await applyMountPathConfig(mountPath);
  }, [applyMountPathConfig, mountPath]);
  const handleKeepExisting = useCallback(() => {
    setConfigMessage(`Kept existing ${framework === "nextjs" ? "basePath" : "base"}: ${existingBasePath}`);
    setConfigPhase("done");
  }, [existingBasePath, framework]);
  const handleOverwrite = useCallback(async () => {
    if (!configFile) return;
    const readResult = await shell.exec("cat", [configFile]);
    if (readResult.exit_code === 0) {
      await writeConfigFile(configFile, readResult.stdout, mountPath);
    }
  }, [configFile, mountPath, shell, writeConfigFile]);
  useEffect(() => {
    if (configPhase === "done" || configPhase === "manual") {
      const timer = setTimeout(() => {
        if (mountedRef.current) onConnected();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [configPhase, onConnected]);
  if (phase === "initial") {
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("p", { style: { fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }, children: "Connect your GitHub repository to Webflow Cloud. This will open an interactive terminal where you can select your Webflow site." }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-wizard-footer", children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onBack, children: "Back" }),
        /* @__PURE__ */ jsx("button", { className: "btn-primary", onClick: handleConnect, children: "Connect" })
      ] })
    ] });
  }
  if (phase === "waiting") {
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("div", { className: "webflow-check-status", children: "Waiting for Webflow Cloud setup to complete..." }),
      /* @__PURE__ */ jsx("p", { style: { fontSize: 12, color: "var(--text-muted)", marginTop: 8 }, children: "Complete the setup in the terminal below." }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-wizard-footer", children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", disabled: true, children: "Back" }),
        /* @__PURE__ */ jsx("button", { className: "btn-primary", disabled: true, children: "Connecting..." })
      ] })
    ] });
  }
  if (phase === "error") {
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("div", { className: "webflow-error-message", children: errorMessage }),
      /* @__PURE__ */ jsx("span", { className: "webflow-error-paste", children: "I tried to run webflow cloud init but the connection was not established. Can you help me connect my project to Webflow Cloud?" }),
      /* @__PURE__ */ jsxs("div", { className: "webflow-wizard-footer", children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: onBack, children: "Back" }),
        /* @__PURE__ */ jsx("button", { className: "btn-primary", onClick: handleReset, children: "Try Again" })
      ] })
    ] });
  }
  return /* @__PURE__ */ jsxs("div", { children: [
    /* @__PURE__ */ jsxs("div", { className: "webflow-success-message", children: [
      "Connected to Webflow Cloud!",
      connectionData.siteId ? ` Site: ${connectionData.siteId}` : ""
    ] }),
    configPhase === "input" && /* @__PURE__ */ jsxs("div", { style: { marginTop: 12 }, children: [
      /* @__PURE__ */ jsx("label", { style: { display: "block", fontSize: 12, color: "var(--text-secondary)", marginBottom: 4 }, children: "Mount path for your site:" }),
      /* @__PURE__ */ jsxs("div", { style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ jsx(
          "input",
          {
            type: "text",
            value: mountPath,
            onChange: (e) => setMountPath(e.target.value),
            style: {
              flex: 1,
              padding: "6px 10px",
              fontSize: 13,
              fontFamily: "monospace",
              background: "var(--bg-tertiary)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              color: "var(--text-primary)"
            }
          }
        ),
        /* @__PURE__ */ jsx("button", { className: "btn-primary", onClick: handleApplyMountPath, children: "Apply" })
      ] })
    ] }),
    configPhase === "conflict" && /* @__PURE__ */ jsxs("div", { style: { marginTop: 12 }, children: [
      /* @__PURE__ */ jsxs("div", { className: "webflow-warning-banner", children: [
        framework === "nextjs" ? "basePath" : "base",
        ": ",
        existingBasePath,
        " → ",
        mountPath
      ] }),
      /* @__PURE__ */ jsxs("div", { style: { display: "flex", gap: 8, marginTop: 8 }, children: [
        /* @__PURE__ */ jsx("button", { className: "webflow-btn", onClick: handleKeepExisting, children: "Keep Existing" }),
        /* @__PURE__ */ jsx("button", { className: "btn-primary", onClick: handleOverwrite, children: "Update" })
      ] })
    ] }),
    configPhase === "applying" && /* @__PURE__ */ jsx("div", { className: "webflow-check-status", style: { marginTop: 12 }, children: "Updating config..." }),
    configPhase === "done" && /* @__PURE__ */ jsxs("div", { className: "webflow-success-message", style: { marginTop: 12 }, children: [
      configMessage,
      " — Setup complete!"
    ] }),
    configPhase === "manual" && /* @__PURE__ */ jsxs("div", { style: { marginTop: 12 }, children: [
      /* @__PURE__ */ jsx("div", { className: "webflow-warning-banner", children: manualInstructions }),
      /* @__PURE__ */ jsx("p", { style: { fontSize: 11, color: "var(--text-muted)", marginTop: 8 }, children: "Setup will complete automatically..." })
    ] })
  ] });
}
function SetupModal({ onClose, shell, actions, onConnected }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [detectedFramework, setDetectedFramework] = useState("nextjs");
  const handleFrameworkNext = useCallback((framework) => {
    setDetectedFramework(framework);
    setCurrentStep(2);
  }, []);
  const handleNext = useCallback(() => {
    setCurrentStep((s) => Math.min(s + 1, 3));
  }, []);
  const handleBack = useCallback(() => {
    setCurrentStep((s) => Math.max(s - 1, 1));
  }, []);
  return /* @__PURE__ */ jsxs(PlaceholderModal, { title: "Connect to Webflow Cloud", onClose, children: [
    /* @__PURE__ */ jsx(StepIndicator, { currentStep }),
    /* @__PURE__ */ jsxs("div", { className: "webflow-wizard-body", children: [
      currentStep === 1 && /* @__PURE__ */ jsx(FrameworkStep, { shell, onNext: handleFrameworkNext }),
      currentStep === 2 && /* @__PURE__ */ jsx(GitCheckStep, { shell, onNext: handleNext, onBack: handleBack }),
      currentStep === 3 && /* @__PURE__ */ jsx(
        ConnectStep,
        {
          shell,
          actions,
          onBack: handleBack,
          onConnected,
          framework: detectedFramework
        }
      )
    ] })
  ] });
}
function ConnectedDropdown({ siteId, onLogout }) {
  return /* @__PURE__ */ jsx("div", { className: "webflow-dropdown", children: /* @__PURE__ */ jsxs("div", { className: "webflow-dropdown-inner", children: [
    /* @__PURE__ */ jsx("div", { className: "webflow-dropdown-item", children: /* @__PURE__ */ jsx("span", { className: "webflow-site-url", children: siteId || "Connected" }) }),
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
        onClick: onLogout,
        children: [
          /* @__PURE__ */ jsx(DisconnectIcon, {}),
          /* @__PURE__ */ jsx("span", { children: "Log Out" })
        ]
      }
    )
  ] }) });
}
function WebflowToolbar() {
  const ctx = usePluginContext();
  const { state, siteId, isLoggingIn, checkStatus, setState, setIsLoggingIn, setSiteId } = useWebflowStatus(ctx.shell, ctx.storage, ctx.project);
  const [showModal, setShowModal] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const handleLogout = useCallback(async () => {
    try {
      await ctx.shell.exec("sh", ["-c", "grep -v '^WEBFLOW_' .env > .env.tmp && mv .env.tmp .env"]);
    } catch {
    }
    setState("not-authenticated");
    setSiteId(null);
    setShowDropdown(false);
    await ctx.storage.write({ webflowState: "not-authenticated", webflowSiteId: null, cachedAt: Date.now() });
  }, [ctx.shell, ctx.storage, setState, setSiteId]);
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
      showModal && /* @__PURE__ */ jsx(InstallModal, { onClose: () => setShowModal(false), onInstallComplete: () => checkStatus(), shell: ctx.shell })
    ] });
  }
  if (state === "not-authenticated") {
    return /* @__PURE__ */ jsxs(Fragment, { children: [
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
        showDropdown && /* @__PURE__ */ jsx(ConnectedDropdown, { siteId, onLogout: handleLogout })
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

import { useState, useEffect, useCallback, useRef } from 'react';

// =============================================================================
// Plugin Context
// =============================================================================

interface PluginContextValue {
  pluginId: string;
  project: {
    name: string;
    path: string;
    currentBranch: string;
    hasUncommittedChanges: boolean;
  } | null;
  actions: {
    showToast: (message: string, type?: 'success' | 'error') => void;
    refreshGitStatus: () => void;
    refreshBranches: () => void;
    focusTerminal: () => void;
    openTerminal: (command: string, args: string[], options?: { title?: string }) => Promise<number | null>;
    openUrl: (url: string) => void;
  };
  shell: {
    exec: (command: string, args: string[], options?: { timeout?: number }) => Promise<{
      stdout: string; stderr: string; exit_code: number;
    }>;
  };
  storage: {
    read: () => Promise<Record<string, unknown>>;
    write: (data: Record<string, unknown>) => Promise<void>;
  };
  invoke: {
    call: <T = unknown>(command: string, args?: Record<string, unknown>) => Promise<T>;
  };
  theme: {
    bgPrimary: string; bgSecondary: string; bgTertiary: string;
    textPrimary: string; textSecondary: string; textMuted: string;
    border: string; accent: string; accentHover: string;
    action: string; actionHover: string; actionText: string;
    error: string; success: string;
  };
}

export function usePluginContext(): PluginContextValue {
  const React = (window as any).__SHIPSTUDIO_REACT__;
  const CtxRef = (window as any).__SHIPSTUDIO_PLUGIN_CONTEXT_REF__;
  if (CtxRef && React?.useContext) {
    const ctx = React.useContext(CtxRef) as PluginContextValue | null;
    if (ctx) return ctx;
  }
  throw new Error('Plugin context not available.');
}

export function useShell() {
  return usePluginContext().shell;
}

export function useToast() {
  return usePluginContext().actions.showToast;
}

export function usePluginStorage() {
  return usePluginContext().storage;
}

export function useAppActions() {
  return usePluginContext().actions;
}

export function useTheme() {
  return usePluginContext().theme;
}

// =============================================================================
// Types
// =============================================================================

type WebflowState = 'loading' | 'not-installed' | 'not-authenticated' | 'not-linked' | 'connected';

const WEBFLOW_STATES: WebflowState[] = ['loading', 'not-installed', 'not-authenticated', 'not-linked', 'connected'];

// =============================================================================
// Token Hashing Helper
// =============================================================================

async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// =============================================================================
// Webflow Status Hook
// =============================================================================

function useWebflowStatus(
  shell: PluginContextValue['shell'],
  storage: PluginContextValue['storage'],
  _project: PluginContextValue['project']
) {
  const [state, setState] = useState<WebflowState>('loading');
  const [siteId, setSiteId] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [dashboardUrl, setDashboardUrl] = useState<string | null>(null);
  const [siteDomain, setSiteDomain] = useState<string | null>(null);
  const [mountPath, setMountPath] = useState<string | null>(null);
  const [mismatchDetected, setMismatchDetected] = useState(false);
  const mountedRef = useRef(true);

  const checkStatus = useCallback(async () => {
    // Read cached storage to preserve connectedTokenHash across state transitions
    let cachedTokenHash: string | undefined;
    try {
      const cached = await storage.read();
      cachedTokenHash = cached.connectedTokenHash as string | undefined;
    } catch {
      // No cached state
    }
    // 1. Check CLI installed
    const versionResult = await shell.exec('webflow', ['--version']);
    if (!mountedRef.current) return;
    if (versionResult.exit_code !== 0) {
      setState('not-installed');
      await storage.write({ webflowState: 'not-installed', webflowSiteId: null, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: cachedTokenHash || null, cachedAt: Date.now() });
      return;
    }

    // 2. Check auth via .env file
    const envResult = await shell.exec('cat', ['.env']);
    if (!mountedRef.current) return;
    const hasToken = envResult.exit_code === 0 &&
      envResult.stdout.includes('WEBFLOW_SITE_API_TOKEN=');

    if (!hasToken) {
      setState('not-authenticated');
      setSiteId(null);
      await storage.write({ webflowState: 'not-authenticated', webflowSiteId: null, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: cachedTokenHash || null, cachedAt: Date.now() });
      return;
    }

    // 3. Parse site ID if present
    const siteIdMatch = envResult.stdout.match(/WEBFLOW_SITE_ID=(\S+)/);
    const parsedSiteId = siteIdMatch ? siteIdMatch[1] : null;
    if (!mountedRef.current) return;
    setSiteId(parsedSiteId);

    // 4. Check webflow.json for cloud.projectId to distinguish connected from not-linked
    try {
      const wfResult = await shell.exec('cat', ['webflow.json']);
      if (!mountedRef.current) return;
      if (wfResult.exit_code === 0) {
        const config = JSON.parse(wfResult.stdout);
        if (config?.cloud?.projectId) {
          const connDashboardUrl = config?.cloud?.dashboardUrl || (parsedSiteId ? `https://webflow.com/dashboard/sites/${parsedSiteId}` : null);
          const connSiteDomain = config?.cloud?.siteUrl || config?.cloud?.domain || null;
          const connMountPath = config?.cloud?.mountPath || null;
          setDashboardUrl(connDashboardUrl);
          setSiteDomain(connSiteDomain);
          setMountPath(connMountPath);
          setState('connected');

          // Token hash comparison for mismatch detection
          const tokenMatch = envResult.stdout.match(/WEBFLOW_SITE_API_TOKEN=["']?(\S+?)["']?\s*$/m);
          const tokenValue = tokenMatch ? tokenMatch[1] : null;
          let hashToStore = cachedTokenHash || null;

          if (tokenValue) {
            const currentHash = await hashToken(tokenValue);
            if (cachedTokenHash && cachedTokenHash !== currentHash) {
              setMismatchDetected(true);
            } else {
              setMismatchDetected(false);
            }
            // On first connect (no stored hash), store the current hash
            if (!cachedTokenHash) {
              hashToStore = currentHash;
            }
          } else {
            setMismatchDetected(false);
          }

          await storage.write({ webflowState: 'connected', webflowSiteId: parsedSiteId, dashboardUrl: connDashboardUrl, siteDomain: connSiteDomain, mountPath: connMountPath, connectedTokenHash: hashToStore, cachedAt: Date.now() });
          return;
        }
      }
    } catch {
      // webflow.json missing or malformed -- fall through to not-linked
    }

    if (!mountedRef.current) return;
    setState('not-linked');
    await storage.write({ webflowState: 'not-linked', webflowSiteId: parsedSiteId, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: cachedTokenHash || null, cachedAt: Date.now() });
  }, [shell, storage]);

  // On mount: restore cached state, then verify in background
  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    const init = async () => {
      // Read cached state for fast startup
      try {
        const cached = await storage.read();
        if (!cancelled && cached.webflowState) {
          setState(cached.webflowState as WebflowState);
          if (cached.webflowSiteId) {
            setSiteId(cached.webflowSiteId as string);
          }
          if (cached.dashboardUrl) setDashboardUrl(cached.dashboardUrl as string);
          if (cached.siteDomain) setSiteDomain(cached.siteDomain as string);
          if (cached.mountPath) setMountPath(cached.mountPath as string);
        }
      } catch {
        // No cached state, stay loading
      }

      // Verify in background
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

  return { state, siteId, isLoggingIn, checkStatus, setState, setIsLoggingIn, setSiteId, dashboardUrl, siteDomain, mountPath, setDashboardUrl, setSiteDomain, setMountPath, mismatchDetected, setMismatchDetected };
}

// =============================================================================
// CSS
// =============================================================================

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

// =============================================================================
// Icons
// =============================================================================

function WebflowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.802 8.56s-1.946 6.103-2.105 6.607a4778.8 4778.8 0 0 0-1.484-11.473c-3.316 0-5.089 2.36-6.026 4.851l-2.565 6.637c-.015-.476-.36-6.565-.36-6.565-.204-3.052-3-4.91-5.262-4.91l2.739 16.6c3.474-.015 5.347-2.361 6.328-4.852 0 0 2.09-5.398 2.176-5.643.015.23 1.5 10.494 1.5 10.494 3.488 0 5.362-2.202 6.37-4.606L24 3.708c-3.445 0-5.261 2.346-6.198 4.851Z" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

function DisconnectIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

// =============================================================================
// Badge Components
// =============================================================================

function WarningBadge() {
  return <span className="webflow-badge-warning" />;
}

function ConnectedDot() {
  return <span className="webflow-badge-connected" />;
}

// =============================================================================
// Modal Components
// =============================================================================

function PlaceholderModal({ title, children, onClose }: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal webflow-modal" onClick={(e) => e.stopPropagation()}>
        <div className="webflow-modal-header">
          <span>{title}</span>
          <button onClick={onClose} aria-label="Close">&times;</button>
        </div>
        <div className="webflow-modal-body">
          {children}
        </div>
      </div>
    </div>
  );
}

function InstallModal({ onClose, onInstallComplete, shell }: {
  onClose: () => void;
  onInstallComplete: () => void;
  shell: PluginContextValue['shell'];
}) {
  const [lockFileWarning, setLockFileWarning] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);

  // Check for incompatible lock files on mount
  useEffect(() => {
    let cancelled = false;
    const checkLockFiles = async () => {
      const yarnCheck = await shell.exec('test', ['-f', 'yarn.lock']);
      if (!cancelled && yarnCheck.exit_code === 0) {
        setLockFileWarning('yarn.lock');
        return;
      }
      const pnpmCheck = await shell.exec('test', ['-f', 'pnpm-lock.yaml']);
      if (!cancelled && pnpmCheck.exit_code === 0) {
        setLockFileWarning('pnpm-lock.yaml');
      }
    };
    checkLockFiles();
    return () => { cancelled = true; };
  }, [shell]);

  const handleInstall = useCallback(async () => {
    setInstalling(true);
    setInstallError(null);
    try {
      const result = await shell.exec('npm', ['install', '-g', '@webflow/webflow-cli']);
      if (result.exit_code !== 0) {
        const errorMsg = result.stderr || result.stdout || 'Installation failed';
        setInstallError(errorMsg);
        return;
      }
      // Success: auto-advance
      onInstallComplete();
      onClose();
    } catch (err) {
      setInstallError(String(err));
    } finally {
      setInstalling(false);
    }
  }, [shell, onInstallComplete, onClose]);

  return (
    <PlaceholderModal title="Install Webflow CLI" onClose={onClose}>
      <p>
        The Webflow CLI is required to connect your project to Webflow Cloud.
        Install it globally using npm:
      </p>
      <code>npm install -g @webflow/webflow-cli</code>

      {lockFileWarning && (
        <div className="webflow-warning-banner" style={{ marginTop: 12 }}>
          Found <strong>{lockFileWarning}</strong>. Webflow Cloud requires npm. Remove the lock file and run <code style={{ display: 'inline', background: 'none', border: 'none', padding: 0, margin: 0, fontSize: 'inherit', color: 'inherit' }}>npm install</code> before installing the CLI.
        </div>
      )}

      {installError && (
        <div className="webflow-error-message">
          <strong>Installation failed:</strong> {installError}
          <span className="webflow-error-paste">
            I tried to install the Webflow CLI but got this error: {installError}. Can you help me install @webflow/webflow-cli globally?
          </span>
        </div>
      )}

      <div className="modal-actions" style={{ marginTop: 20 }}>
        <button className="webflow-btn" onClick={onClose} disabled={installing}>Cancel</button>
        <button
          className="btn-primary"
          disabled={!!lockFileWarning || installing}
          onClick={handleInstall}
        >
          {installing ? 'Installing...' : 'Install CLI'}
        </button>
      </div>
    </PlaceholderModal>
  );
}

function AuthModal({ onClose, onAuthComplete, actions, setIsLoggingIn }: {
  onClose: () => void;
  onAuthComplete: () => void;
  actions: PluginContextValue['actions'];
  setIsLoggingIn: (v: boolean) => void;
}) {
  const [loggingIn, setLoggingIn] = useState(false);

  const handleLogin = useCallback(async () => {
    setLoggingIn(true);
    setIsLoggingIn(true);
    onClose();
    try {
      await actions.openTerminal('webflow', ['auth', 'login'], { title: 'Webflow Account' });
      // Terminal closed -- re-check auth status
      onAuthComplete();
    } finally {
      setIsLoggingIn(false);
    }
  }, [actions, onAuthComplete, onClose, setIsLoggingIn]);

  return (
    <PlaceholderModal title="Log in to Webflow" onClose={onClose}>
      <p>
        You need to authenticate with your Webflow account to connect your
        project to Webflow Cloud. This will open an interactive login session
        in the terminal.
      </p>
      <div className="modal-actions" style={{ marginTop: 20 }}>
        <button className="webflow-btn" onClick={onClose} disabled={loggingIn}>Cancel</button>
        <button
          className="btn-primary"
          onClick={handleLogin}
          disabled={loggingIn}
        >
          {loggingIn ? 'Opening terminal...' : 'Log In'}
        </button>
      </div>
    </PlaceholderModal>
  );
}

// =============================================================================
// Step Indicator
// =============================================================================

const WIZARD_STEPS = ['Framework', 'Git', 'Connect'] as const;

function StepIndicator({ currentStep }: { currentStep: number }) {
  return (
    <div className="webflow-wizard-steps">
      {WIZARD_STEPS.map((label, i) => {
        const stepNum = i + 1;
        const isComplete = stepNum < currentStep;
        const isActive = stepNum === currentStep;
        return (
          <div key={label} style={{ display: 'flex', alignItems: 'center' }}>
            {i > 0 && <div className="webflow-wizard-step-line" />}
            <div className={`webflow-wizard-step${isActive ? ' webflow-wizard-step-active' : ''}${isComplete ? ' webflow-wizard-step-complete' : ''}`}>
              <span className="webflow-wizard-step-circle">
                {isComplete ? '\u2713' : stepNum}
              </span>
              <span className="webflow-wizard-step-label">{label}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// =============================================================================
// Framework Check Step (Step 1)
// =============================================================================

type FrameworkResult = {
  status: 'loading' | 'success' | 'error';
  framework?: 'nextjs' | 'astro';
  version?: string;
  message?: string;
};

function FrameworkStep({ shell, onNext }: {
  shell: PluginContextValue['shell'];
  onNext: (framework: 'nextjs' | 'astro') => void;
}) {
  const [result, setResult] = useState<FrameworkResult>({ status: 'loading' });
  const mountedRef = useRef(true);

  const runDetection = useCallback(async () => {
    setResult({ status: 'loading' });

    // 1. Read package.json
    const pkgResult = await shell.exec('cat', ['package.json']);
    if (!mountedRef.current) return;
    if (pkgResult.exit_code !== 0) {
      setResult({ status: 'error', message: 'No package.json found in project root. Make sure you are in the correct project directory.' });
      return;
    }

    let pkg: Record<string, any>;
    try {
      pkg = JSON.parse(pkgResult.stdout);
    } catch {
      setResult({ status: 'error', message: 'Failed to parse package.json. The file may be malformed.' });
      return;
    }

    // 2. Detect framework
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    let framework: 'nextjs' | 'astro' | null = null;
    let version = '';

    if (deps['next']) {
      framework = 'nextjs';
      version = deps['next'];
      // Validate version: strip prefix chars, parse major
      const cleaned = version.replace(/[\^~>=<\s]/g, '');
      const major = parseInt(cleaned.split('.')[0], 10);
      if (!isNaN(major) && major < 15) {
        setResult({
          status: 'error',
          framework: 'nextjs',
          version,
          message: `Next.js ${version} detected \u2014 Webflow Cloud requires 15+. Update with: npm install next@latest`,
        });
        return;
      }
    } else if (deps['astro']) {
      framework = 'astro';
      version = deps['astro'];
    }

    if (!framework) {
      setResult({
        status: 'error',
        message: 'No supported framework found. Webflow Cloud requires Next.js 15+ or Astro.',
      });
      return;
    }

    if (!mountedRef.current) return;

    // 3. Generate/validate webflow.json
    let config: Record<string, any> = {};
    const existingResult = await shell.exec('cat', ['webflow.json']);
    if (!mountedRef.current) return;
    if (existingResult.exit_code === 0) {
      try {
        config = JSON.parse(existingResult.stdout);
      } catch {
        // Malformed, start fresh but keep trying
      }
    }

    if (!config.cloud) config.cloud = {};
    config.cloud.framework = framework;

    const jsonContent = JSON.stringify(config, null, 2);
    await shell.exec('sh', ['-c', `cat > webflow.json << 'WEOF'\n${jsonContent}\nWEOF`]);
    if (!mountedRef.current) return;

    const displayName = framework === 'nextjs' ? 'Next.js' : 'Astro';
    const cleanVersion = version.replace(/[\^~>=<\s]/g, '');
    setResult({
      status: 'success',
      framework,
      version,
      message: `Detected ${displayName} ${cleanVersion}. webflow.json configured with framework: ${framework}`,
    });
  }, [shell]);

  useEffect(() => {
    mountedRef.current = true;
    runDetection();
    return () => { mountedRef.current = false; };
  }, [runDetection]);

  return (
    <div>
      {result.status === 'loading' && (
        <div className="webflow-check-status">Checking framework...</div>
      )}

      {result.status === 'error' && (
        <>
          <div className="webflow-warning-banner">{result.message}</div>
          <div className="webflow-wizard-footer">
            <span />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="webflow-btn" onClick={runDetection}>Re-check</button>
              <button className="btn-primary" disabled>Next</button>
            </div>
          </div>
        </>
      )}

      {result.status === 'success' && (
        <>
          <div className="webflow-success-message">{result.message}</div>
          <div className="webflow-wizard-footer">
            <span />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="webflow-btn" onClick={runDetection}>Re-check</button>
              <button className="btn-primary" onClick={() => result.framework && onNext(result.framework)}>Next</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// =============================================================================
// Git Check Step (Step 2)
// =============================================================================

type GitCheckResult = {
  status: 'loading' | 'success' | 'error';
  remoteUrl?: string;
  message?: string;
};

function GitCheckStep({ shell, onNext, onBack }: {
  shell: PluginContextValue['shell'];
  onNext: () => void;
  onBack: () => void;
}) {
  const [result, setResult] = useState<GitCheckResult>({ status: 'loading' });
  const mountedRef = useRef(true);

  const runCheck = useCallback(async () => {
    setResult({ status: 'loading' });

    const remoteResult = await shell.exec('git', ['remote', '-v']);
    if (!mountedRef.current) return;

    if (remoteResult.exit_code !== 0) {
      setResult({
        status: 'error',
        message: 'Not a git repository. Initialize with: git init',
      });
      return;
    }

    const lines = remoteResult.stdout.split('\n').filter((l) => l.trim());

    // Look for a GitHub remote
    const githubLine = lines.find((l) => l.includes('github.com'));

    if (githubLine) {
      // Extract URL from the line (format: "origin\turl (fetch/push)")
      const urlMatch = githubLine.match(/\t(.+)\s+\(/);
      const url = urlMatch ? urlMatch[1] : 'github.com';
      setResult({
        status: 'success',
        remoteUrl: url,
        message: `GitHub remote found: ${url}`,
      });
      return;
    }

    // No GitHub remote -- check for specific providers
    const hasGitlab = lines.some((l) => l.includes('gitlab.com'));
    const hasBitbucket = lines.some((l) => l.includes('bitbucket.org'));

    if (hasGitlab) {
      setResult({
        status: 'error',
        message: 'Webflow Cloud requires a GitHub repository. Your remote points to GitLab. Push your code to GitHub and add a GitHub remote.',
      });
      return;
    }

    if (hasBitbucket) {
      setResult({
        status: 'error',
        message: 'Webflow Cloud requires a GitHub repository. Your remote points to Bitbucket. Push your code to GitHub and add a GitHub remote.',
      });
      return;
    }

    // No remote at all, or non-GitHub remote
    if (lines.length === 0) {
      setResult({
        status: 'error',
        message: 'No git remote found. Add one with: git remote add origin https://github.com/your-user/your-repo.git',
      });
    } else {
      setResult({
        status: 'error',
        message: 'No GitHub remote found. Add one with: git remote add origin https://github.com/your-user/your-repo.git',
      });
    }
  }, [shell]);

  useEffect(() => {
    mountedRef.current = true;
    runCheck();
    return () => { mountedRef.current = false; };
  }, [runCheck]);

  return (
    <div>
      {result.status === 'loading' && (
        <div className="webflow-check-status">Checking git remote...</div>
      )}

      {result.status === 'error' && (
        <>
          <div className="webflow-warning-banner">{result.message}</div>
          <div className="webflow-wizard-footer">
            <button className="webflow-btn" onClick={onBack}>Back</button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="webflow-btn" onClick={runCheck}>Re-check</button>
              <button className="btn-primary" disabled>Next</button>
            </div>
          </div>
        </>
      )}

      {result.status === 'success' && (
        <>
          <div className="webflow-success-message">{result.message}</div>
          <div className="webflow-wizard-footer">
            <button className="webflow-btn" onClick={onBack}>Back</button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="webflow-btn" onClick={runCheck}>Re-check</button>
              <button className="btn-primary" onClick={onNext}>Next</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// =============================================================================
// Connect Step (Step 3)
// =============================================================================

type ConnectPhase = 'initial' | 'waiting' | 'success' | 'error';

function ConnectStep({ shell, actions, onBack, onConnected, framework }: {
  shell: PluginContextValue['shell'];
  actions: PluginContextValue['actions'];
  onBack: () => void;
  onConnected: () => void;
  framework: 'nextjs' | 'astro';
}) {
  const [phase, setPhase] = useState<ConnectPhase>('initial');
  const [connectionData, setConnectionData] = useState<{ siteId: string | null; projectId: string | null }>({ siteId: null, projectId: null });
  const [errorMessage, setErrorMessage] = useState('');

  // Mount path configuration state
  const [mountPath, setMountPath] = useState('/app');
  const [configPhase, setConfigPhase] = useState<'none' | 'input' | 'conflict' | 'applying' | 'done' | 'manual'>('none');
  const [existingBasePath, setExistingBasePath] = useState<string | null>(null);
  const [configFile, setConfigFile] = useState<string | null>(null);
  const [configMessage, setConfigMessage] = useState('');
  const [manualInstructions, setManualInstructions] = useState('');
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const detectConnection = useCallback(async (): Promise<{ success: boolean; siteId: string | null; projectId: string | null; mountPath: string | null; siteDomain: string | null; dashboardUrl: string | null }> => {
    let siteId: string | null = null;
    let projectId: string | null = null;
    let detectedMountPath: string | null = null;
    let detectedSiteDomain: string | null = null;
    let detectedDashboardUrl: string | null = null;

    // Check .env for WEBFLOW_SITE_ID
    try {
      const envResult = await shell.exec('cat', ['.env']);
      if (envResult.exit_code === 0) {
        const match = envResult.stdout.match(/WEBFLOW_SITE_ID=(\S+)/);
        if (match) siteId = match[1];
      }
    } catch { /* ignore */ }

    // Check webflow.json for cloud.projectId and additional fields
    try {
      const wfResult = await shell.exec('cat', ['webflow.json']);
      if (wfResult.exit_code === 0) {
        const config = JSON.parse(wfResult.stdout);
        if (config?.cloud?.projectId) projectId = config.cloud.projectId;
        if (config?.cloud?.mountPath) detectedMountPath = config.cloud.mountPath;
        detectedSiteDomain = config?.cloud?.siteUrl || config?.cloud?.domain || null;
        detectedDashboardUrl = config?.cloud?.dashboardUrl || (siteId ? `https://webflow.com/dashboard/sites/${siteId}` : null);
      }
    } catch { /* ignore */ }

    // Success if EITHER has connection data
    const success = !!(siteId || projectId);
    return { success, siteId, projectId, mountPath: detectedMountPath, siteDomain: detectedSiteDomain, dashboardUrl: detectedDashboardUrl };
  }, [shell]);

  const handleConnect = useCallback(async () => {
    setPhase('waiting');
    setErrorMessage('');

    try {
      await actions.openTerminal('webflow', ['cloud', 'init']);
    } catch { /* terminal may close with error */ }

    if (!mountedRef.current) return;

    // Detect connection result
    const result = await detectConnection();
    if (!mountedRef.current) return;

    if (result.success) {
      setConnectionData({ siteId: result.siteId, projectId: result.projectId });
      setPhase('success');
      // Proceed to mount path configuration
      setConfigPhase('input');

      // Use mount path from detectConnection result
      if (result.mountPath) {
        setMountPath(result.mountPath);
      }
    } else {
      setPhase('error');
      setErrorMessage('Connection was not completed. The terminal may have been closed before setup finished.');
    }
  }, [actions, detectConnection, shell]);

  const handleReset = useCallback(() => {
    setPhase('initial');
    setErrorMessage('');
    setConfigPhase('none');
  }, []);

  const applyMountPathConfig = useCallback(async (path: string) => {
    setConfigPhase('applying');

    // Detect framework config file
    const configFiles = framework === 'nextjs'
      ? ['next.config.ts', 'next.config.mjs', 'next.config.js']
      : ['astro.config.mjs', 'astro.config.js', 'astro.config.ts'];

    let foundFile: string | null = null;
    for (const f of configFiles) {
      const check = await shell.exec('test', ['-f', f]);
      if (check.exit_code === 0) {
        foundFile = f;
        break;
      }
    }

    if (!mountedRef.current) return;

    if (!foundFile) {
      const configName = framework === 'nextjs' ? 'next.config.js' : 'astro.config.mjs';
      const snippet = framework === 'nextjs'
        ? `// ${configName}\nconst nextConfig = {\n  basePath: '${path}',\n  assetPrefix: '${path}',\n};\nexport default nextConfig;`
        : `// ${configName}\nimport { defineConfig } from 'astro/config';\nexport default defineConfig({\n  base: '${path}',\n  build: { assetsPrefix: '${path}' },\n});`;
      setManualInstructions(`No config file found. Create ${configName} with:\n\n${snippet}`);
      setConfigPhase('manual');
      return;
    }

    setConfigFile(foundFile);

    // Read file content
    const readResult = await shell.exec('cat', [foundFile]);
    if (!mountedRef.current) return;
    if (readResult.exit_code !== 0) {
      setManualInstructions(`Could not read ${foundFile}. Add basePath: '${path}' manually.`);
      setConfigPhase('manual');
      return;
    }

    const content = readResult.stdout;

    // Check for existing basePath/base conflict
    const basePathPattern = framework === 'nextjs'
      ? /basePath\s*:\s*['"]([^'"]+)['"]/
      : /base\s*:\s*['"]([^'"]+)['"]/;
    const existingMatch = content.match(basePathPattern);

    if (existingMatch && existingMatch[1] !== path) {
      setExistingBasePath(existingMatch[1]);
      setConfigPhase('conflict');
      return;
    }

    // Apply the config
    await writeConfigFile(foundFile, content, path);
  }, [framework, shell]);

  const writeConfigFile = useCallback(async (file: string, content: string, path: string) => {
    setConfigPhase('applying');
    let modified = content;
    let applied = false;

    if (framework === 'nextjs') {
      // Check if basePath already exists with same value
      if (/basePath\s*:/.test(content)) {
        modified = content.replace(/basePath\s*:\s*['"][^'"]*['"]/, `basePath: '${path}'`);
        modified = modified.replace(/assetPrefix\s*:\s*['"][^'"]*['"]/, `assetPrefix: '${path}'`);
        if (!/assetPrefix\s*:/.test(modified)) {
          modified = modified.replace(/basePath\s*:\s*'[^']*'/, `basePath: '${path}',\n  assetPrefix: '${path}'`);
        }
        applied = true;
      } else {
        // Insert into config object
        // Try common patterns
        const patterns = [
          /const\s+nextConfig\s*(?::\s*NextConfig\s*)?=\s*\{/,
          /export\s+default\s*\{/,
          /module\.exports\s*=\s*\{/,
        ];
        for (const pat of patterns) {
          if (pat.test(modified)) {
            modified = modified.replace(pat, (match) => `${match}\n  basePath: '${path}',\n  assetPrefix: '${path}',`);
            applied = true;
            break;
          }
        }
      }
    } else {
      // Astro
      if (/base\s*:/.test(content)) {
        modified = content.replace(/base\s*:\s*['"][^'"]*['"]/, `base: '${path}'`);
        if (/build\s*:\s*\{[^}]*assetsPrefix/.test(modified)) {
          modified = modified.replace(/assetsPrefix\s*:\s*['"][^'"]*['"]/, `assetsPrefix: '${path}'`);
        } else if (!/assetsPrefix/.test(modified)) {
          modified = modified.replace(/base\s*:\s*'[^']*'/, `base: '${path}',\n  build: { assetsPrefix: '${path}' }`);
        }
        applied = true;
      } else {
        const defineConfigPat = /defineConfig\s*\(\s*\{/;
        if (defineConfigPat.test(modified)) {
          modified = modified.replace(defineConfigPat, (match) => `${match}\n  base: '${path}',\n  build: { assetsPrefix: '${path}' },`);
          applied = true;
        }
      }
    }

    if (!applied) {
      const propName = framework === 'nextjs' ? 'basePath' : 'base';
      const snippet = framework === 'nextjs'
        ? `basePath: '${path}',\n  assetPrefix: '${path}',`
        : `base: '${path}',\n  build: { assetsPrefix: '${path}' },`;
      setManualInstructions(`Could not auto-modify ${file}. Add these properties manually:\n\n${snippet}`);
      setConfigPhase('manual');
      return;
    }

    // Write back
    // Escape single quotes in content for shell
    const escaped = modified.replace(/'/g, "'\\''");
    const writeResult = await shell.exec('sh', ['-c', `printf '%s' '${escaped}' > '${file}'`]);
    if (!mountedRef.current) return;

    if (writeResult.exit_code !== 0) {
      setManualInstructions(`Failed to write ${file}. Apply changes manually.`);
      setConfigPhase('manual');
      return;
    }

    const propName = framework === 'nextjs' ? 'basePath' : 'base';
    const prefixName = framework === 'nextjs' ? 'assetPrefix' : 'build.assetsPrefix';
    setConfigMessage(`Updated ${file}: ${propName} = ${path}, ${prefixName} = ${path}`);
    setConfigPhase('done');
  }, [framework, shell]);

  const handleApplyMountPath = useCallback(async () => {
    await applyMountPathConfig(mountPath);
  }, [applyMountPathConfig, mountPath]);

  const handleKeepExisting = useCallback(() => {
    setConfigMessage(`Kept existing ${framework === 'nextjs' ? 'basePath' : 'base'}: ${existingBasePath}`);
    setConfigPhase('done');
  }, [existingBasePath, framework]);

  const handleOverwrite = useCallback(async () => {
    if (!configFile) return;
    const readResult = await shell.exec('cat', [configFile]);
    if (readResult.exit_code === 0) {
      await writeConfigFile(configFile, readResult.stdout, mountPath);
    }
  }, [configFile, mountPath, shell, writeConfigFile]);

  // Auto-close after done
  useEffect(() => {
    if (configPhase === 'done' || configPhase === 'manual') {
      const timer = setTimeout(() => {
        if (mountedRef.current) onConnected();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [configPhase, onConnected]);

  // Initial state
  if (phase === 'initial') {
    return (
      <div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Connect your GitHub repository to Webflow Cloud. This will open an interactive
          terminal where you can select your Webflow site.
        </p>
        <div className="webflow-wizard-footer">
          <button className="webflow-btn" onClick={onBack}>Back</button>
          <button className="btn-primary" onClick={handleConnect}>Connect</button>
        </div>
      </div>
    );
  }

  // Waiting state
  if (phase === 'waiting') {
    return (
      <div>
        <div className="webflow-check-status">
          Waiting for Webflow Cloud setup to complete...
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
          Complete the setup in the terminal below.
        </p>
        <div className="webflow-wizard-footer">
          <button className="webflow-btn" disabled>Back</button>
          <button className="btn-primary" disabled>Connecting...</button>
        </div>
      </div>
    );
  }

  // Error state
  if (phase === 'error') {
    return (
      <div>
        <div className="webflow-error-message">
          {errorMessage}
        </div>
        <span className="webflow-error-paste">
          I tried to run webflow cloud init but the connection was not established. Can you help me connect my project to Webflow Cloud?
        </span>
        <div className="webflow-wizard-footer">
          <button className="webflow-btn" onClick={onBack}>Back</button>
          <button className="btn-primary" onClick={handleReset}>Try Again</button>
        </div>
      </div>
    );
  }

  // Success state with mount path configuration
  return (
    <div>
      <div className="webflow-success-message">
        Connected to Webflow Cloud!{connectionData.siteId ? ` Site: ${connectionData.siteId}` : ''}
      </div>

      {configPhase === 'input' && (
        <div style={{ marginTop: 12 }}>
          <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
            Mount path for your site:
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={mountPath}
              onChange={(e) => setMountPath(e.target.value)}
              style={{
                flex: 1,
                padding: '6px 10px',
                fontSize: 13,
                fontFamily: 'monospace',
                background: 'var(--bg-tertiary)',
                border: '1px solid var(--border)',
                borderRadius: 6,
                color: 'var(--text-primary)',
              }}
            />
            <button className="btn-primary" onClick={handleApplyMountPath}>Apply</button>
          </div>
        </div>
      )}

      {configPhase === 'conflict' && (
        <div style={{ marginTop: 12 }}>
          <div className="webflow-warning-banner">
            {framework === 'nextjs' ? 'basePath' : 'base'}: {existingBasePath} &rarr; {mountPath}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="webflow-btn" onClick={handleKeepExisting}>Keep Existing</button>
            <button className="btn-primary" onClick={handleOverwrite}>Update</button>
          </div>
        </div>
      )}

      {configPhase === 'applying' && (
        <div className="webflow-check-status" style={{ marginTop: 12 }}>
          Updating config...
        </div>
      )}

      {configPhase === 'done' && (
        <div className="webflow-success-message" style={{ marginTop: 12 }}>
          {configMessage} &mdash; Setup complete!
        </div>
      )}

      {configPhase === 'manual' && (
        <div style={{ marginTop: 12 }}>
          <div className="webflow-warning-banner">{manualInstructions}</div>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>Setup will complete automatically...</p>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// Setup Modal (3-Step Wizard)
// =============================================================================

function SetupModal({ onClose, shell, actions, onConnected }: {
  onClose: () => void;
  shell: PluginContextValue['shell'];
  actions: PluginContextValue['actions'];
  onConnected: () => void;
}) {
  const [currentStep, setCurrentStep] = useState(1);
  const [detectedFramework, setDetectedFramework] = useState<'nextjs' | 'astro'>('nextjs');

  const handleFrameworkNext = useCallback((framework: 'nextjs' | 'astro') => {
    setDetectedFramework(framework);
    setCurrentStep(2);
  }, []);

  const handleNext = useCallback(() => {
    setCurrentStep((s) => Math.min(s + 1, 3));
  }, []);

  const handleBack = useCallback(() => {
    setCurrentStep((s) => Math.max(s - 1, 1));
  }, []);

  return (
    <PlaceholderModal title="Connect to Webflow Cloud" onClose={onClose}>
      <StepIndicator currentStep={currentStep} />
      <div className="webflow-wizard-body">
        {currentStep === 1 && (
          <FrameworkStep shell={shell} onNext={handleFrameworkNext} />
        )}
        {currentStep === 2 && (
          <GitCheckStep shell={shell} onNext={handleNext} onBack={handleBack} />
        )}
        {currentStep === 3 && (
          <ConnectStep
            shell={shell}
            actions={actions}
            onBack={handleBack}
            onConnected={onConnected}
            framework={detectedFramework}
          />
        )}
      </div>
    </PlaceholderModal>
  );
}

// =============================================================================
// Connected Dropdown
// =============================================================================

function ConnectedDropdown({ siteId, dashboardUrl, siteUrl, mountPath, onDisconnect, onLogout, mismatchDetected, onReconnect }: {
  siteId: string | null;
  dashboardUrl: string | null;
  siteUrl: string | null;
  mountPath: string | null;
  onDisconnect: () => void;
  onLogout: () => void;
  mismatchDetected: boolean;
  onReconnect: () => void;
}) {
  const { actions } = usePluginContext();
  const displayUrl = siteUrl || mountPath || 'Connected';
  const [mismatchDismissed, setMismatchDismissed] = useState(false);

  return (
    <div className="webflow-dropdown">
      <div className="webflow-dropdown-inner">
        {mismatchDetected && !mismatchDismissed && (
          <div className="webflow-warning-banner" style={{ margin: '4px 8px 4px 8px', fontSize: 11, position: 'relative', paddingRight: 20 }}>
            <span>You may be logged in with a different Webflow account than the one used to connect this project. </span>
            <button
              onClick={(e) => { e.stopPropagation(); onReconnect(); }}
              style={{ background: 'none', border: 'none', color: 'rgb(249, 115, 22)', cursor: 'pointer', padding: 0, fontSize: 11, textDecoration: 'underline', fontWeight: 500 }}
            >
              Reconnect
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); setMismatchDismissed(true); }}
              style={{ position: 'absolute', top: 4, right: 6, background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontSize: 12, lineHeight: 1, color: 'rgb(249, 115, 22)', opacity: 0.7 }}
              title="Dismiss"
            >
              x
            </button>
          </div>
        )}
        <button
          className="webflow-dropdown-item"
          onClick={() => siteUrl && actions.openUrl('https://' + siteUrl)}
          disabled={!siteUrl}
          title={siteUrl ? siteUrl : 'Site URL not available'}
        >
          <span className="webflow-site-url">{displayUrl}</span>
          {siteUrl && <ExternalLinkIcon />}
        </button>
        <div className="webflow-dropdown-separator" />
        <button
          className="webflow-dropdown-item"
          onClick={() => dashboardUrl && actions.openUrl(dashboardUrl)}
          disabled={!dashboardUrl}
          title={dashboardUrl ? 'Open Webflow Dashboard' : 'Dashboard URL not available'}
        >
          <ExternalLinkIcon />
          <span>Open Dashboard</span>
        </button>
        <div className="webflow-dropdown-separator" />
        <button
          className="webflow-dropdown-item webflow-dropdown-action"
          onClick={onDisconnect}
        >
          <DisconnectIcon />
          <span>Disconnect</span>
        </button>
        <button
          className="webflow-dropdown-item"
          onClick={onLogout}
        >
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// Toolbar Component
// =============================================================================

function WebflowToolbar() {
  const ctx = usePluginContext();
  const { state, siteId, isLoggingIn, checkStatus, setState, setIsLoggingIn, setSiteId, dashboardUrl, siteDomain, mountPath, setDashboardUrl, setSiteDomain, setMountPath, mismatchDetected, setMismatchDetected } = useWebflowStatus(ctx.shell, ctx.storage, ctx.project);
  const [showModal, setShowModal] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const handleLogout = useCallback(async () => {
    try {
      await ctx.shell.exec('sh', ['-c', "grep -v '^WEBFLOW_' .env > .env.tmp && mv .env.tmp .env"]);
    } catch {
      // .env may not exist, ignore
    }
    setState('not-authenticated');
    setSiteId(null);
    setDashboardUrl(null);
    setSiteDomain(null);
    setMountPath(null);
    setShowDropdown(false);
    await ctx.storage.write({ webflowState: 'not-authenticated', webflowSiteId: null, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: null, cachedAt: Date.now() });
  }, [ctx.shell, ctx.storage, setState, setSiteId, setDashboardUrl, setSiteDomain, setMountPath]);

  const handleDisconnect = useCallback(async () => {
    if (!window.confirm('Disconnect from Webflow Cloud? You can reconnect anytime.')) return;

    // Set state immediately to avoid race condition
    setState('not-linked');
    setShowDropdown(false);

    // Clean webflow.json: remove projectId and mountPath, preserve framework
    try {
      const wfResult = await ctx.shell.exec('cat', ['webflow.json']);
      if (wfResult.exit_code === 0) {
        const config = JSON.parse(wfResult.stdout);
        if (config?.cloud) {
          delete config.cloud.projectId;
          if (config.cloud.mountPath) delete config.cloud.mountPath;
          // Preserve config.cloud.framework
        }
        const jsonContent = JSON.stringify(config, null, 2);
        await ctx.shell.exec('sh', ['-c', `cat > webflow.json << 'WEOF'\n${jsonContent}\nWEOF`]);
      }
    } catch {
      // webflow.json may not exist, ignore
    }

    // Clear connected-state storage
    setDashboardUrl(null);
    setSiteDomain(null);
    setMountPath(null);
    setMismatchDetected(false);
    await ctx.storage.write({ webflowState: 'not-linked', webflowSiteId: siteId, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: null, cachedAt: Date.now() });

    ctx.actions.showToast('Disconnected from Webflow Cloud', 'success');
  }, [ctx.shell, ctx.storage, ctx.actions, setState, siteId, setDashboardUrl, setSiteDomain, setMountPath, setMismatchDetected]);

  const handleReconnect = useCallback(async () => {
    // Set state immediately to avoid race condition
    setState('not-linked');
    setShowDropdown(false);

    // Clean webflow.json: remove projectId and mountPath, preserve framework
    try {
      const wfResult = await ctx.shell.exec('cat', ['webflow.json']);
      if (wfResult.exit_code === 0) {
        const config = JSON.parse(wfResult.stdout);
        if (config?.cloud) {
          delete config.cloud.projectId;
          if (config.cloud.mountPath) delete config.cloud.mountPath;
          // Preserve config.cloud.framework
        }
        const jsonContent = JSON.stringify(config, null, 2);
        await ctx.shell.exec('sh', ['-c', `cat > webflow.json << 'WEOF'\n${jsonContent}\nWEOF`]);
      }
    } catch {
      // webflow.json may not exist, ignore
    }

    // Clear connected-state values and mismatch
    setDashboardUrl(null);
    setSiteDomain(null);
    setMountPath(null);
    setMismatchDetected(false);
    await ctx.storage.write({ webflowState: 'not-linked', webflowSiteId: siteId, dashboardUrl: null, siteDomain: null, mountPath: null, connectedTokenHash: null, cachedAt: Date.now() });

    // Open SetupModal after all async operations complete
    setShowModal(true);
  }, [ctx.shell, ctx.storage, setState, siteId, setDashboardUrl, setSiteDomain, setMountPath, setMismatchDetected]);

  // Inject CSS on mount, remove on unmount
  useEffect(() => {
    const style = document.createElement('style');
    style.setAttribute('data-webflow-plugin', 'true');
    style.textContent = WEBFLOW_CSS;
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, []);

  // Dev state cycling: Alt+click cycles through all states
  const handleDevCycle = useCallback((e: React.MouseEvent) => {
    if (e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      setState((current) => {
        const idx = WEBFLOW_STATES.indexOf(current);
        return WEBFLOW_STATES[(idx + 1) % WEBFLOW_STATES.length];
      });
    }
  }, []);

  // Loading state
  if (state === 'loading') {
    return (
      <button
        className="toolbar-icon-btn webflow-button webflow-button-loading"
        disabled
        title="Checking Webflow status..."
        onClick={handleDevCycle}
      >
        <WebflowIcon />
      </button>
    );
  }

  // Not installed state
  if (state === 'not-installed') {
    return (
      <>
        <button
          className="toolbar-icon-btn webflow-button webflow-button-not-installed"
          onClick={(e) => {
            if (e.altKey) {
              handleDevCycle(e);
              return;
            }
            setShowModal(true);
          }}
          title="Webflow CLI not installed"
        >
          <WebflowIcon />
          <WarningBadge />
        </button>
        {showModal && <InstallModal onClose={() => setShowModal(false)} onInstallComplete={() => checkStatus()} shell={ctx.shell} />}
      </>
    );
  }

  // Not authenticated state
  if (state === 'not-authenticated') {
    return (
      <>
        <button
          className={`toolbar-icon-btn webflow-button webflow-button-not-auth${isLoggingIn ? ' webflow-button-logging-in' : ''}`}
          onClick={(e) => {
            if (e.altKey) {
              handleDevCycle(e);
              return;
            }
            setShowModal(true);
          }}
          title={isLoggingIn ? 'Logging in to Webflow...' : 'Log in to Webflow'}
        >
          <WebflowIcon />
        </button>
        {showModal && <AuthModal onClose={() => setShowModal(false)} onAuthComplete={() => checkStatus()} actions={ctx.actions} setIsLoggingIn={setIsLoggingIn} />}
      </>
    );
  }

  // Not linked state
  if (state === 'not-linked') {
    return (
      <>
        <button
          className="toolbar-icon-btn webflow-button webflow-button-not-linked"
          onClick={(e) => {
            if (e.altKey) {
              handleDevCycle(e);
              return;
            }
            setShowModal(true);
          }}
          title={`Webflow: ${siteId || 'Authenticated'}`}
        >
          <WebflowIcon />
        </button>
        {showModal && <SetupModal onClose={() => setShowModal(false)} shell={ctx.shell} actions={ctx.actions} onConnected={() => { setShowModal(false); checkStatus(); }} />}
      </>
    );
  }

  // Connected state
  return (
    <div
      className="webflow-button-container"
      onMouseEnter={() => setShowDropdown(true)}
      onMouseLeave={() => setShowDropdown(false)}
    >
      <button
        className="toolbar-icon-btn webflow-button webflow-button-connected"
        onClick={handleDevCycle}
        title={`Webflow: ${siteId || 'Connected'}`}
      >
        <WebflowIcon />
        <ConnectedDot />
      </button>
      {showDropdown && <ConnectedDropdown siteId={siteId} dashboardUrl={dashboardUrl} siteUrl={siteDomain && mountPath ? siteDomain + mountPath : siteDomain || null} mountPath={mountPath} onDisconnect={handleDisconnect} onLogout={handleLogout} mismatchDetected={mismatchDetected} onReconnect={handleReconnect} />}
    </div>
  );
}

// =============================================================================
// Module Exports
// =============================================================================

export const name = 'Webflow Cloud';

export const slots = {
  toolbar: WebflowToolbar,
};

export function onActivate() {
  console.log('[webflow-cloud] Plugin activated');
}

export function onDeactivate() {
  console.log('[webflow-cloud] Plugin deactivated');
}

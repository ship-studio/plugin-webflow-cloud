# Webflow Cloud Plugin for Ship Studio

Configure your local project for Webflow Cloud from the Ship Studio toolbar.

## What it does

This plugin handles the **local setup** required to deploy a Next.js or Astro project to Webflow Cloud:

1. **Detect framework** — reads `package.json` and validates Next.js 15+ or Astro
2. **Check GitHub remote** — ensures the project has a GitHub remote (required by Webflow Cloud)
3. **Run `webflow cloud init`** — opens an interactive terminal to authenticate and select a Webflow site
4. **Configure mount path** — auto-sets `basePath`/`assetPrefix` (Next.js) or `base`/`build.assetsPrefix` (Astro) in your framework config
5. **Guide next steps** — after local setup, walks you through the remaining steps in the Webflow dashboard

Once connected, the toolbar dropdown provides quick access to:
- Your site URL (with mount path)
- Webflow dashboard link
- Disconnect / log out actions
- Account mismatch detection

## What it doesn't do

Webflow's API doesn't currently support managing Cloud deployments programmatically. After this plugin configures your local project, you'll need to finish setup in the Webflow dashboard:

1. **Log in to GitHub** on your site's Webflow Cloud page
2. **Select your repository** to connect it
3. **Deploy** — Webflow Cloud builds and deploys automatically on every push

The plugin makes this clear with a post-setup guide that links directly to your dashboard.

## Development

```bash
npm install
npm run dev    # watch mode
npm run build  # production build
```

The plugin compiles to a single `dist/index.js` ES module that Ship Studio loads at runtime.

### Project structure

```
src/index.tsx   — entire plugin (styles, components, hooks)
plugin.json     — Ship Studio plugin manifest
vite.config.ts  — build config with Ship Studio React bridge
```

### How the build works

Ship Studio provides React via `window.__SHIPSTUDIO_REACT__`. The vite config maps `react` and `react/jsx-runtime` imports to these globals using `data:` URL shims.

## Architecture

The plugin is a single `index.tsx` file with no external runtime dependencies. It uses:

- **Webflow CLI** (`webflow cloud init`) for authentication and site selection
- **Local file detection** (`.env`, `webflow.json`) to track connection state
- **Ship Studio plugin context** for shell access, storage, theming, and toast notifications

### State machine

The toolbar button progresses through these states:

```
LOADING → NOT_INSTALLED → NOT_AUTHENTICATED → NOT_LINKED → CONNECTED
```

| State | Toolbar appearance | Action |
|---|---|---|
| `loading` | Pulsing icon | Checking status |
| `not-installed` | Icon + warning badge | Opens install modal |
| `not-authenticated` | Muted icon | Opens auth modal |
| `not-linked` | Normal icon | Opens setup wizard |
| `connected` | Icon + green dot | Hover shows dropdown |

### Setup wizard flow

When a user clicks "Connect" in the `not-linked` state:

1. **Pre-flight checks** — validates framework version and GitHub remote
2. **Terminal session** — opens `webflow cloud init` for interactive setup
3. **Mount path config** — auto-detects and applies the mount path to the framework config file
4. **Next steps guide** — shows remaining dashboard steps with contextual git status

### Connection detection

After `webflow cloud init` runs, the plugin checks two sources:

- `.env` — looks for `WEBFLOW_SITE_ID` and `WEBFLOW_SITE_API_TOKEN`
- `webflow.json` — looks for `cloud.projectId`, `cloud.mountPath`, `cloud.dashboardUrl`

Connection is considered successful if either file contains Webflow Cloud data. A SHA-256 hash of the auth token is stored to detect account mismatches on reload.

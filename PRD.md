# PRD — Pare
**Version:** 0.5 (Stable)
**Status:** Feature Complete — Pre-Electron Migration
**Stack:** React + TypeScript + Tailwind CSS + Electron + Electron Forge + better-sqlite3

---

## 1. Overview

A no-nonsense, keyboard-first productivity app with a macOS terminal aesthetic. No icons, no animations, no clutter. Everything is driven by typed commands. Ships as a native desktop app on macOS and Windows. Data lives entirely on the user's device — no accounts, no cloud dependency, no tracking.

**Tagline:** *like "bear" but for your task list.*

---

## 2. Design Philosophy

- **Text only.** No icons, no rounded cards, no decorative UI.
- **Keyboard first.** The mouse is optional. The cursor always returns to the input bar.
- **Output like a terminal.** Responses are printed line by line, top to bottom.
- **One screen.** No modals, no sidebars, no navigation menus.
- **Offline first.** The app works fully without an internet connection. Always.
- **User owns their data.** A single portable `.db` file the user can back up, move, or sync however they like.
- **Opinionated defaults.** The app makes decisions so the user doesn't have to.

---

## 3. Visual Spec

| Property        | Value                          |
|-----------------|-------------------------------|
| Background      | `#0d0d0d`                     |
| Text color      | `#e5e5e5`                     |
| Accent color    | `#FFB300` (amber)             |
| Error color     | `#FF4444`                     |
| Success color   | `#00FF88`                     |
| Dim color       | `#444444`                     |
| Divider color   | `#2a2a2a`                     |
| Font            | JetBrains Mono / Fira Code    |
| Font size       | 14px base                     |
| Cursor          | Blinking block `█`            |
| Prompt symbol   | `❯`                           |

> **Note:** Splash screen styling is approximated via the existing `OutputLine` color kinds. Exact per-line typographic control (italic, font-size, line-height) is out of scope for v1.

---

## 4. Layout

### Default (terminal only)
```
┌─────────────────────────────────────────┐
│  [output area — scrollable]             │
│                                         │
│  ✓ task added [#001]                    │
│  ✓ task added [#002]                    │
│  > today                                │
│  --- TODAY ---                          │
│  [#001] finish PRD         due: today   │
│  [#002] review designs     due: fri     │
│                                         │
├─────────────────────────────────────────┤
│  ❯ _                                    │
└─────────────────────────────────────────┘
```

### Split view (txtdoc open)
```
┌──────────────────────┬───────────────────────────────┐
│  TERMINAL            │  TXTDOC · D001 · my-title     │
│                      │  ─────────────────────────    │
│  ❯ txtdoc open D001  │   1  content starts here      │
│  ✓ opened D001       │   2                           │
│                      │   3                           │
│                      │  ─────────────────────────    │
│                      │  words: 3 · lines: 3 · saved  │
├──────────────────────┴───────────────────────────────┤
│  ❯ _                                                  │
└───────────────────────────────────────────────────────┘
```

- Terminal and editor panes share the screen horizontally
- Divider: `#2a2a2a`
- Input bar spans full width at the bottom, always focused
- Terminal remains interactive while editor is open
- Editor scrolls independently

---

## 5. Commands

### Tasks
| Command | Description |
|---|---|
| `task add "name" due:friday` | Add a task with optional due date |
| `task list` | List all incomplete tasks |
| `task done <id>` | Mark a task complete |
| `task delete <id>` | Delete a task |
| `task edit <id> "new name"` | Edit a task's name |

### Quick Notes
| Command | Description |
|---|---|
| `note "your note here"` | Save a quick note (with optional #tags) |
| `note list` | List all notes, grouped by folder |
| `note list #tag` | List notes in a specific folder |
| `note delete <id>` | Delete a note |

### Folders (auto-created via hashtags)
| Command | Description |
|---|---|
| `folder list` | List all folders with note counts |
| `folder delete #tag` | Remove folder tag from all notes |

### Long Form Docs (txtdoc)
| Command | Description |
|---|---|
| `txtdoc new "title"` | Create a new doc and open in split view |
| `txtdoc open <id>` | Open an existing doc by ID |
| `txtdoc list` | List all docs with ID, title, updated date |

### txtdoc Editor Commands
| Command | Description |
|---|---|
| `:save` | Save current doc |
| `:discard` | Revert to last saved state |
| `:close` | Close the editor pane |

### Views
| Command | Description |
|---|---|
| `today` | Show today's tasks and notes |
| `week` | Show tasks due this week |
| `done` | Show completed tasks |
| `clear` | Clear the terminal output |
| `help` | List all commands |

### Search
| Command | Description |
|---|---|
| `search "query"` | Search across tasks and notes |
| `search "query" --tasks` | Tasks only |
| `search "query" --notes` | Notes only |
| `search "query" --tag #work` | Notes in a specific folder |

### Export
| Command | Description |
|---|---|
| `export <id> --txt` | Export note(s) as txt |
| `export <id> --pdf` | Export note(s) as pdf |
| `export #tag --txt/--pdf` | Export all notes in a folder |
| `export all --txt/--pdf` | Export all notes |

### Sync (Phase 2)
| Command | Description |
|---|---|
| `sync status` | Show current sync folder path and last sync time |
| `sync set "~/path/to/folder"` | Set the sync folder location |
| `sync now` | Manually trigger a sync |
| `sync disable` | Stop watching the sync folder |

---

## 6. Command Parser Rules

- Commands are **case-insensitive**
- Task and note names must be wrapped in **double quotes**
- Due dates support natural language: `today`, `tomorrow`, `friday`, `next week`, `dec 25`, `in 3 days`
- Hashtags in notes are **case-insensitive** — `#Work` and `#work` are the same folder
- Editor commands (`:save`, `:discard`, `:close`) are only active when a doc is open
- Unknown commands return: `✗ unknown command — type help to see what's available`
- Empty input is ignored silently

---

## 7. Data Model

### Task
```typescript
interface Task {
  id: string;           // zero-padded e.g. "001"
  name: string;
  due?: Date;
  done: boolean;
  createdAt: Date;
  completedAt?: Date;
}
```

### Note (quick)
```typescript
interface Note {
  id: string;           // e.g. "N001"
  content: string;
  tags: string[];       // extracted hashtags, lowercased
  createdAt: Date;
}
```

### Doc (long form)
```typescript
interface Doc {
  id: string;           // e.g. "D001"
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}
```

---

## 8. Architecture

### Process Model
```
┌─────────────────────────────────────────┐
│           Electron Shell                │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │     Main Process (Node.js)      │   │
│  │   main.ts + database.ts         │   │
│  │   better-sqlite3 (synchronous)  │   │
│  │   IPC handlers (db:run/get/all) │   │
│  └──────────────┬──────────────────┘   │
│                 │ IPC (invoke)          │
│  ┌──────────────▼──────────────────┐   │
│  │   Renderer Process (React)      │   │
│  │   preload.ts (contextBridge)    │   │
│  │   src/db/client.ts              │   │
│  │   stores → commands → UI        │   │
│  └─────────────────────────────────┘   │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │         pare.db                 │   │
│  │   app.getPath('userData')/pare/ │   │
│  └─────────────────────────────────┘   │
└─────────────────────────────────────────┘
```

### Security model
- `contextIsolation: true` — renderer cannot access Node directly
- `nodeIntegration: false` — all Node access via preload + IPC only
- All SQL uses parameterised statements — no string interpolation

### Mobile (Phase 2)
- Evaluate Capacitor or a React Native port
- Same SQLite schema
- Sync via shared cloud folder (see Sync Strategy)

---

## 9. Storage

### Current (pre-migration)
- `localStorage` via browser APIs
- Will be replaced by SQLite in M12

### Target (post-migration)
- Engine: **SQLite** via `better-sqlite3` (main process only)
- Single file: `pare.db`

| Platform | Path |
|---|---|
| macOS | `~/Library/Application Support/pare/pare.db` |
| Windows | `%APPDATA%\pare\pare.db` |
| Linux | `~/.config/pare/pare.db` |

### Schema
```sql
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  due TEXT,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS note_tags (
  note_id TEXT NOT NULL,
  tag TEXT NOT NULL,
  PRIMARY KEY (note_id, tag),
  FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS docs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS command_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  command TEXT NOT NULL,
  executed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

### SQLite Pragmas
```sql
PRAGMA journal_mode = WAL;    -- better concurrent read performance
PRAGMA foreign_keys = ON;     -- enforce note_tags cascade deletes
```

---

## 10. Sync Strategy

### Philosophy
Pare is offline-first. Sync is optional, additive, and never required for the app to function. The user always owns a complete, working copy of their data on every device.

### v1 Sync — File-based (iCloud / Google Drive / Dropbox)
The user points Pare at a folder inside their cloud drive. Pare copies `pare.db` there after every save. On launch, Pare checks if the cloud copy is newer than the local copy and prompts to pull it in.

**Conflict handling:**
- Last-write-wins — whichever device saved most recently wins
- Before overwriting, Pare backs up the current local db as `pare.backup.db`
- Recovery via `sync restore`

**Supported sync folders (macOS defaults):**
| Service | Path |
|---|---|
| iCloud Drive | `~/Library/Mobile Documents/com~apple~CloudDocs/pare` |
| Dropbox | `~/Dropbox/pare` |
| Google Drive | `~/Google Drive/My Drive/pare` |
| OneDrive | `~/OneDrive/pare` |

### v2 Sync — CRDTs (future)
If last-write-wins causes data loss, migrate to [cr-sqlite](https://github.com/vlcn-io/cr-sqlite). No server required, conflicts resolve automatically.

### v3 Sync — Managed service (future)
[PowerSync](https://www.powersync.com) or [Turso](https://turso.tech) for SQLite-compatible managed sync.

---

## 11. Platform Support

| Platform | Status | Notes |
|---|---|---|
| macOS (Intel) | ✅ v1 | Primary build target |
| macOS (Apple Silicon) | ✅ v1 | Universal binary via Forge |
| Windows 10/11 | ✅ v1 | Squirrel installer |
| Linux | ✅ v1 | ZIP archive |
| iOS / Android | 🔜 Phase 2 | Evaluate Capacitor |

---

## 12. Release & Build

### Tooling
- **Electron Forge** — packaging, building, and making installers
- **Vite** — renderer bundling (via `@electron-forge/plugin-vite`)

### Outputs per platform
| Platform | Format | Command |
|---|---|---|
| macOS | `.dmg` | `npm run make -- --platform darwin` |
| Windows | `.exe` (Squirrel) | `npm run make -- --platform win32` |
| Linux | `.zip` | `npm run make -- --platform linux` |

### CI/CD — GitHub Actions (M14)
Build all platforms on every release tag:
```yaml
- macOS → .dmg (Intel + Apple Silicon)
- Windows → .exe
- Linux → .zip
```

### Distribution (v1)
- Direct download from GitHub Releases
- No app store submission for v1

---

## 13. Folder Structure

```
/
  forge.config.ts             ← Electron Forge config
  vite.main.config.ts         ← Vite config for main process
  vite.renderer.config.ts     ← Vite config for renderer
  src/
    /electron
      main.ts                 ← Electron main process
      preload.ts              ← contextBridge IPC exposure
      database.ts             ← better-sqlite3 init + migrate
    /commands
      index.ts
      task.ts
      note.ts
      view.ts
      search.ts
      export.ts
      txtdoc.ts
      sync.ts
    /components
      Terminal.tsx
      InputBar.tsx
      OutputLine.tsx
      SplitView.tsx
      DocEditor.tsx
      DocEditorStatusBar.tsx
    /db                       ← SQLite query layer (renderer-side)
      client.ts               ← wraps window.electron.db IPC calls
      tasks.ts
      notes.ts
      docs.ts
      history.ts
      settings.ts
    /store
      tasks.ts
      notes.ts
      docs.ts
    /utils
      dateParser.ts
      formatter.ts
      idGenerator.ts
      tagParser.ts
      highlight.ts
      exportHelpers.ts
      editorHelpers.ts
      splash.ts
      syncHelpers.ts
    App.tsx
    main.tsx
```

---

## 14. Output Format Rules

| Type       | Format                                       | Color   |
|------------|----------------------------------------------|---------|
| Success    | `✓ task added [#001]`                       | Green   |
| Error      | `✗ error: task not found`                  | Red     |
| Info       | `--- TODAY ---`                              | Amber   |
| Task row   | `[#001] task name          due: fri`       | Default |
| Note row   | `[N001] note content`                      | Default |
| Doc row    | `[D001] title              updated: today` | Default |
| Echo       | `> command you typed`                      | Dim     |

---

## 15. Keyboard Shortcuts

| Key          | Action                   |
|--------------|--------------------------|
| `Enter`      | Submit command           |
| `↑` / `↓`   | Navigate command history |
| `Ctrl + L`   | Clear terminal output    |
| `Ctrl + K`   | Clear input bar          |
| `Tab`        | Autocomplete command     |
| `Esc`        | Cancel / blur input      |

---

## 16. Milestones

- [x] **M1** — Command parser + routing
- [x] **M2** — Task CRUD + localStorage
- [x] **M3** — Quick note CRUD + localStorage
- [x] **M4** — `today` and `week` views
- [x] **M5** — Natural language date parsing
- [x] **M6** — Command history (↑/↓)
- [x] **M7** — Hashtag folders + `folder` commands
- [x] **M8** — `search` command with match highlighting
- [x] **M9** — `export` command (txt / pdf / zip)
- [x] **M10** — Splash screen
- [x] **M11** — `txtdoc`: split view + basic editor + line numbers + auto-save
- [ ] **M12** — Electron + Forge setup (Pass 1)
- [ ] **M13** — SQLite via better-sqlite3 + IPC bridge (Pass 2)
- [ ] **M14** — Wire stores to SQLite, remove localStorage (Pass 3)
- [ ] **M15** — File-based sync (iCloud / Dropbox / Google Drive)
- [ ] **M16** — GitHub Actions release workflow (macOS + Windows)
- [ ] **M17** — Tab autocomplete
- [ ] **M18** — Mobile (iOS / Android via Capacitor) — Phase 2

---

## 17. Out of Scope

- Markdown preview + syntax highlighting in txtdoc (removed)
- txtdoc full screen tab mode (removed)
- Focus mode + timer (deprioritised)
- CRDT or server-based sync (v2/v3)
- Tauri (replaced by Electron)
- Recurring tasks
- Collaboration
- User accounts / auth

---

## 18. Success Metrics

- Time to add a task: **< 3 seconds**
- Cold start to first command: **< 1 second**
- Zero mouse clicks required for any core workflow
- App works fully with no internet connection
- User data survives uninstall (db file persists in app data directory)

---

*This document should live at the root of the project. Keep it updated as decisions are made.*

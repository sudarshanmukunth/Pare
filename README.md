# Pare

A keyboard-first, terminal-style productivity desktop app for managing tasks, notes, folders, and long-form text docs (`txtdoc`) from one command-driven interface.

## Features

- Terminal UX with command input, output history, and keyboard-first navigation
- Tasks with natural language due dates (`today`, `friday`, `in 3 days`, etc.)
- Notes with hashtag folders (auto-organized by tags)
- `today` and `week` views for planning
- `txtdoc` split editor for long-form writing
- Search across tasks, notes, folders, and docs
- Local-first persistence with SQLite (`better-sqlite3`) in Electron main process

## Core Commands

### Tasks

- `task add "name" due:friday|today|tomorrow|YYYY-MM-DD`
- `task list`
- `task done <id>`

### Notes and Folders

- `note "your note here #tag"`
- `note list`
- `note list #tag`
- `folder list`
- `folder delete #tag`

### Views

- `today`
- `week`

### Docs

- `txtdoc new "title"`
- `txtdoc open D001`
- `txtdoc list`
- `:save`
- `:discard`
- `:close`

### Search and Utility

- `search "query"`
- `search "query" --tasks|--notes|--tag #work`
- `clear`
- `help`

## Platforms

- **macOS**: supported, with DMG packaging via Electron Forge
- **Windows**: maker script/config present (`make:win`), distribution can be built from the same project
- **Linux**: zip maker is configured in Forge

## Development

```bash
npm install
npm run start
```

Useful scripts:

- `npm run start` - run Electron app in dev mode
- `npm run lint` - run ESLint
- `npm run web:build` - build renderer bundle
- `npm run make:mac` - build macOS DMG
- `npm run make:win` - build Windows distributable
- `npm run package` - package app without making installers

## Installer Output

macOS DMG output path:

- `out/make/Pare.dmg`

## Website

A simple project website is included in:

- `website/index.html`
- `website/downloads.html`

## License

This project is open source under the MIT License.

Copyright (c) 2026 Sudarshan Mukunth

See `LICENSE` for full terms.

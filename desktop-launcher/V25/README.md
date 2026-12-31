# ZUNOX Launcher V26

## Native Windows desktop launcher
V26 uses a native Python/Tkinter interface. It does not require a local browser or HTML runtime. The existing user library in `%APPDATA%\\ZUNOX\\library.json` is retained.

## Interface
- Dashboard with library statistics and continue-playing shortcut.
- Dedicated navigation for library, favorites, recent games, platforms, and settings.
- Search, platform filtering, sorting, and one-click filter reset.
- Responsive two-row library toolbar and a wrapped action grid to keep controls reachable at narrower supported window sizes.
- Horizontal and vertical library scrolling so all columns remain accessible.
- Keyboard shortcuts: Ctrl+F search, Ctrl+N add game, F5 rescan, Enter launch selected game, Delete remove selected game.
- Per-game 0–5 star ratings, editable tags/notes, and tag-aware search.
- Dashboard totals for recorded playtime and launch count; executable sessions update playtime and refresh the dashboard when they close.
- Right-click context menu for common game actions.
- Scan completion refreshes the active page instead of unexpectedly navigating away.
- Invalid manually entered launch targets are rejected before they can be saved as available.
- Extreme or invalid timestamps are displayed safely instead of crashing the library view.

## Data integrity
- Database writes use a temporary file, flush, fsync, and atomic replacement.
- Imported game metadata is normalized and duplicate targets are merged by stable identity.
- Imported settings are strictly allow-listed and type-checked; invalid values and unknown keys are ignored.
- Backup import preserves supported game metadata, favorites, tags, ratings, notes, playtime, and settings.
- Scan warnings are exposed through a scan report.
- Scan results are delivered to the GUI thread through a queue to avoid Tkinter cross-thread UI updates.

## Build and automated verification
On Windows with Python 3.10+, run `build_windows.cmd`. It creates `dist\\ZUNOX_Launcher_V26.exe` as a PyInstaller one-file application.

GitHub Actions compiles the launcher and tests, runs backend regression tests, and builds a Windows x64 executable artifact. The Actions artifact is temporary (14-day retention); this workflow does not publish a GitHub Release automatically.

## Review status and known limitations
See [CODE_AUDIT_V26.md](CODE_AUDIT_V26.md) for the code-review scope, findings, fixes, verification, and remaining manual checks.

Automated tests cover backend data handling and persistence. They do not prove that every Tkinter interaction works on every Windows display scale or that every third-party game's launch behavior is compatible. A native Windows GUI walkthrough and real game-launch tests remain manual checks. Game-time tracking currently measures directly launched EXE processes; shell-opened shortcuts and Steam URI launches are not measured as full sessions.

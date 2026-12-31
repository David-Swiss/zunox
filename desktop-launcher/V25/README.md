# ZUNOX Launcher V26

## Native Windows desktop launcher
V26 uses a native Python/Tkinter interface. It does not require a local browser or HTML runtime. The existing user library in `%APPDATA%\ZUNOX\library.json` is retained.

## Interface
- Dashboard with library statistics and continue-playing shortcut.
- Dedicated navigation for library, favorites, recent games, platforms, and settings.
- Search, platform filtering, and sorting.
- Keyboard shortcuts: Ctrl+F search, Ctrl+N add game, F5 rescan, Enter launch selected game, Delete remove selected game.
- Per-game 0–5 star ratings, editable tags/notes, and tag-aware search.
- Dashboard totals for recorded playtime and launch count; executable sessions update playtime and refresh the dashboard when they close.
- Library columns use compact widths so the table remains usable at the supported minimum window size.
- Imported settings are allow-listed and type-checked; unsupported or malformed values are ignored.
- Right-click context menu for common game actions and one-click filter reset.
- Launch-path changes update stable game IDs and reject collisions with another library entry.
- Imported library metadata is normalized; duplicate IDs and out-of-range timestamps are repaired safely.
- Game actions: start, edit metadata, change start path, favorite, remove, and add.
- Backup export/import that restores supported game metadata, favorites, tags, ratings, notes, playtime, and settings.
- Backup writes use an atomic file replacement; scan warnings are visible in a scan report.
- Scan results are delivered to the GUI thread through a queue to avoid Tkinter cross-thread UI updates.

## Build
On Windows with Python 3.10+, run `build_windows.cmd`. It creates `dist\ZUNOX_Launcher_V26.exe` as a PyInstaller one-file application.

## Automated checks and build
GitHub Actions workflows are included for Python compilation, backend regression tests (including duplicate IDs, timestamp bounds, launch-path collision cases, backup metadata import, atomic database persistence, settings validation, and session tracking), and a Windows x64 PyInstaller build artifact. The Windows workflow uploads the executable as a temporary Actions artifact (14-day retention); it does not publish a GitHub Release automatically.

## Verification status
The source and workflows are committed. At the time of this update, GitHub had not returned a workflow run for the latest commits, so no passing CI result or generated EXE can yet be claimed. A native Windows GUI session and actual game launches still require runtime testing.

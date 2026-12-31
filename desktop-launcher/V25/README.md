# ZUNOX Launcher V26

## Native Windows desktop launcher
V26 uses a native Python/Tkinter interface. It does not require a local browser or HTML runtime. The existing user library in `%APPDATA%\ZUNOX\library.json` is retained.

## Interface
- Dashboard with library statistics and continue-playing shortcut.
- Dedicated navigation for library, favorites, recent games, platforms, and settings.
- Search, platform filtering, and sorting.
- Game actions: start, edit metadata, change start path, favorite, remove, and add.
- Backup export/import and game scanning.
- Scan results are delivered to the GUI thread through a queue to avoid Tkinter cross-thread UI updates.

## Build
On Windows with Python 3.10+, run `build_windows.cmd`. It creates `dist\ZUNOX_Launcher_V26.exe` as a PyInstaller one-file application.

## Verification status
The source update is committed. A native Windows GUI session, actual client launches, Windows registry scanning, and the generated EXE have not been verified in this environment. Do not treat the EXE as tested until it has been built and exercised on Windows.

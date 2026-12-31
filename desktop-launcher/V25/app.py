from __future__ import annotations
import json, os, queue, threading, time, tkinter as tk
from pathlib import Path
import subprocess
from tkinter import ttk, filedialog, messagebox, simpledialog
import backend as core

VERSION = "26"
BG = "#0b1220"
SIDEBAR = "#0e192b"
PANEL = "#121f33"
PANEL_HI = "#192b45"
BORDER = "#263a56"
FG = "#edf3fc"
MUTED = "#93a5bf"
ACCENT = "#a6f45b"
FONT = ("Segoe UI", 10)
TITLE = ("Segoe UI Semibold", 22)
SMALL = ("Segoe UI", 9)

class ZunoxApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("ZUNOX Launcher · V26")
        self.geometry("1280x820")
        self.minsize(980, 660)
        self.configure(bg=BG)
        self.events = queue.Queue()
        self.last_scan_warnings = []
        self.page = "home"
        self.mode = "grid"
        self.query = tk.StringVar()
        self.platform = tk.StringVar(value="Alle Plattformen")
        self.sort = tk.StringVar(value="Name")
        self.status = tk.StringVar(value="Deine Spiele. Ein Ort.")
        self._style()
        core.load_db()
        self._build_shell()
        self.bind("<Control-f>", self._focus_search)
        self.bind("<Control-n>", lambda e: self.add_game())
        self.bind("<F5>", lambda e: self.scan())
        self.bind("<Return>", lambda e: self.launch_selected() if self.page in ("library", "favorites", "recent") else None)
        self.bind("<Delete>", lambda e: self.remove_selected() if self.page in ("library", "favorites", "recent") else None)
        self.show("home")
        self.after(120, self._poll)
        if not core.STATE["games"]:
            self.after(500, self.scan)

    def _style(self):
        s = ttk.Style(self)
        s.theme_use("clam")
        s.configure("TCombobox", fieldbackground=PANEL_HI, background=PANEL_HI,
                    foreground=FG, arrowcolor=ACCENT, bordercolor=BORDER, padding=7)
        s.map("TCombobox", fieldbackground=[("readonly", PANEL_HI)],
              foreground=[("readonly", FG)])
        s.configure("Treeview", background=PANEL, fieldbackground=PANEL,
                    foreground=FG, rowheight=42, borderwidth=0, font=FONT)
        s.configure("Treeview.Heading", background=PANEL_HI, foreground=MUTED,
                    font=("Segoe UI Semibold", 9), relief="flat", padding=9)
        s.map("Treeview", background=[("selected", "#254466")],
              foreground=[("selected", "#ffffff")])

    def _build_shell(self):
        self.grid_columnconfigure(1, weight=1)
        self.grid_rowconfigure(0, weight=1)
        side = tk.Frame(self, bg=SIDEBAR, width=232)
        side.grid(row=0, column=0, sticky="ns")
        side.grid_propagate(False)
        tk.Label(side, text="ZUNOX", bg=SIDEBAR, fg=ACCENT,
                 font=("Segoe UI Black", 26)).pack(anchor="w", padx=24, pady=(28, 0))
        tk.Label(side, text="YOUR GAME LIBRARY", bg=SIDEBAR, fg=MUTED,
                 font=("Segoe UI", 8, "bold")).pack(anchor="w", padx=27, pady=(0, 28))
        self.nav_buttons = {}
        for key, title in (("home", "Übersicht"), ("library", "Alle Spiele"),
                           ("favorites", "Favoriten"), ("recent", "Zuletzt gespielt"),
                           ("platforms", "Plattformen"), ("settings", "Einstellungen")):
            b = tk.Button(side, text=title, anchor="w", command=lambda k=key: self.show(k),
                          bg=SIDEBAR, fg=FG, activebackground=PANEL_HI,
                          activeforeground=ACCENT, relief="flat", bd=0,
                          font=("Segoe UI Semibold", 10), padx=22, pady=12,
                          cursor="hand2")
            b.pack(fill="x", padx=10, pady=2)
            self.nav_buttons[key] = b
        tk.Frame(side, bg=BORDER, height=1).pack(fill="x", padx=20, pady=20)
        tk.Label(side, text="LAUNCHER", bg=SIDEBAR, fg=MUTED,
                 font=("Segoe UI", 8, "bold")).pack(anchor="w", padx=24)
        tk.Label(side, text="VERSION 26", bg=SIDEBAR, fg=ACCENT,
                 font=("Segoe UI Semibold", 11)).pack(anchor="w", padx=24, pady=(5, 0))
        main = tk.Frame(self, bg=BG)
        main.grid(row=0, column=1, sticky="nsew")
        main.grid_columnconfigure(0, weight=1)
        main.grid_rowconfigure(1, weight=1)
        top = tk.Frame(main, bg=BG)
        top.grid(row=0, column=0, sticky="ew", padx=34, pady=(26, 8))
        self.page_title = tk.Label(top, text="Übersicht", bg=BG, fg=FG, font=TITLE)
        self.page_title.pack(side="left")
        tk.Label(top, text="V26", bg="#1d3025", fg=ACCENT,
                 font=("Segoe UI Semibold", 9), padx=12, pady=6).pack(side="right")
        self.body = tk.Frame(main, bg=BG)
        self.body.grid(row=1, column=0, sticky="nsew", padx=34, pady=12)
        self.body.grid_columnconfigure(0, weight=1)
        foot = tk.Frame(main, bg=BG)
        foot.grid(row=2, column=0, sticky="ew", padx=34, pady=(0, 15))
        tk.Label(foot, textvariable=self.status, bg=BG, fg=MUTED,
                 font=SMALL, anchor="w").pack(side="left")
        tk.Button(foot, text="＋ Spiel hinzufügen", command=self.add_game,
                  bg=ACCENT, fg="#0a1420", activebackground="#c6ff8d",
                  relief="flat", font=("Segoe UI Semibold", 9),
                  padx=13, pady=7, cursor="hand2").pack(side="right")

    def _clear(self):
        for child in self.body.winfo_children():
            child.destroy()

    def _heading(self, text, subtitle=None):
        tk.Label(self.body, text=text, bg=BG, fg=FG,
                 font=("Segoe UI Semibold", 15)).pack(anchor="w", pady=(4, 5))
        if subtitle:
            tk.Label(self.body, text=subtitle, bg=BG, fg=MUTED,
                     font=SMALL).pack(anchor="w", pady=(0, 12))

    def _button(self, parent, text, command, primary=False):
        return tk.Button(parent, text=text, command=command,
                         bg=ACCENT if primary else PANEL_HI,
                         fg="#0a1420" if primary else FG,
                         activebackground="#c6ff8d" if primary else "#254466",
                         activeforeground="#0a1420" if primary else FG,
                         relief="flat", bd=0, font=("Segoe UI Semibold", 9),
                         padx=13, pady=9, cursor="hand2")

    def show(self, page):
        self.page = page
        names = {"home":"Übersicht", "library":"Alle Spiele", "favorites":"Favoriten",
                 "recent":"Zuletzt gespielt", "platforms":"Plattformen", "settings":"Einstellungen"}
        self.page_title.configure(text=names.get(page, "ZUNOX"))
        for k, b in self.nav_buttons.items():
            b.configure(bg=PANEL_HI if k == page else SIDEBAR,
                        fg=ACCENT if k == page else FG)
        self._clear()
        if page == "home": self._home()
        elif page in ("library", "favorites", "recent"): self._library()
        elif page == "platforms": self._platforms()
        elif page == "settings": self._settings()

    def _home(self):
        games = core.STATE["games"]
        installed = sum(bool(g.get("installed")) for g in games)
        favorites = sum(bool(g.get("fav")) for g in games)
        stats = tk.Frame(self.body, bg=BG)
        stats.pack(fill="x", pady=(8, 24))
        total_playtime = sum(max(0, int(g.get("total_seconds", 0) or 0)) for g in games)
        total_hours = total_playtime // 3600
        total_launches = sum(max(0, int(g.get("launches", 0) or 0)) for g in games)
        for title, value in (("SPIELE", len(games)), ("INSTALLIERT", installed), ("FAVORITEN", favorites), ("SPIELZEIT", f"{total_hours} h"), ("STARTS", total_launches)):
            box = tk.Frame(stats, bg=PANEL, padx=18, pady=15)
            box.pack(side="left", fill="x", expand=True, padx=(0, 12))
            tk.Label(box, text=title, bg=PANEL, fg=MUTED,
                     font=("Segoe UI", 8, "bold")).pack(anchor="w")
            tk.Label(box, text=str(value), bg=PANEL, fg=FG,
                     font=("Segoe UI Semibold", 24)).pack(anchor="w", pady=(3, 0))
        recent = sorted((g for g in games if g.get("last")), key=lambda g: -g["last"])
        if recent:
            g = recent[0]
            hero = tk.Frame(self.body, bg=PANEL, padx=24, pady=22)
            hero.pack(fill="x", pady=(0, 22))
            tk.Label(hero, text="WEITERSPIELEN", bg=PANEL, fg=ACCENT,
                     font=("Segoe UI", 8, "bold")).pack(anchor="w")
            tk.Label(hero, text=g.get("name", "Unbekannt"), bg=PANEL, fg=FG,
                     font=("Segoe UI Semibold", 20)).pack(anchor="w", pady=(8, 2))
            tk.Label(hero, text=f'{g.get("source","")}  ·  Zuletzt gespielt',
                     bg=PANEL, fg=MUTED, font=SMALL).pack(anchor="w", pady=(0, 12))
            self._button(hero, "▶  STARTEN", lambda x=g: self.launch(x), True).pack(anchor="w")
        self._heading("Schnellzugriff", "Direkt zu den wichtigsten Bereichen.")
        grid = tk.Frame(self.body, bg=BG)
        grid.pack(fill="x")
        actions = [("Spielebibliothek", "Durchsuche und verwalte deine Spiele.", lambda:self.show("library")),
                   ("Spiele erkennen", "Installierte Spiele automatisch suchen.", self.scan),
                   ("Favoriten", "Deine markierten Spiele.", lambda:self.show("favorites")),
                   ("Backup importieren", "Eine vorhandene Bibliothek übernehmen.", self.import_backup)]
        for i, (title, desc, cmd) in enumerate(actions):
            box = tk.Frame(grid, bg=PANEL, padx=18, pady=16)
            box.grid(row=i//2, column=i%2, sticky="nsew", padx=(0,12), pady=(0,12))
            grid.grid_columnconfigure(i%2, weight=1)
            tk.Label(box, text=title, bg=PANEL, fg=FG,
                     font=("Segoe UI Semibold", 12)).pack(anchor="w")
            tk.Label(box, text=desc, bg=PANEL, fg=MUTED, font=SMALL,
                     wraplength=340, justify="left").pack(anchor="w", pady=8)
            self._button(box, "ÖFFNEN  →", cmd).pack(anchor="w")

    def _library(self):
        self._heading("Deine Sammlung", "Suche, filtere und starte deine installierten Spiele.")
        bar = tk.Frame(self.body, bg=BG)
        bar.pack(fill="x", pady=(0, 12))
        search_row = tk.Frame(bar, bg=BG)
        search_row.pack(fill="x", pady=(0, 8))
        search = tk.Entry(search_row, textvariable=self.query, bg=PANEL_HI, fg=FG,
                          insertbackground=FG, relief="flat", font=FONT)
        search.pack(side="left", fill="x", expand=True, ipady=9)
        self.search_entry = search
        search.bind("<KeyRelease>", lambda e: self._populate())
        self._button(search_row, "Suchen", self._populate).pack(side="left", padx=(8, 0))
        filter_row = tk.Frame(bar, bg=BG)
        filter_row.pack(fill="x")
        platforms = ["Alle Plattformen"] + sorted({g.get("source", "Unbekannt") for g in core.STATE["games"]})
        cb = ttk.Combobox(filter_row, textvariable=self.platform, values=platforms,
                          state="readonly", width=19)
        self.platform_combo = cb
        cb.pack(side="left", padx=(0, 8))
        cb.bind("<<ComboboxSelected>>", lambda e: self._populate())
        sort = ttk.Combobox(filter_row, textvariable=self.sort,
                            values=["Name", "Plattform", "Zuletzt gespielt", "Neu hinzugefügt"],
                            state="readonly", width=18)
        sort.pack(side="left")
        sort.bind("<<ComboboxSelected>>", lambda e: self._populate())
        self._button(filter_row, "Filter zurücksetzen", self._reset_filters).pack(side="left", padx=(8, 0))
        columns = ("name", "source", "collection", "rating", "state", "last")
        table_frame = tk.Frame(self.body, bg=BG)
        table_frame.pack(fill="both", expand=True)
        self.table = ttk.Treeview(table_frame, columns=columns, show="headings", selectmode="browse")
        for col, title, width in (("name","SPIEL",245),("source","PLATTFORM",125),
                                  ("collection","SAMMLUNG",135),("rating","BEWERTUNG",95),
                                  ("state","STATUS",105),("last","ZULETZT GESPIELT",135)):
            self.table.heading(col, text=title)
            self.table.column(col, width=width, anchor="w")
        scroll = ttk.Scrollbar(table_frame, orient="vertical", command=self.table.yview)
        hscroll = ttk.Scrollbar(table_frame, orient="horizontal", command=self.table.xview)
        self.table.configure(yscrollcommand=scroll.set, xscrollcommand=hscroll.set)
        table_frame.grid_rowconfigure(0, weight=1)
        table_frame.grid_columnconfigure(0, weight=1)
        self.table.grid(row=0, column=0, sticky="nsew")
        scroll.grid(row=0, column=1, sticky="ns")
        hscroll.grid(row=1, column=0, sticky="ew")
        self.empty_label = tk.Label(table_frame, text="Keine Spiele gefunden. Passe den Filter an oder füge ein Spiel hinzu.",
                                    bg=PANEL, fg=MUTED, font=FONT, padx=24, pady=18)
        self.empty_label.place(relx=0.5, rely=0.5, anchor="center")
        self.table.bind("<Double-1>", lambda e:self.launch_selected())
        self.table.bind("<Button-3>", self._game_context_menu)
        self.table.bind("<Shift-F10>", self._game_context_menu)
        actions = tk.Frame(self.body, bg=BG)
        actions.pack(fill="x", pady=12)
        action_items = (("▶ STARTEN", self.launch_selected, True),
                        ("Details", self.edit_game, False),
                        ("★ Favorit", self.toggle_fav, False),
                        ("Pfad ändern", self.change_path, False),
                        ("Bewertung", self.rate_selected, False),
                        ("Entfernen", self.remove_selected, False))
        for index, (title, command, primary) in enumerate(action_items):
            button = self._button(actions, title, command, primary)
            button.grid(row=index // 3, column=index % 3, sticky="ew",
                        padx=(0, 8), pady=4)
        for column in range(3):
            actions.grid_columnconfigure(column, weight=1)
        self._populate()

    def _reset_filters(self):
        self.query.set("")
        self.platform.set("Alle Plattformen")
        self.sort.set("Name")
        self._populate()
        self.status.set("Filter zurückgesetzt.")

    def _game_context_menu(self, event):
        if not hasattr(self, "table") or not self.table.winfo_exists():
            return "break"
        row = self.table.identify_row(event.y) if hasattr(event, "y") else ""
        if row:
            self.table.selection_set(row)
            self.table.focus(row)
        if not self.table.selection():
            return "break"
        menu = tk.Menu(self, tearoff=0, bg=PANEL_HI, fg=FG,
                       activebackground="#254466", activeforeground=FG)
        menu.add_command(label="▶  Spiel starten", command=self.launch_selected)
        menu.add_command(label="Details bearbeiten", command=self.edit_game)
        menu.add_command(label="★  Favorit umschalten", command=self.toggle_fav)
        menu.add_command(label="Bewertung ändern", command=self.rate_selected)
        menu.add_separator()
        menu.add_command(label="Startpfad ändern", command=self.change_path)
        menu.add_command(label="Aus Bibliothek entfernen", command=self.remove_selected)
        try:
            menu.tk_popup(event.x_root, event.y_root)
        finally:
            menu.grab_release()
        return "break"

    def _visible_games(self):
        q = self.query.get().casefold().strip()
        result = []
        for g in core.STATE["games"]:
            if g.get("hidden"): continue
            if self.page == "favorites" and not g.get("fav"): continue
            if self.page == "recent" and not g.get("last"): continue
            if self.platform.get() != "Alle Plattformen" and g.get("source") != self.platform.get(): continue
            hay = " ".join(str(x) for x in (g.get("name",""),g.get("source",""),g.get("collection",""),g.get("notes","")," ".join(g.get("tags",[]) if isinstance(g.get("tags"),list) else [])))
            if q and q not in hay.casefold(): continue
            result.append(g)
        key = {"Name":lambda g:g.get("name","").casefold(),
               "Plattform":lambda g:(g.get("source",""),g.get("name","").casefold()),
               "Zuletzt gespielt":lambda g:-int(g.get("last",0)),
               "Neu hinzugefügt":lambda g:-int(g.get("added",0))}
        return sorted(result,key=key.get(self.sort.get(),key["Name"]))

    def _populate(self):
        if not hasattr(self,"table") or not self.table.winfo_exists(): return
        self.table.delete(*self.table.get_children())
        platforms = ["Alle Plattformen"] + sorted({
            str(game.get("source", "Unbekannt")) for game in core.STATE["games"]
        })
        if hasattr(self, "platform_combo") and self.platform_combo.winfo_exists():
            self.platform_combo.configure(values=platforms)
        if self.platform.get() not in platforms:
            self.platform.set("Alle Plattformen")
        visible = self._visible_games()
        if visible:
            self.empty_label.place_forget()
        else:
            self.empty_label.place(relx=0.5, rely=0.5, anchor="center")
        for g in visible:
            try:
                last = time.strftime("%d.%m.%Y", time.localtime(g["last"])) if g.get("last") else "Noch nie"
            except (OverflowError, OSError, ValueError):
                last = "Unbekannt"
            self.table.insert("", "end", iid=g["id"], values=(g.get("name",""),g.get("source",""),
                g.get("collection","Nicht zugeordnet"),"★"*max(0,min(5,int(g.get("rating",0) or 0))),
                "Verfügbar" if g.get("installed") else "Nicht gefunden",last))

    def selected(self):
        if not hasattr(self,"table") or not self.table.winfo_exists(): return None
        ids = self.table.selection()
        return next((g for g in core.STATE["games"] if ids and g.get("id")==ids[0]),None)

    def launch_selected(self):
        g = self.selected()
        if not g: return self._info("Spiel auswählen","Bitte wähle zuerst ein Spiel aus.")
        self.launch(g)

    def launch(self,g):
        try:
            target = str(g.get("target","")).strip()
            if not target:
                raise ValueError("Für dieses Spiel ist kein Startziel gespeichert.")
            if os.name != "nt":
                raise OSError("Spielstarts sind in dieser Version für Windows vorgesehen.")
            if target.startswith("steam://"):
                os.startfile(target)
            else:
                path = Path(target).expanduser()
                if not path.is_file():
                    raise FileNotFoundError("Die Startdatei wurde nicht gefunden. Bitte korrigiere den Startpfad in den Spieldetails.")
                if path.suffix.lower() not in {".exe", ".lnk", ".bat", ".cmd"}:
                    raise ValueError("Dieses Dateiformat kann ZUNOX nicht als Spiel starten.")
                if path.suffix.lower() == ".exe":
                    process = subprocess.Popen([str(path)], cwd=str(path.parent), shell=False)
                    threading.Thread(target=core.track_session,
                                     args=(g.get("id"), process, self.events), daemon=True).start()
                else:
                    os.startfile(str(path))
            g["last"] = int(time.time())
            g["launches"] = int(g.get("launches",0))+1
            core.save_db()
            self.status.set("Gestartet: "+g.get("name","Spiel"))
            self._populate()
        except Exception as e:
            self._error("Start fehlgeschlagen",str(e))

    def rate_selected(self):
        g = self.selected()
        if not g:
            return self._info("Spiel auswählen", "Bitte wähle zuerst ein Spiel aus.")
        value = simpledialog.askinteger("Spiel bewerten", "Bewertung von 0 bis 5 Sternen:",
                                        parent=self, minvalue=0, maxvalue=5,
                                        initialvalue=int(g.get("rating", 0) or 0))
        if value is not None:
            g["rating"] = value
            self._save_refresh("Bewertung gespeichert.")

    def _focus_search(self, _event=None):
        if self.page in ("library", "favorites", "recent") and hasattr(self, "search_entry"):
            self.search_entry.focus_set()
            self.search_entry.selection_range(0, "end")
        return "break"

    def toggle_fav(self):
        g = self.selected()
        if g:
            g["fav"] = not bool(g.get("fav"))
            self._save_refresh("Favorit aktualisiert.")

    def change_path(self):
        g = self.selected()
        if not g: return self._info("Spiel auswählen","Bitte wähle zuerst ein Spiel aus.")
        p = filedialog.askopenfilename(parent=self,title="Startdatei auswählen",
            filetypes=[("Programme","*.exe *.lnk *.bat *.cmd"),("Alle Dateien","*.*")])
        if p:
            try: core.set_game_target(g, p)
            except ValueError as e: return self._error("Pfad nicht übernommen", str(e))
            self._save_refresh("Startpfad gespeichert.")

    def edit_game(self):
        g = self.selected()
        if not g: return self._info("Spiel auswählen","Bitte wähle zuerst ein Spiel aus.")
        w = tk.Toplevel(self)
        w.title("Spieldetails bearbeiten")
        w.configure(bg=BG)
        w.geometry("650x560")
        w.minsize(560,500)
        w.transient(self)
        w.grab_set()
        w.grid_columnconfigure(1, weight=1)
        playtime = max(0, int(g.get("total_seconds", 0) or 0))
        hours, remainder = divmod(playtime, 3600)
        minutes = remainder // 60
        tk.Label(w, text=f'{g.get("source", "Unbekannt")}  ·  {int(g.get("launches", 0) or 0)} Starts  ·  {hours} Std. {minutes} Min. Spielzeit',
                 bg=BG, fg=ACCENT, font=SMALL).grid(row=0, column=0, columnspan=2,
                 sticky="w", padx=22, pady=(20,12))
        fields = {}
        for i,(key,title) in enumerate((("name","Name"),("collection","Kategorie"),("target","Startziel"),("tags","Tags (Komma getrennt)")) , start=1):
            tk.Label(w,text=title,bg=BG,fg=MUTED,font=SMALL).grid(row=i,column=0,sticky="w",padx=22,pady=8)
            e=tk.Entry(w,bg=PANEL_HI,fg=FG,insertbackground=FG,relief="flat",font=FONT)
            value = ", ".join(g.get("tags", [])) if key == "tags" else str(g.get(key,""))
            e.insert(0,value)
            e.grid(row=i,column=1,sticky="ew",padx=22,pady=8,ipady=7)
            fields[key]=e
        tk.Label(w,text="Notizen",bg=BG,fg=MUTED,font=SMALL).grid(row=5,column=0,sticky="nw",padx=22,pady=8)
        notes=tk.Text(w,bg=PANEL_HI,fg=FG,insertbackground=FG,relief="flat",
                      font=FONT,height=6,wrap="word",undo=True)
        notes.insert("1.0",str(g.get("notes","")))
        notes.grid(row=5,column=1,sticky="nsew",padx=22,pady=8)
        w.grid_rowconfigure(5,weight=1)
        def save():
            name=fields["name"].get().strip()
            target=fields["target"].get().strip()
            if not name or not target:
                return self._error("Ungültige Eingabe","Name und Startziel dürfen nicht leer sein.")
            if len(name)>120:
                return self._error("Ungültige Eingabe","Der Spielname darf maximal 120 Zeichen lang sein.")
            tags=[]
            for item in fields["tags"].get().split(","):
                tag=item.strip()[:30]
                if tag and tag.casefold() not in [x.casefold() for x in tags]:
                    tags.append(tag)
            if not target.startswith("steam://"):
                candidate = Path(target).expanduser()
                if candidate.suffix.lower() not in {".exe", ".lnk", ".bat", ".cmd"} or not candidate.is_file():
                    return self._error("Ungültiges Startziel",
                                       "Wähle eine vorhandene EXE-, LNK-, BAT- oder CMD-Datei aus.")
            try:
                core.set_game_target(g, target)
            except ValueError as e:
                return self._error("Startziel nicht übernommen", str(e))
            g.update(name=name,collection=fields["collection"].get().strip()[:40] or "Nicht zugeordnet",
                     notes=notes.get("1.0","end-1c")[:2000],tags=tags[:20])
            self._save_refresh("Spieldetails gespeichert.")
            w.destroy()
        buttons=tk.Frame(w,bg=BG)
        buttons.grid(row=6,column=0,columnspan=2,sticky="e",padx=22,pady=18)
        self._button(buttons,"Abbrechen",w.destroy).pack(side="right",padx=(8,0))
        self._button(buttons,"Speichern",save,True).pack(side="right")

    def remove_selected(self):
        g=self.selected()
        if not g: return self._info("Spiel auswählen","Bitte wähle zuerst ein Spiel aus.")
        if messagebox.askyesno("Spiel entfernen",f'„{g.get("name","")}“ aus der Bibliothek entfernen?\nDas Spiel wird nicht deinstalliert.',parent=self):
            core.STATE["games"].remove(g); self._save_refresh("Spiel entfernt.")

    def add_game(self):
        p=filedialog.askopenfilename(parent=self,title="Spiel auswählen",
            filetypes=[("Programme","*.exe *.lnk *.bat *.cmd"),("Alle Dateien","*.*")])
        if not p: return
        try:
            core.add_game(Path(p).stem,"Manuell",str(Path(p)),True)
            self._save_refresh("Spiel hinzugefügt.")
        except Exception as e: self._error("Hinzufügen fehlgeschlagen",str(e))

    def scan(self):
        if core.STATE.get("scanning"): return self.status.set("Ein Scan läuft bereits …")
        self.status.set("Suche installierte Spiele …")
        def work():
            try:
                core.scan()
                self.events.put(("scan",f'Scan abgeschlossen · {len(core.STATE["games"])} Spiele'))
            except Exception as e: self.events.put(("error",str(e)))
        threading.Thread(target=work,daemon=True).start()

    def _platforms(self):
        self._heading("Plattformen","Erkannte Quellen in deiner Bibliothek.")
        counts={}
        for g in core.STATE["games"]: counts[g.get("source","Unbekannt")]=counts.get(g.get("source","Unbekannt"),0)+1
        if not counts:
            tk.Label(self.body,text="Noch keine Spiele gefunden. Starte einen Scan.",bg=BG,fg=MUTED,font=FONT).pack(anchor="w")
        for name,count in sorted(counts.items()):
            box=tk.Frame(self.body,bg=PANEL,padx=18,pady=14); box.pack(fill="x",pady=5)
            tk.Label(box,text=name,bg=PANEL,fg=FG,font=("Segoe UI Semibold",11)).pack(side="left")
            tk.Label(box,text=f"{count} Spiele",bg=PANEL,fg=ACCENT,font=FONT).pack(side="right")

    def _settings(self):
        self._heading("Einstellungen","Daten, Sicherungen und Diagnose.")
        for title,desc,actions in (
            ("Bibliothek sichern","Exportiere deine Spielbibliothek als JSON.",[("Backup exportieren",self.export_backup)]),
            ("Bibliothek wiederherstellen","Importiere eine vorhandene ZUNOX-Sicherung.",[("Backup importieren",self.import_backup)]),
            ("Spiele erkennen","Suche erneut nach installierten Spielen.",[("Scan starten",self.scan),("Scan-Protokoll",self.show_scan_report)]),
            ("Datenordner","Öffne den Ordner mit Bibliothek und Protokoll.",[("Ordner öffnen",self.open_data)])):
            box=tk.Frame(self.body,bg=PANEL,padx=18,pady=14); box.pack(fill="x",pady=6)
            tk.Label(box,text=title,bg=PANEL,fg=FG,font=("Segoe UI Semibold",11)).pack(anchor="w")
            tk.Label(box,text=desc,bg=PANEL,fg=MUTED,font=SMALL).pack(anchor="w",pady=5)
            for label,cmd in actions: self._button(box,label,cmd).pack(anchor="w",pady=(4,0))

    def export_backup(self):
        p=filedialog.asksaveasfilename(parent=self,defaultextension=".json",
            initialfile="ZUNOX-Backup.json",filetypes=[("JSON","*.json")])
        if not p: return
        try:
            Path(p).write_text(json.dumps({"version":VERSION,"games":core.STATE["games"],
                "settings":core.STATE.get("settings",{})},ensure_ascii=False,indent=2),"utf-8")
            self.status.set("Backup exportiert.")
        except Exception as e: self._error("Backup fehlgeschlagen",str(e))

    def import_backup(self):
        p=filedialog.askopenfilename(parent=self,title="ZUNOX-Backup auswählen",filetypes=[("JSON","*.json")])
        if not p: return
        try:
            data=json.loads(Path(p).read_text("utf-8"))
            if not isinstance(data,dict) or not isinstance(data.get("games"),list):
                raise ValueError("Ungültiges Backup-Format.")
            count=core.import_games(data["games"], settings=data.get("settings"))
            self.status.set(f"{count} neue Spiele importiert · Metadaten übernommen.")
            self.show("library")
        except Exception as e:
            self._error("Import fehlgeschlagen",str(e))

    def show_scan_report(self):
        if not self.last_scan_warnings:
            return self._info("Scan-Protokoll", "Beim letzten Scan wurden keine Fehler gemeldet.")
        messagebox.showwarning("Scan-Protokoll", "Beim letzten Scan gab es Hinweise: " + "; ".join(self.last_scan_warnings), parent=self)

    def open_data(self):
        try:
            if os.name=="nt": os.startfile(core.ROOT)
            else: self._info("Datenordner",str(core.ROOT))
        except Exception as e: self._error("Ordner konnte nicht geöffnet werden",str(e))

    def _save_refresh(self,msg):
        try: core.save_db(); self.status.set(msg); self._populate()
        except Exception as e: self._error("Speichern fehlgeschlagen",str(e))

    def _poll(self):
        try:
            while True:
                kind,msg=self.events.get_nowait()
                if kind=="scan":
                    self.last_scan_warnings = list(core.STATE.get("warnings", []))
                    warning_count = len(self.last_scan_warnings)
                    self.status.set(msg + (f" · {warning_count} Hinweise" if warning_count else " · Keine Fehler"))
                    if self.page in ("library", "favorites", "recent"):
                        self._populate()
                    elif self.page == "platforms":
                        self.show("platforms")
                    elif self.page == "home":
                        self.show("home")
                elif kind=="session":
                    self.status.set(msg)
                    if self.page=="home": self.show("home")
                else: self._error("Fehler",msg)
        except queue.Empty: pass
        self.after(120,self._poll)

    def _info(self,title,msg): messagebox.showinfo(title,msg,parent=self)
    def _error(self,title,msg): messagebox.showerror(title,msg,parent=self)

if __name__ == "__main__":
    app=ZunoxApp()
    app.mainloop()

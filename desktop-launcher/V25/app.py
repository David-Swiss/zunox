from __future__ import annotations
import tkinter as tk
from tkinter import ttk, filedialog, messagebox, simpledialog
import threading, os, json, time
from pathlib import Path
import backend as core

VERSION = '25'
BG='#0a1020'; PANEL='#111d33'; PANEL2='#172640'; FG='#edf4ff'; MUTED='#9aabc5'; GREEN='#a4ff4f'; BORDER='#263a59'

class ZunoxApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title('ZUNOX Launcher · V25')
        self.geometry('1180x760'); self.minsize(900,600); self.configure(bg=BG)
        core.load_db()
        self.query=tk.StringVar(); self.status=tk.StringVar(value='Deine Spiele an einem Ort.')
        self._style(); self._shell(); self.show_home()
        if not core.STATE['games']: self.after(400,self.scan)
        self.after(1200,self.refresh_status)

    def _style(self):
        s=ttk.Style(self); s.theme_use('clam')
        s.configure('Treeview',background=PANEL,foreground=FG,fieldbackground=PANEL,rowheight=38,borderwidth=0,font=('Segoe UI',10))
        s.configure('Treeview.Heading',background=PANEL2,foreground=MUTED,font=('Segoe UI Semibold',9),relief='flat')
        s.map('Treeview',background=[('selected','#25466a')],foreground=[('selected','#ffffff')])
        s.configure('TEntry',fieldbackground=PANEL2,foreground=FG,insertcolor=FG,bordercolor=BORDER)

    def _shell(self):
        self.grid_columnconfigure(1,weight=1); self.grid_rowconfigure(0,weight=1)
        self.side=tk.Frame(self,bg='#0d1729',width=220); self.side.grid(row=0,column=0,sticky='ns'); self.side.grid_propagate(False)
        tk.Label(self.side,text='ZUNOX',font=('Segoe UI Black',24),fg=GREEN,bg='#0d1729').pack(anchor='w',padx=24,pady=(26,0))
        tk.Label(self.side,text='GAME LAUNCHER',font=('Segoe UI',8,'bold'),fg=MUTED,bg='#0d1729').pack(anchor='w',padx=26,pady=(0,30))
        for label,cmd in [('ÜBERSICHT',self.show_home),('SPIELBIBLIOTHEK',self.show_library),('FAVORITEN',lambda:self.show_library('fav')),('SPIELE SCANNEN',self.scan),('BACKUP IMPORTIEREN',self.import_backup)]:
            self.nav(label,cmd)
        tk.Frame(self.side,bg=BORDER,height=1).pack(fill='x',padx=18,pady=22)
        tk.Label(self.side,text='LAUNCHER VERSION',fg=MUTED,bg='#0d1729',font=('Segoe UI',8,'bold')).pack(anchor='w',padx=24)
        tk.Label(self.side,text='V25',fg=GREEN,bg='#0d1729',font=('Segoe UI Semibold',14)).pack(anchor='w',padx=24,pady=(3,0))
        self.main=tk.Frame(self,bg=BG); self.main.grid(row=0,column=1,sticky='nsew'); self.main.grid_columnconfigure(0,weight=1); self.main.grid_rowconfigure(1,weight=1)
        top=tk.Frame(self.main,bg=BG); top.grid(row=0,column=0,sticky='ew',padx=34,pady=(26,10))
        self.page_title=tk.Label(top,text='Übersicht',font=('Segoe UI Semibold',22),fg=FG,bg=BG); self.page_title.pack(side='left')
        tk.Label(top,text='V25',font=('Segoe UI Bold',9),fg=GREEN,bg='#1c3025',padx=10,pady=5).pack(side='right')
        self.content=tk.Frame(self.main,bg=BG); self.content.grid(row=1,column=0,sticky='nsew',padx=34,pady=12)
        foot=tk.Label(self.main,textvariable=self.status,fg=MUTED,bg=BG,anchor='w',font=('Segoe UI',9)); foot.grid(row=2,column=0,sticky='ew',padx=34,pady=(0,14))

    def nav(self,text,cmd):
        b=tk.Button(self.side,text=text,command=cmd,anchor='w',relief='flat',bd=0,bg='#0d1729',fg=FG,activebackground=PANEL2,activeforeground=GREEN,font=('Segoe UI Semibold',9),padx=24,pady=12,cursor='hand2')
        b.pack(fill='x')
        b.bind('<Enter>',lambda e:b.configure(fg=GREEN)); b.bind('<Leave>',lambda e:b.configure(fg=FG))

    def clear(self):
        for w in self.content.winfo_children(): w.destroy()

    def card(self,parent,title,desc,cmd,accent=GREEN):
        f=tk.Frame(parent,bg=PANEL,highlightbackground=BORDER,highlightthickness=1,padx=20,pady=18)
        tk.Label(f,text=title,fg=accent,bg=PANEL,font=('Segoe UI Semibold',13)).pack(anchor='w')
        tk.Label(f,text=desc,fg=MUTED,bg=PANEL,font=('Segoe UI',9),wraplength=260,justify='left').pack(anchor='w',pady=(8,16))
        tk.Button(f,text='ÖFFNEN  →',command=cmd,bg=PANEL2,fg=FG,activebackground='#25466a',activeforeground=FG,relief='flat',padx=12,pady=8,cursor='hand2').pack(anchor='w')
        return f

    def show_home(self):
        self.page_title.configure(text='Übersicht'); self.clear()
        games=core.STATE['games']; fav=sum(bool(g.get('fav')) for g in games); installed=sum(bool(g.get('installed')) for g in games)
        stats=tk.Frame(self.content,bg=BG); stats.pack(fill='x',pady=(8,26))
        for label,value in [('SPIELE',len(games)),('VERFÜGBAR',installed),('FAVORITEN',fav)]:
            p=tk.Frame(stats,bg=PANEL,padx=20,pady=15); p.pack(side='left',fill='x',expand=True,padx=(0,12))
            tk.Label(p,text=label,fg=MUTED,bg=PANEL,font=('Segoe UI',8,'bold')).pack(anchor='w')
            tk.Label(p,text=str(value),fg=FG,bg=PANEL,font=('Segoe UI Semibold',23)).pack(anchor='w',pady=(3,0))
        tk.Label(self.content,text='Was möchtest du tun?',fg=FG,bg=BG,font=('Segoe UI Semibold',16)).pack(anchor='w',pady=(0,14))
        grid=tk.Frame(self.content,bg=BG); grid.pack(fill='x')
        for i,(title,desc,cmd) in enumerate([
            ('Spielbibliothek','Alle installierten und manuell hinzugefügten Spiele durchsuchen.',self.show_library),
            ('Spiele erkennen','Steam, Epic Games und Windows-Verknüpfungen automatisch finden.',self.scan),
            ('Favoriten','Direkt zu deinen markierten Spielen springen.',lambda:self.show_library('fav')),
            ('Backup importieren','Eine vorhandene ZUNOX-Bibliothek oder JSON-Sicherung übernehmen.',self.import_backup)]):
            c=self.card(grid,title,desc,cmd); c.grid(row=i//2,column=i%2,sticky='nsew',padx=(0,14),pady=(0,14)); grid.grid_columnconfigure(i%2,weight=1)
        tk.Label(self.content,text='V25 · Native Desktop-Oberfläche · Keine HTML-Seite und kein lokaler Browser-Server',fg=MUTED,bg=BG,font=('Segoe UI',9)).pack(anchor='w',pady=18)

    def show_library(self,mode='all'):
        self.page_title.configure(text='Spielbibliothek' if mode=='all' else 'Favoriten'); self.clear()
        bar=tk.Frame(self.content,bg=BG); bar.pack(fill='x',pady=(0,14))
        ent=ttk.Entry(bar,textvariable=self.query); ent.pack(side='left',fill='x',expand=True,ipady=8); ent.bind('<KeyRelease>',lambda e:self.populate(mode))
        tk.Button(bar,text='+ SPIEL HINZUFÜGEN',command=self.add_game,bg=GREEN,fg='#101a12',activebackground='#c4ff82',relief='flat',font=('Segoe UI Bold',9),padx=14,pady=10).pack(side='left',padx=(12,0))
        cols=('name','source','collection','rating','state')
        self.table=ttk.Treeview(self.content,columns=cols,show='headings',selectmode='browse')
        for key,title,width in [('name','SPIEL',330),('source','PLATTFORM',130),('collection','SAMMLUNG',170),('rating','BEWERTUNG',100),('state','STATUS',120)]: self.table.heading(key,text=title); self.table.column(key,width=width,anchor='w')
        self.table.pack(fill='both',expand=True); self.table.bind('<Double-1>',lambda e:self.launch_selected())
        actions=tk.Frame(self.content,bg=BG); actions.pack(fill='x',pady=12)
        for label,cmd in [('STARTEN',self.launch_selected),('FAVORIT UMSCHALTEN',self.toggle_fav),('DETAILS / PFAD',self.edit_path),('ENTFERNEN',self.remove_selected)]:
            tk.Button(actions,text=label,command=cmd,bg=PANEL2,fg=FG,activebackground='#25466a',activeforeground=FG,relief='flat',padx=12,pady=9).pack(side='left',padx=(0,8))
        self.populate(mode)

    def populate(self,mode='all'):
        if not hasattr(self,'table') or not self.table.winfo_exists(): return
        self.table.delete(*self.table.get_children()); q=self.query.get().casefold().strip()
        for g in sorted(core.STATE['games'],key=lambda x:x.get('name','').casefold()):
            if mode=='fav' and not g.get('fav'): continue
            hay=' '.join([str(g.get('name','')),str(g.get('source','')),str(g.get('collection','')),str(g.get('notes','')),*[str(x) for x in g.get('tags',[])]]).casefold()
            if q and q not in hay: continue
            self.table.insert('', 'end',iid=g['id'],values=(g.get('name',''),g.get('source',''),g.get('collection','Nicht zugeordnet'),'★'*int(g.get('rating',0)), 'Verfügbar' if g.get('installed') else 'Nicht gefunden'))

    def selected(self):
        ids=self.table.selection() if hasattr(self,'table') and self.table.winfo_exists() else ()
        return next((g for g in core.STATE['games'] if ids and g.get('id')==ids[0]),None)

    def launch_selected(self):
        g=self.selected()
        if not g: messagebox.showinfo('ZUNOX','Wähle zuerst ein Spiel aus.'); return
        try:
            target=g.get('target','')
            if target.startswith('steam://'): os.startfile(target)
            elif os.name=='nt': os.startfile(target)
            else: messagebox.showerror('Start fehlgeschlagen','Spielstarts werden in dieser Version unter Windows unterstützt.'); return
            g['last']=int(time.time()); g['launches']=int(g.get('launches',0))+1; core.save_db(); self.status.set('Gestartet: '+g['name'])
        except Exception as e: messagebox.showerror('Start fehlgeschlagen',str(e))

    def toggle_fav(self):
        g=self.selected()
        if g: g['fav']=not g.get('fav',False); core.save_db(); self.populate('fav' if self.page_title.cget('text')=='Favoriten' else 'all')

    def edit_path(self):
        g=self.selected()
        if not g: return
        p=filedialog.askopenfilename(title='Startdatei auswählen',filetypes=[('Programme','*.exe *.lnk *.bat *.cmd'),('Alle Dateien','*.*')])
        if p: g['target']=p; g['location']=p; g['installed']=True; core.save_db(); self.populate()

    def remove_selected(self):
        g=self.selected()
        if g and messagebox.askyesno('Spiel entfernen',f'{g["name"]} aus der Bibliothek entfernen?'):
            core.STATE['games'].remove(g); core.save_db(); self.populate()

    def add_game(self):
        p=filedialog.askopenfilename(title='Spiel auswählen',filetypes=[('Programme','*.exe *.lnk *.bat *.cmd'),('Alle Dateien','*.*')])
        if p: core.add_game(Path(p).stem,'Manuell',str(Path(p).resolve()),True); core.save_db(); self.populate()

    def scan(self):
        if core.STATE['scanning']: self.status.set('Scan läuft bereits …'); return
        self.status.set('Suche nach installierten Spielen …')
        def work():
            core.scan(); self.after(0,self.scan_done)
        threading.Thread(target=work,daemon=True).start()

    def scan_done(self):
        self.status.set(f'Scan abgeschlossen · {len(core.STATE["games"])} Spiele in der Bibliothek'); self.show_home()

    def import_backup(self):
        p=filedialog.askopenfilename(title='ZUNOX-Backup auswählen',filetypes=[('JSON-Dateien','*.json'),('Alle Dateien','*.*')])
        if not p: return
        try:
            data=json.loads(Path(p).read_text('utf-8'))
            if not isinstance(data,dict) or not isinstance(data.get('games'),list): raise ValueError('Ungültiges ZUNOX-Backup.')
            count=0
            for g in data['games']:
                if isinstance(g,dict) and g.get('name') and g.get('target'):
                    core.add_game(g['name'],g.get('source','Import'),g['target'],g.get('installed',True),g.get('cover')); count+=1
            core.save_db(); self.status.set(f'{count} Spiele importiert.'); self.show_home()
        except Exception as e: messagebox.showerror('Import fehlgeschlagen',str(e))

    def refresh_status(self):
        if core.STATE['scanning']: self.status.set('Spiele werden gesucht …')
        self.after(1200,self.refresh_status)

if __name__=='__main__':
    app=ZunoxApp(); app.mainloop()

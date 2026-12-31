from __future__ import annotations
import hashlib, json, os, re, subprocess, sys, threading, time, urllib.parse, urllib.request, shutil
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP = 'ZUNOX'
ROOT = Path(os.getenv('APPDATA', str(Path.home()))) / APP
ROOT.mkdir(parents=True, exist_ok=True)
DB = ROOT / 'library.json'
UI = Path(getattr(sys, '_MEIPASS', Path(__file__).resolve().parent)) / 'ui.html'
TOKEN = hashlib.sha256(os.urandom(32)).hexdigest()[:32]
LOCK = threading.RLock()
STATE = {'games': [], 'settings': {'sort':'name','list':False,'mini':False}, 'scanning':False, 'fetching':False, 'warnings':[], 'coverNote':'','sessions':[],'duplicates':[]}
SCAN_LOCK = threading.Lock()
ALLOWED_IMAGE = {'.png','.jpg','.jpeg','.webp'}
ALLOWED_LAUNCH = {'.exe','.lnk','.bat','.cmd'}

def load_db():
    """Load and normalize the library without allowing malformed entries to crash the UI."""
    try:
        data = json.loads(DB.read_text(encoding='utf-8'))
    except (OSError, ValueError, TypeError):
        return
    if not isinstance(data, dict):
        return
    raw_games = data.get('games', [])
    games = []
    if isinstance(raw_games, list):
        for item in raw_games:
            if not isinstance(item, dict):
                continue
            name = str(item.get('name') or '').strip()
            target = str(item.get('target') or item.get('path') or '').strip()
            if not name or not target:
                continue
            game = dict(item)
            game['name'] = name
            game['target'] = target
            ident = str(game.get('id') or gid(target)).strip()[:64] or gid(target)
            # Treeview IDs must be unique even when an imported backup is malformed.
            if any(existing.get('id') == ident for existing in games):
                ident = gid(target)
                suffix = 2
                base_ident = ident
                while any(existing.get('id') == ident for existing in games):
                    ident = f"{base_ident}-{suffix}"
                    suffix += 1
            game['id'] = ident
            game['source'] = str(game.get('source') or 'Import')
            game['installed'] = bool(game.get('installed', True))
            game['fav'] = bool(game.get('fav', False))
            game['hidden'] = bool(game.get('hidden', False))
            game['collection'] = str(game.get('collection') or 'Nicht zugeordnet')[:40]
            game['notes'] = str(game.get('notes') or '')[:2000]
            raw_tags = game.get('tags', [])
            game['tags'] = [str(tag).strip()[:30] for tag in raw_tags[:20]
                            if str(tag).strip()] if isinstance(raw_tags, list) else []
            for numeric in ('last', 'launches', 'rating', 'total_seconds', 'added'):
                try:
                    game[numeric] = min(253402300799, max(0, int(game.get(numeric, 0) or 0)))
                except (TypeError, ValueError, OverflowError):
                    game[numeric] = 0
            game['rating'] = min(5, game['rating'])
            games.append(game)
    with LOCK:
        STATE['games'] = games
        settings = data.get('settings', {})
        if isinstance(settings, dict):
            allowed = {'sort', 'list', 'mini', 'theme', 'showMissing'}
            clean = {}
            for key in allowed:
                if key not in settings:
                    continue
                value = settings[key]
                if key == 'sort' and isinstance(value, str) and value in {'name', 'platform', 'last', 'added'}:
                    clean[key] = value
                elif key in {'list', 'mini', 'showMissing'} and isinstance(value, bool):
                    clean[key] = value
                elif key == 'theme' and isinstance(value, str) and value in {'dark', 'light', 'system'}:
                    clean[key] = value
            STATE['settings'].update(clean)

def save_db():
    """Persist a consistent snapshot using an atomic replace."""
    with LOCK:
        tmp = DB.with_name(f".{DB.name}.{threading.get_ident()}.tmp")
        payload = json.dumps(
            {'version': 26, 'games': STATE['games'], 'settings': STATE['settings']},
            ensure_ascii=False, indent=2
        )
        try:
            with tmp.open('w', encoding='utf-8') as stream:
                stream.write(payload)
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(tmp, DB)
        finally:
            try:
                tmp.unlink(missing_ok=True)
            except OSError:
                pass

def gid(target):
    """Stable ID for a launch target, normalized for Windows path casing."""
    normalized = str(target).strip().replace('/', chr(92)).casefold()
    return hashlib.sha1(normalized.encode('utf-8', 'replace')).hexdigest()[:16]
def add_game(name, source, target, installed=True, cover=None):
    target=str(target).strip(); name=str(name).strip()
    if not name or not target: return
    ident=gid(target)
    with LOCK:
        old=next((g for g in STATE['games'] if g.get('id')==ident),None)
        if old:
            old.update(name=name,source=source,target=target,installed=bool(installed),location=target)
            old.setdefault('collection','Nicht zugeordnet'); old.setdefault('rating',0); old.setdefault('total_seconds',0)
            if cover and not old.get('cover'): old['cover']=cover
        else:
            STATE['games'].append({'id':ident,'name':name,'source':source,'target':target,'location':target,'installed':bool(installed),'fav':False,'hidden':False,'last':0,'launches':0,'notes':'','tags':[],'collection':'Nicht zugeordnet','rating':0,'total_seconds':0,'added':int(time.time()),'cover':cover})



def import_games(items, replace=False, settings=None):
    """Import backup records, preserving supported metadata and unique IDs."""
    if not isinstance(items, list):
        raise ValueError("Backup enthält keine gültige Spieleliste.")
    with LOCK:
        if replace:
            STATE['games'] = []
        imported = 0
        for item in items:
            if not isinstance(item, dict):
                continue
            name = str(item.get('name') or '').strip()[:120]
            target = str(item.get('target') or item.get('path') or '').strip()
            if not name or not target:
                continue
            ident = gid(target)
            game = next((g for g in STATE['games'] if g.get('id') == ident), None)
            if game is None:
                add_game(name, str(item.get('source') or 'Import')[:80],
                         target, bool(item.get('installed', True)), item.get('cover'))
                game = next((g for g in STATE['games'] if g.get('id') == ident), None)
                imported += 1
            if game is None:
                continue
            game['name'] = name
            game['source'] = str(item.get('source') or game.get('source') or 'Import')[:80]
            game['installed'] = bool(item.get('installed', game.get('installed', True)))
            game['fav'] = bool(item.get('fav', game.get('fav', False)))
            game['hidden'] = bool(item.get('hidden', game.get('hidden', False)))
            game['collection'] = str(item.get('collection') or game.get('collection') or 'Nicht zugeordnet')[:40]
            if 'notes' in item:
                game['notes'] = str(item.get('notes') or '')[:2000]
            if 'tags' in item:
                raw_tags = item.get('tags', [])
                game['tags'] = list(dict.fromkeys(str(x).strip()[:30] for x in raw_tags[:20]
                                                  if str(x).strip())) if isinstance(raw_tags, list) else []
            for key in ('last', 'launches', 'total_seconds', 'added'):
                try:
                    game[key] = min(253402300799, max(0, int(item.get(key, game.get(key, 0)) or 0)))
                except (TypeError, ValueError, OverflowError):
                    game[key] = 0
            try:
                game['rating'] = min(5, max(0, int(item.get('rating', game.get('rating', 0)) or 0)))
            except (TypeError, ValueError, OverflowError):
                game['rating'] = 0
            cover = item.get('cover')
            if isinstance(cover, str) and len(cover) <= 2048:
                game['cover'] = cover
        if isinstance(settings, dict):
            allowed = {'sort', 'list', 'mini', 'theme', 'showMissing'}
            for key, value in settings.items():
                if key in allowed and isinstance(value, (str, bool, int, float)):
                    STATE['settings'][key] = value
    save_db()
    return imported


def set_game_target(game, target):
    """Change a game's launch target while keeping its stable ID consistent."""
    target = str(target).strip()
    if not target:
        raise ValueError("Startziel darf nicht leer sein.")
    new_id = gid(target)
    with LOCK:
        collision = next((item for item in STATE['games']
                          if item is not game and item.get('id') == new_id), None)
        if collision:
            raise ValueError("Dieses Startziel ist bereits einem anderen Spiel zugeordnet.")
        game.update(id=new_id, target=target, location=target, installed=True)


def scan_registry():
    try: import winreg
    except ImportError: return
    roots=[(winreg.HKEY_LOCAL_MACHINE,r'SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall'),(winreg.HKEY_LOCAL_MACHINE,r'SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'),(winreg.HKEY_CURRENT_USER,r'SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall')]
    for hive,key in roots:
        try: root=winreg.OpenKey(hive,key)
        except OSError: continue
        with root:
            for i in range(winreg.QueryInfoKey(root)[0]):
                try:
                    sub=winreg.OpenKey(root,winreg.EnumKey(root,i))
                    with sub:
                        vals={}
                        for j in range(winreg.QueryInfoKey(sub)[1]):
                            try: k,v,_=winreg.EnumValue(sub,j); vals[k]=v
                            except OSError: pass
                    name=vals.get('DisplayName'); target=vals.get('DisplayIcon') or vals.get('InstallLocation')
                    if name and target and any(x in str(target).lower() for x in ['game','steam','riot','epic','xbox','ubisoft','ea']):
                        target=str(target).strip('"').split(',')[0]
                        if Path(target).is_file() and target.lower().endswith('.exe'): add_game(name,'Windows',target)
                except OSError: pass

def scan_steam():
    roots=[]
    for p in [Path(os.getenv('PROGRAMFILES(X86)','C:/Program Files (x86)'))/'Steam',Path(os.getenv('PROGRAMFILES','C:/Program Files'))/'Steam']:
        if p.exists(): roots.append(p)
    for root in roots:
        libs=[root/'steamapps']
        vdf=root/'steamapps'/'libraryfolders.vdf'
        if vdf.exists():
            try:
                txt=vdf.read_text(errors='ignore')
                libs += [Path(x.replace('\\\\','\\'))/'steamapps' for x in re.findall(r'"path"\s*"([^"]+)"',txt)]
            except OSError: pass
        for lib in libs:
            for mf in lib.glob('appmanifest_*.acf'):
                try:
                    t=mf.read_text(errors='ignore'); name=re.search(r'"name"\s*"([^"]+)"',t); app=re.search(r'"appid"\s*"?(\d+)',t)
                    if name and app: add_game(name.group(1),'Steam',f'steam://rungameid/{app.group(1)}',True,app.group(1))
                except OSError: pass

def scan_epic():
    base=Path(os.getenv('PROGRAMDATA','C:/ProgramData'))/'Epic'/'EpicGamesLauncher'/'Data'/'Manifests'
    if not base.exists(): return
    for f in base.glob('*.item'):
        try:
            d=json.loads(f.read_text(encoding='utf-8')); name=d.get('DisplayName') or d.get('AppName'); exe=d.get('LaunchExecutable'); loc=Path(d.get('InstallLocation',''))/exe if exe else None
            if name and loc and loc.exists(): add_game(name,'Epic Games',str(loc))
        except (OSError,ValueError,TypeError): pass

def scan_shortcuts():
    folders=[Path(os.getenv('APPDATA',''))/'Microsoft/Windows/Start Menu/Programs',Path(os.getenv('PROGRAMDATA','C:/ProgramData'))/'Microsoft/Windows/Start Menu/Programs',Path.home()/'Desktop']
    # .lnk are retained as launch targets; Windows opens them through ShellExecute.
    for folder in folders:
        if not folder.exists(): continue
        for p in folder.rglob('*.lnk'):
            n=p.stem
            if any(x in n.lower() for x in ['uninstall','readme','manual','website','update']): continue
            if any(x in n.lower() for x in ['steam','epic','riot','battle.net','ubisoft','ea app','minecraft','lunar','gog']):
                add_game(n,'Verknüpfung',str(p))

def scan():
    if not SCAN_LOCK.acquire(blocking=False):
        return
    with LOCK:
        STATE['scanning'] = True
        STATE['warnings'] = []
        previous_installed = {g.get('id'): g.get('installed', False) for g in STATE['games']}
        for game in STATE['games']:
            if game.get('source') in {'Steam', 'Epic Games', 'Windows', 'Verknüpfung'}:
                game['installed'] = False
    try:
        scan_registry()
        scan_steam()
        scan_epic()
        scan_shortcuts()
        with LOCK:
            STATE['games'].sort(key=lambda g: str(g.get('name', '')).casefold())
        save_db()
    except Exception as exc:
        with LOCK:
            # A failed scan must not make every previously detected game appear missing.
            for game in STATE['games']:
                if game.get('id') in previous_installed:
                    game['installed'] = previous_installed[game.get('id')]
            STATE['warnings'].append('Scan: ' + str(exc))
    finally:
        with LOCK:
            STATE['scanning'] = False
        SCAN_LOCK.release()

def steam_cover(appid):
    if not appid: return None
    return f'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/library_600x900.jpg'

def track_session(game_id, process, events=None):
    """Track an executable session without touching Tk widgets from this worker."""
    started = time.monotonic()
    try:
        return_code = process.wait()
    except Exception as exc:
        if events is not None:
            events.put(('error', f'Spielzeit konnte nicht erfasst werden: {exc}'))
        return
    elapsed = max(0, int(time.monotonic() - started))
    if elapsed:
        with LOCK:
            game = next((x for x in STATE['games'] if x.get('id') == game_id), None)
            if game:
                game['total_seconds'] = max(0, int(game.get('total_seconds', 0))) + elapsed
                name = game.get('name', 'Spiel')
            else:
                name = 'Spiel'
        try:
            save_db()
        except OSError as exc:
            if events is not None:
                events.put(('error', f'Spielzeit konnte nicht gespeichert werden: {exc}'))
            return
        if events is not None:
            suffix = f' (Exit-Code {return_code})' if return_code not in (0, None) else ''
            events.put(('session', f'Sitzung beendet: {name} · {elapsed // 60} Min. erfasst{suffix}'))


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def send(self,status,obj,ctype='application/json; charset=utf-8'):
        data=obj if isinstance(obj,bytes) else json.dumps(obj,ensure_ascii=False).encode()
        self.send_response(status); self.send_header('Content-Type',ctype); self.send_header('Content-Length',str(len(data))); self.send_header('Cache-Control','no-store'); self.send_header('X-Content-Type-Options','nosniff'); self.send_header('Content-Security-Policy',"default-src 'self' data:; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'"); self.end_headers(); self.wfile.write(data)
    def body(self):
        raw_size=self.headers.get('Content-Length','0')
        try: size=int(raw_size)
        except (TypeError,ValueError): raise ValueError('Ungültige Anfragegrösse.')
        if size < 0 or size > 1024*1024: raise ValueError('Anfrage ist zu gross (maximal 1 MB).')
        try: data=json.loads(self.rfile.read(size) or b'{}')
        except (UnicodeDecodeError, json.JSONDecodeError): raise ValueError('Anfrage enthält kein gültiges JSON.')
        if not isinstance(data,dict): raise ValueError('Ungültige Anfrage: JSON-Objekt erwartet.')
        return data
    def do_GET(self):
        u=urllib.parse.urlparse(self.path)
        if u.path=='/' or u.path=='/ui.html':
            try: self.send(200,UI.read_bytes(),'text/html; charset=utf-8')
            except OSError: self.send(500,{'error':'ui.html fehlt'})
        elif u.path=='/health':
            self.send(200,{'ok':True,'app':'ZUNOX','version':'26'})
        elif u.path=='/backup':
            if urllib.parse.parse_qs(u.query).get('token',[''])[0] != TOKEN: self.send(403,{'error':'Ungültiger Sitzungsschlüssel'}); return
            with LOCK: data=json.dumps({'version':26,'exported':int(time.time()),'games':STATE['games'],'settings':STATE['settings']},ensure_ascii=False,indent=2).encode('utf-8')
            self.send_response(200); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Content-Disposition','attachment; filename=ZUNOX-Backup.json'); self.send_header('Content-Length',str(len(data))); self.send_header('Cache-Control','no-store'); self.end_headers(); self.wfile.write(data)
        elif u.path=='/ui/games':
            if self.headers.get('X-Token') != TOKEN and urllib.parse.parse_qs(u.query).get('token',[''])[0] != TOKEN: self.send(403,{'error':'Ungültiger Sitzungsschlüssel'}); return
            with LOCK: self.send(200,{k:STATE[k] for k in ['games','settings','scanning','fetching','warnings','coverNote','duplicates']})
        elif u.path.startswith('/cover/'):
            if urllib.parse.parse_qs(u.query).get('token',[''])[0] != TOKEN: self.send(403,{'error':'Ungültiger Sitzungsschlüssel'}); return
            with LOCK: g=next((x.copy() for x in STATE['games'] if x['id']==u.path.split('/')[-1]),None)
            if not g: self.send(404,{'error':'Spiel nicht gefunden'}); return
            cover=str(g.get('cover') or '')
            local=Path(cover).expanduser() if cover else None
            if local and local.is_file() and local.suffix.lower() in ('.png','.jpg','.jpeg','.webp'):
                mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}[local.suffix.lower()]
                try: self.send(200,local.read_bytes(),mime)
                except OSError: self.send(404,{'error':'Coverdatei nicht lesbar'})
                return
            url=steam_cover(cover) if cover.isdigit() else None
            if not url: self.send(404,{'error':'Kein Cover'}); return
            try:
                req=urllib.request.Request(url,headers={'User-Agent':'ZUNOX/26'}); response=urllib.request.urlopen(req,timeout=8); data=response.read(12*1024*1024+1)
                if len(data)>12*1024*1024: raise ValueError('Cover ist zu gross')
                self.send(200,data,'image/jpeg')
            except Exception: self.send(404,{'error':'Cover nicht erreichbar'})
        else: self.send(404,{'error':'Nicht gefunden'})
    def do_POST(self):
        u=urllib.parse.urlparse(self.path); action=urllib.parse.unquote(u.path.removeprefix('/ui/'))
        if self.headers.get('X-Token')!=TOKEN: self.send(403,{'error':'Ungültiger Sitzungsschlüssel'}); return
        try: d=self.body()
        except ValueError as e: self.send(400,{'error':str(e)}); return
        games=STATE['games']; g=next((x for x in games if x.get('id')==str(d.get('id'))),None)
        try:
            if action=='scan': threading.Thread(target=scan,daemon=True).start()
            elif action=='fav' and g: g['fav']=not g.get('fav',False)
            elif action=='hidden' and g: g['hidden']=not g.get('hidden',False)
            elif action=='path' and g:
                target=str(d.get('path','')).strip(); p=Path(target).expanduser()
                if not (target.startswith('steam://') or (p.is_file() and p.suffix.lower() in ALLOWED_LAUNCH)): raise ValueError('Bitte eine vorhandene EXE-, LNK-, BAT- oder CMD-Datei auswählen.')
                g['target']=str(p) if not target.startswith('steam://') else target; g['location']=g['target']; g['installed']=True
            elif action=='setcover' and g:
                p=Path(str(d.get('path',''))).expanduser()
                if not p.is_file() or p.suffix.lower() not in ALLOWED_IMAGE: raise ValueError('Cover muss eine vorhandene PNG-, JPG- oder WebP-Datei sein.')
                g['cover']=str(p.resolve())
            elif action=='add':
                p=Path(str(d.get('path',''))).expanduser()
                if not p.is_file() or p.suffix.lower() not in ALLOWED_LAUNCH: raise ValueError('Bitte eine vorhandene EXE-, LNK-, BAT- oder CMD-Datei auswählen.')
                add_game(p.stem,'Manuell',str(p.resolve()),True)
            elif action=='launch' and g:
                target=g.get('target','')
                if not target: raise ValueError('Kein Startziel gespeichert')
                if target.startswith('steam://'):
                    if os.name!='nt': raise ValueError('Steam-Start ist nur unter Windows verfügbar.')
                    os.startfile(target)
                else:
                    p=Path(target).expanduser()
                    if not p.is_file(): raise ValueError('Startdatei nicht gefunden. Bitte den Pfad in den Spieldetails korrigieren.')
                    if p.suffix.lower()=='.exe':
                        proc=subprocess.Popen([str(p)],cwd=str(p.parent),shell=False)
                        threading.Thread(target=track_session,args=(g['id'],proc),daemon=True).start()
                    elif os.name=='nt': os.startfile(str(p))
                    else: subprocess.Popen([str(p)])
                g['last']=int(time.time()); g['launches']=int(g.get('launches',0))+1
            elif action=='rename' and g:
                name=str(d.get('name','')).strip()
                if not name or len(name)>100: raise ValueError('Name muss zwischen 1 und 100 Zeichen lang sein.')
                g['name']=name
            elif action=='metadata' and g:
                notes=str(d.get('notes',''))[:2000]
                raw=d.get('tags',[])
                if not isinstance(raw,list): raise ValueError('Tags müssen eine Liste sein.')
                tags=[]
                for item in raw[:20]:
                    tag=str(item).strip()[:30]
                    if tag and tag.casefold() not in [x.casefold() for x in tags]: tags.append(tag)
                g['notes']=notes; g['tags']=tags
            elif action=='verify' and g:
                target=str(g.get('target','')); p=Path(target).expanduser()
                g['installed']=target.startswith('steam://') or (p.is_file() and p.suffix.lower() in ALLOWED_LAUNCH)
                g['location']=target
                STATE['coverNote']=('Pfad geprüft: '+g['name']+(' – verfügbar.' if g['installed'] else ' – Datei nicht gefunden.'))
            elif action=='remove' and g:
                games.remove(g)
            elif action=='collection' and g:
                value=str(d.get('value','Nicht zugeordnet')).strip()[:40]
                if not value: value='Nicht zugeordnet'
                g['collection']=value
            elif action=='rating' and g:
                value=int(d.get('value',0))
                if value < 0 or value > 5: raise ValueError('Bewertung muss zwischen 0 und 5 liegen.')
                g['rating']=value
            elif action=='resetstats' and g:
                g['launches']=0; g['total_seconds']=0; g['last']=0
            elif action=='duplicates':
                groups={}
                for item in games:
                    key=re.sub(r'[^a-z0-9]+','',str(item.get('name','')).casefold())
                    if key: groups.setdefault(key,[]).append(item)
                duplicate_sets=[]
                for group in groups.values():
                    if len(group)>1: duplicate_sets.append([{'id':x.get('id'),'name':x.get('name'),'source':x.get('source')} for x in group])
                STATE['coverNote']=f'{sum(len(x)-1 for x in duplicate_sets)} mögliche Duplikate in {len(duplicate_sets)} Gruppen gefunden.'
                STATE['duplicates']=duplicate_sets
            elif action=='setting':
                key=str(d.get('key',''))
                if key not in {'sort','list','mini','theme','showMissing'}: raise ValueError('Unbekannte Einstellung.')
                STATE['settings'][key]=d.get('value')
            elif action=='covers':
                count=sum(1 for x in games if str(x.get('cover','')).isdigit())
                STATE['coverNote']=f'{count} Steam-Cover-IDs verfügbar. Für andere Spiele kannst du in den Spieldetails ein eigenes Cover setzen.'
            elif action=='pick':
                try:
                    import tkinter as tk
                    from tkinter import filedialog
                    root=tk.Tk(); root.withdraw(); root.attributes('-topmost',True)
                    path=filedialog.askdirectory(title='ZUNOX-Ordner auswählen') if d.get('folder') else (filedialog.askopenfilename(title='JSON-Backup auswählen',filetypes=[('JSON-Backup','*.json')]) if d.get('json') else (filedialog.askopenfilename(title='Cover auswählen',filetypes=[('Bilder','*.png *.jpg *.jpeg *.webp')]) if d.get('images') else filedialog.askopenfilename(title='Spiel auswählen',filetypes=[('Programme und Verknüpfungen','*.exe *.lnk *.bat *.cmd'),('Alle Dateien','*.*')])))
                    root.destroy(); self.send(200,{'path':path}); return
                except Exception as e: self.send(400,{'error':'Dateiauswahl fehlgeschlagen: '+str(e)}); return
            elif action=='quit': self.send(200,{'ok':True}); threading.Thread(target=lambda:(time.sleep(.2),os._exit(0)),daemon=True).start(); return
            elif action=='import':
                folder=Path(str(d.get('path',''))).expanduser()
                if folder.is_file() and folder.suffix.lower()=='.json': source=folder
                elif folder.is_dir():
                    candidates=[folder/'library.json',folder/'ZUNOX'/'library.json',folder/'data'/'library.json',folder/'ZUNOX-Backup.json']
                    source=next((x for x in candidates if x.is_file()),None)
                else: source=None
                if not source: raise ValueError('Keine library.json im ausgewählten Ordner gefunden.')
                old=json.loads(source.read_text('utf-8')); imported=0
                if not isinstance(old,dict) or not isinstance(old.get('games'),list): raise ValueError('Die gefundene Datei enthält keine gültige Spielebibliothek.')
                if d.get('restore') is True:
                    STATE['games']=[]
                    games=STATE['games']
                    raw_settings=old.get('settings',{})
                    if isinstance(raw_settings,dict):
                        for key in ('sort','list','mini','theme','showMissing'):
                            if key in raw_settings and isinstance(raw_settings[key],(str,bool,int,float)):
                                STATE['settings'][key]=raw_settings[key]
                for item in old['games']:
                    if not isinstance(item,dict): continue
                    target=str(item.get('target') or item.get('path') or '').strip(); name=str(item.get('name') or '').strip()
                    if not target or not name: continue
                    ident=gid(target); existing=next((x for x in games if x.get('id')==ident),None)
                    if existing:
                        for key in ('fav','hidden','last','cover','notes','tags','launches','collection','rating','total_seconds'):
                            if key in item: existing[key]=item[key]
                    else:
                        add_game(name,str(item.get('source') or 'Import'),target,bool(item.get('installed',True)),item.get('cover'))
                        existing=next((x for x in games if x.get('id')==ident),None)
                        if existing:
                            for key in ('fav','hidden','last','notes','tags','launches','collection','rating','total_seconds'):
                                if key in item: existing[key]=item[key]
                        imported+=1
                STATE['coverNote']=f'{imported} Spiele aus {source.name} importiert.'
            else: self.send(400,{'error':'Unbekannte Aktion: '+action}); return
            save_db(); self.send(200,{'ok':True,'duplicates':STATE.get('duplicates',[])})
        except Exception as e: self.send(400,{'error':str(e)})

def main():
    load_db();
    if not STATE['games']: threading.Thread(target=scan,daemon=True).start()
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler); port=server.server_address[1]
    # Token is injected into the UI's existing bootstrap variable.
    html=UI.read_text('utf-8').replace("const token=",f"const token='{TOKEN}';\nconst token_unused=") if UI.exists() else ''
    # Existing UI declares token in its own bootstrap; the server URL is loopback-only.
    import webbrowser
    threading.Timer(.7,lambda:webbrowser.open(f'http://127.0.0.1:{port}/#{TOKEN}')).start()
    server.serve_forever()
if __name__=='__main__': main()

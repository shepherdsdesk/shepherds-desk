#!/usr/bin/env python3
"""Sound Cue local Companion bridge. Python 3 stdlib, loopback only."""
import argparse, hmac, json, os, re, secrets, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ORIGIN = 'https://shepherdsdesk.github.io'
LOCATION = re.compile(r'[1-9][0-9]{0,2}/[0-9]{1,2}/[0-9]{1,2}\Z')

def get_token():
    path = Path.home() / '.soundcue-bridge-token'
    try:
        token = path.read_text().strip()
        if re.fullmatch(r'[a-f0-9]{64}', token):
            path.chmod(0o600)
            return token
    except FileNotFoundError:
        pass
    token = secrets.token_hex(32)
    fd = os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w') as f:
        f.write(token + '\n')
    path.chmod(0o600)
    return token

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

def handler(token, companion_port):
    base = f'http://127.0.0.1:{companion_port}'
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, fmt, *args):
            print('[Sound Cue]', fmt % args, flush=True)
        def send_json(self, code, payload):
            body = json.dumps(payload).encode()
            self.send_response(code)
            if self.headers.get('Origin') == ORIGIN:
                self.send_header('Access-Control-Allow-Origin', ORIGIN)
                self.send_header('Vary', 'Origin')
            self.send_header('Content-Type', 'application/json')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers(); self.wfile.write(body)
        def valid_origin(self):
            return self.headers.get('Origin') == ORIGIN and self.headers.get('Host') == f'127.0.0.1:{self.server.server_port}'
        def authorized(self):
            if not self.valid_origin() or not hmac.compare_digest(self.headers.get('X-SoundCue-Token', ''), token):
                self.send_json(403, {'ok': False, 'error': 'unauthorized'}); return False
            return True
        def do_OPTIONS(self):
            if not self.valid_origin() or self.path not in ('/health','/press'):
                return self.send_json(403, {'ok':False})
            self.send_response(204)
            self.send_header('Access-Control-Allow-Origin', ORIGIN)
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-SoundCue-Token')
            self.send_header('Access-Control-Allow-Private-Network', 'true')
            self.send_header('Vary','Origin'); self.end_headers()
        def do_GET(self):
            if not self.authorized(): return
            if self.path != '/health': return self.send_json(404, {'ok':False})
            try:
                with OPENER.open(base + '/', timeout=1.5) as r:
                    connected = 200 <= r.status < 300
            except urllib.error.HTTPError as e:
                connected = 300 <= e.code < 400
            except Exception:
                connected = False
            self.send_json(200, {'ok':True,'companion':connected})
        def do_POST(self):
            if not self.authorized(): return
            if self.path != '/press': return self.send_json(404, {'ok':False})
            try:
                n = int(self.headers.get('Content-Length','0'))
                if not 0 < n <= 256: raise ValueError()
                data = json.loads(self.rfile.read(n))
                loc = data.get('location','')
                if not isinstance(loc,str) or not LOCATION.fullmatch(loc): raise ValueError()
            except (ValueError, TypeError, AttributeError):
                return self.send_json(400, {'ok':False,'error':'invalid location'})
            try:
                req = urllib.request.Request(base+'/api/location/'+loc+'/press', data=b'', method='POST')
                with OPENER.open(req, timeout=2.5) as r:
                    if not 200 <= r.status < 300: raise ValueError()
                self.send_json(200, {'ok':True,'accepted':True})
            except Exception as e:
                self.send_json(502, {'ok':False,'error':'Companion request failed'})
    return Handler

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--companion-port',type=int,default=8000)
    args=parser.parse_args()
    if not 1 <= args.companion_port <= 65535 or args.companion_port == 18765: parser.error('invalid Companion port')
    token=get_token()
    server=ThreadingHTTPServer(('127.0.0.1',18765),handler(token,args.companion_port))
    print('Sound Cue Bridge: http://127.0.0.1:18765\nCompanion: 127.0.0.1:'+str(args.companion_port)+'\n연결 코드 (관리자 설정에 입력): '+token+'\n이 터미널을 행사 중 열어 두세요. Ctrl+C로 종료.',flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()

if __name__=='__main__': main()

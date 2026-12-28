#!/bin/bash
# Worship Studio · Mac local score connector. No administrator privileges needed.
set -u
cd -- "$(dirname -- "$0")" || exit 1
if [[ "$(uname -s)" != "Darwin" ]]; then
  printf '%s\n' '이 연결 도구는 macOS에서 사용합니다.'
  exit 1
fi
printf '\nWorship Studio · 악보 연결 도구\n\n'
PYTHON=""
# Avoid triggering Apple's developer-tools prompt if the system Python is only a stub.
for candidate in /opt/homebrew/bin/python3 /usr/local/bin/python3 /Library/Frameworks/Python.framework/Versions/Current/bin/python3 /usr/bin/python3; do
  if [[ "$candidate" == "/usr/bin/python3" ]] && ! /usr/bin/xcode-select -p >/dev/null 2>&1; then
    continue
  fi
  if [[ -x "$candidate" ]] && "$candidate" -c 'import sys; sys.exit(sys.version_info < (3,9))' >/dev/null 2>&1; then
    PYTHON="$candidate"
    break
  fi
done
if [[ -z "$PYTHON" ]]; then
  answer=$(/usr/bin/osascript -e 'display dialog "Python 3이 설치되어 있지 않습니다. 공식 Mac 설치 파일을 설치한 뒤 이 연결 도구를 다시 열어 주세요." with title "Worship Studio" buttons {"닫기", "Python 다운로드"} default button "Python 다운로드"' 2>/dev/null) || true
  if [[ "$answer" == *"button returned:Python 다운로드"* ]]; then
    /usr/bin/open "https://www.python.org/downloads/macos/"
  fi
  exit 1
fi
# The Python connector is embedded so only this file is needed.
exec "$PYTHON" - --launcher <<'WORSHIP_SCORE_CONNECTOR_PY'
#!/usr/bin/env python3
"""Worship Studio local-only Audiveris connector. Python 3.9+, no pip packages."""
import argparse
import hmac
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
import threading
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST, PORT = "127.0.0.1", 17643
ORIGIN = "https://shepherdsdesk.github.io"
LIMIT = 30 * 1024 * 1024
TOKEN = secrets.token_urlsafe(24)
LOCK = threading.Lock()
PAIR_LOCK = threading.Lock()
PAIR_LAST = 0.0
ENGINE = None
TYPES = {"pdf": b"%PDF-", "png": b"\x89PNG\r\n\x1a\n", "jpg": b"\xff\xd8\xff", "jpeg": b"\xff\xd8\xff", "tif": (b"II*\x00", b"MM\x00*"), "tiff": (b"II*\x00", b"MM\x00*")}


def locate_engine(explicit):
    if explicit:
        p = Path(explicit).expanduser().resolve()
        return str(p) if p.is_file() and os.access(p, os.X_OK) else None
    for candidate in (shutil.which("audiveris"), "/Applications/Audiveris.app/Contents/MacOS/Audiveris", "/Applications/Audiveris.app/Contents/MacOS/audiveris", str(Path.home() / "Applications/Audiveris.app/Contents/MacOS/Audiveris")):
        if candidate and Path(candidate).is_file() and os.access(candidate, os.X_OK):
            return candidate
    return None


def authorize_pair():
    """A browser can obtain a session token only after a local user approves."""
    global PAIR_LAST
    if sys.platform != "darwin":
        return False
    if not PAIR_LOCK.acquire(blocking=False):
        return False
    try:
        now = time.monotonic()
        if now - PAIR_LAST < 8:
            return False
        PAIR_LAST = now
        script = ('display dialog "Worship Studio에서 이 Mac의 악보 인식 도구를 연결하려고 합니다. '
                  '직접 악보 변환을 요청했다면 허용하세요." with title "Worship Studio" '
                  'buttons {"취소", "허용"} default button "취소" cancel button "취소" giving up after 60')
        result = subprocess.run(["/usr/bin/osascript", "-e", script], capture_output=True, text=True, timeout=65, check=False)
        return result.returncode == 0 and "button returned:허용" in result.stdout and "gave up:true" not in result.stdout
    except (OSError, subprocess.TimeoutExpired):
        return False
    finally:
        PAIR_LAST = time.monotonic()
        PAIR_LOCK.release()


def convert(data, ext):
    if ext not in TYPES or not data.startswith(TYPES[ext]):
        raise ValueError("지원하지 않거나 확장자와 실제 내용이 다른 파일입니다.")
    if not ENGINE:
        raise RuntimeError("Audiveris를 설치한 뒤 연결 도구를 다시 실행하세요.")
    if not LOCK.acquire(blocking=False):
        raise RuntimeError("다른 악보를 인식 중입니다. 완료 후 다시 시도하세요.")
    try:
        with tempfile.TemporaryDirectory(prefix="worship-omr-") as temp:
            root = Path(temp)
            source = root / ("score." + ext)
            out = root / "out"
            out.mkdir()
            source.write_bytes(data)
            cmd = [ENGINE, "-batch", "-export", "-output", str(out), "--", str(source)]
            # Do not disclose input paths or arbitrary engine logs via HTTP.
            with (root / "recognition.log").open("wb") as log:
                proc = subprocess.run(cmd, stdout=log, stderr=subprocess.STDOUT, timeout=300, check=False, cwd=root)
            if proc.returncode != 0:
                raise RuntimeError("악보 인식 엔진이 오류를 반환했습니다. Audiveris에서 악보를 직접 열어 확인하세요.")
            files = sorted(p for p in out.rglob("*") if p.is_file() and p.suffix.lower() in (".mxl", ".musicxml", ".xml"))
            if len(files) != 1:
                raise RuntimeError("MusicXML 결과가 없거나 여러 개입니다. Audiveris에서 한 악보로 확인 후 직접 내보내세요.")
            p = files[0]
            if not 0 < p.stat().st_size <= LIMIT:
                raise RuntimeError("인식 결과 크기가 제한을 초과했습니다.")
            return p.read_bytes(), p.suffix.lower()
    finally:
        LOCK.release()


class Handler(BaseHTTPRequestHandler):
    server_version = "WorshipOMR/1.1"
    def log_message(self, fmt, *args):
        pass
    def valid_host(self):
        return self.headers.get("Host") == f"{HOST}:{PORT}"
    def valid_origin(self):
        return self.headers.get("Origin") in (ORIGIN, f"http://{HOST}:{PORT}")
    def allowed(self):
        return self.valid_host() and self.valid_origin() and hmac.compare_digest(self.headers.get("X-Worship-Token", ""), TOKEN)
    def reply(self, code, body, ctype="application/json", ext=None, auth_cors=True):
        self.send_response(code)
        if auth_cors and self.valid_origin() and self.valid_host():
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Expose-Headers", "X-Worship-Extension")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Type", ctype)
        if ext:
            self.send_header("X-Worship-Extension", ext)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass
    def error(self, code, message):
        self.reply(code, json.dumps({"error": message}, ensure_ascii=False).encode())
    def do_OPTIONS(self):
        if not self.valid_host() or not self.valid_origin():
            return self.error(403, "허용되지 않은 접속입니다.")
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "X-Worship-Token, X-Worship-Extension, X-Worship-Pair, Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Length", "0")
        self.end_headers()
    def do_GET(self):
        # No credentials exposed on GET; fallback page requires entering the printed token.
        if not self.valid_host() or self.path != "/":
            return self.error(404, "Not found")
        html = """<!doctype html><html lang=ko><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Worship Studio · 로컬 악보 인식</title><style>body{font:16px system-ui;max-width:650px;margin:48px auto;padding:20px;color:#233247;background:#f4f6f8}main{background:white;border-radius:14px;padding:24px}label,input,button{display:block;margin:14px 0}input,button{font:inherit;max-width:100%;padding:9px}button{background:#163c63;color:white;border:0;border-radius:8px}p{line-height:1.6}</style><main><h1>로컬 악보 인식</h1><p>웹앱에서 직접 연결되지 않으면 이 화면에서 변환한 뒤 Worship Studio의 악보 변환 센터에 결과를 등록하세요. 파일은 이 컴퓨터에서만 처리됩니다.</p><details><summary>이전 연결 코드 사용 (선택)</summary><label>연결 코드<input id=t type=password autocomplete=off></label></details><label>PDF 또는 사진<input id=f type=file accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff"></label><button id=b>MusicXML 변환 및 저장</button><p id=s role=status></p></main><script>const t=document.querySelector('#t'),f=document.querySelector('#f'),b=document.querySelector('#b'),s=document.querySelector('#s');b.onclick=async()=>{if(!f.files[0])return s.textContent='파일을 선택하세요.';const file=f.files[0];b.disabled=true;s.textContent='인식 중입니다. 최대 5분 정도 걸릴 수 있습니다.';try{if(!t.value){s.textContent='Mac에서 연결 허용을 선택하세요.';let pair=await fetch('/pair',{method:'POST',headers:{'X-Worship-Pair':'1'}});let j=await pair.json();if(!pair.ok)throw Error(j.error);t.value=j.token;}s.textContent='악보 인식 중입니다.';let r=await fetch('/convert',{method:'POST',headers:{'X-Worship-Token':t.value.trim(),'X-Worship-Extension':file.name.split('.').pop().toLowerCase(),'Content-Type':'application/octet-stream'},body:file});if(!r.ok)throw Error((await r.json()).error);let a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download=file.name.replace(/\\.[^.]+$/,'')+(r.headers.get('X-Worship-Extension')||'.mxl');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);s.textContent='저장 완료. Worship Studio에서 변환 파일을 불러오세요.'}catch(e){s.textContent=e.message}finally{b.disabled=false}}</script></html>"""
        self.reply(200, html.encode(), "text/html; charset=utf-8", auth_cors=False)
    def do_POST(self):
        if self.path == "/pair":
            if not self.valid_host() or not self.valid_origin() or self.headers.get("X-Worship-Pair") != "1" or self.headers.get("Content-Length", "0") != "0":
                return self.error(403, "허용되지 않은 연결 요청입니다.")
            if not ENGINE:
                return self.error(422, "Audiveris를 먼저 설치하고 연결 도구를 다시 실행하세요.")
            if not authorize_pair():
                return self.error(403, "Mac에서 연결 허용을 선택해 주세요. 잠시 후 다시 시도할 수 있습니다.")
            return self.reply(200, json.dumps({"token": TOKEN, "ready": True}).encode())
        if not self.allowed():
            return self.error(403, "연결이 만료되었거나 허용하지 않는 접속입니다.")
        if self.path == "/status":
            return self.reply(200, json.dumps({"ready": bool(ENGINE), "busy": LOCK.locked(), "engine": "Audiveris", "version": "1.1"}).encode())
        if self.path != "/convert":
            return self.error(404, "Not found")
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= LIMIT:
                return self.error(413, "30 MB 이하 파일을 선택하세요.")
            data = self.rfile.read(size)
            if len(data) != size:
                return self.error(400, "파일 전송이 완료되지 않았습니다.")
            result, ext = convert(data, self.headers.get("X-Worship-Extension", "").lower())
            self.reply(200, result, "application/octet-stream", ext)
        except subprocess.TimeoutExpired:
            self.error(504, "인식 제한 시간(5분)을 초과했습니다. 페이지를 나누어 시도하세요.")
        except (ValueError, RuntimeError) as e:
            self.error(422, str(e))
        except Exception:
            self.error(500, "인식에 실패했습니다. Audiveris에서 직접 악보를 확인하세요.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audiveris", help="Audiveris CLI 실행 파일 경로")
    parser.add_argument("--launcher", action="store_true", help="Mac 더블클릭 실행 도구")
    args = parser.parse_args()
    ENGINE = locate_engine(args.audiveris)
    if args.launcher and not ENGINE and sys.platform == "darwin":
        script = ('display dialog "Audiveris가 응용 프로그램 폴더에 설치되어 있지 않습니다. '
                  '공식 설치 파일을 설치한 뒤 연결 도구를 다시 실행하세요." with title "Worship Studio" '
                  'buttons {"닫기", "공식 다운로드"} default button "공식 다운로드"')
        try:
            result = subprocess.run(["/usr/bin/osascript", "-e", script], capture_output=True, text=True, check=False)
            if result.returncode == 0 and "button returned:공식 다운로드" in result.stdout:
                subprocess.run(["/usr/bin/open", "https://github.com/Audiveris/audiveris/releases"], check=False)
        except OSError:
            pass
        sys.exit(1)
    print("Worship Studio · 로컬 악보 인식", flush=True)
    print("Audiveris:", "연결 준비 완료" if ENGINE else "실행 파일을 찾지 못했습니다. 설치 후 다시 실행하세요.", flush=True)
    print("연결 코드:", TOKEN, flush=True)
    print(f"직접 변환 화면: http://{HOST}:{PORT}/", flush=True)
    print("Worship Studio로 돌아가 악보 자동 변환을 누르세요. 연결 도구 창은 열어 두세요.", flush=True)
    print("종료하려면 이 창을 닫으세요. 악보와 임시 파일은 이 컴퓨터에서만 처리됩니다.", flush=True)
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError:
        print("연결 도구가 이미 열려 있거나 포트가 사용 중입니다. 기존 창을 확인하세요.", flush=True)
        sys.exit(1)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

WORSHIP_SCORE_CONNECTOR_PY

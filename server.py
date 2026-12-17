from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re, subprocess, shutil, sys, os
os.chdir(Path(__file__).resolve().parent/'web')
port=8765
url=f'http://127.0.0.1:{port}/'
Player=SimpleHTTPRequestHandler

def launch():
    adb=shutil.which('adb')
    if not adb:raise RuntimeError('请将 Android Platform Tools 的 adb 加入 PATH。')
    def run(*args):
        return subprocess.check_output([adb,*args],timeout=15,encoding='utf8',errors='replace').strip()
    devices=[x.split()[0] for x in run('devices').splitlines() if x.endswith('\tdevice')]
    if len(devices)!=1: raise RuntimeError('请用 USB 连接一台 PICO，戴上头显允许 USB 调试，再重新运行。')
    def device(*args):return run('-s',devices[0],*args)
    info=' '.join(device('shell','getprop','ro.product.'+x) for x in ('model','brand','manufacturer'))
    if not re.search('pico|space[ _-]*pro',info,re.I):raise RuntimeError('无法确认是 PICO，未操作设备。')
    print(info)
    device('reverse','tcp:8765','tcp:8765')
    print(device('shell','am','start','-a','android.intent.action.VIEW','-d',url))
    print('请保持 USB 连接，戴上头显点击「进入 VR」。如未自动打开，请在 PICO 浏览器输入',url)
if __name__=='__main__':
    ThreadingHTTPServer.allow_reuse_address=False
    server=None
    try:server=ThreadingHTTPServer(('127.0.0.1',port),Player)
    except OSError:
        from urllib.request import urlopen
        if b'interstellar.lovegpt.me/hls.js' not in urlopen(url+'index.html',timeout=2).read():raise
    print('RANGER XR',url,flush=True)
    if '--desktop' not in sys.argv:
        try:launch()
        except Exception as e:print(e)
    if server:
        print('保持此窗口运行。按 Ctrl+C 停止。',flush=True)
        try:server.serve_forever()
        except KeyboardInterrupt:server.server_close()

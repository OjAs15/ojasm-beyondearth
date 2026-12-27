"""Run this folder on loopback only, using a free port."""
import sys, http.server, os, webbrowser, threading
os.chdir(os.path.dirname(os.path.abspath(__file__)))
with http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler) as server:
    url='http://127.0.0.1:%d/'%server.server_port
    if '--epilogue' in sys.argv: url += '#epilogue'
    print('Beyond Earth',url,'\nKeep this window open. Ctrl+C stops the server.',flush=True)
    threading.Timer(.5,webbrowser.open,args=(url,)).start()
    try: server.serve_forever()
    except KeyboardInterrupt: pass

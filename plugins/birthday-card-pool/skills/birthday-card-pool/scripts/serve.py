"""Local test server for a built birthday page. Threaded, because plain `python3 -m http.server` drops
connections when the page loads its many ES modules at once.

Usage:  python3 -I scripts/serve.py <port> <folder>      e.g.  python3 -I scripts/serve.py 8821 ../out-test
Then open http://127.0.0.1:<port>/ . Stop with Ctrl+C.
"""
import sys, http.server, socketserver, functools
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads=True; request_queue_size=256
h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=sys.argv[2])
S(('127.0.0.1', int(sys.argv[1])), h).serve_forever()

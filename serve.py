#!/usr/bin/env python3
"""Local server for Aetherwild that disables browser caching, so code
changes show up on a normal reload.  Usage: python3 serve.py [port] [--no-open]"""
import http.server
import socketserver
import sys
import webbrowser

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
PORT = int(ARGS[0]) if ARGS else 8765


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()


socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('', PORT), NoCacheHandler) as httpd:
    url = f'http://localhost:{PORT}'
    print(f'Aetherwild running at {url}  (Ctrl+C to stop)')
    if '--no-open' not in sys.argv:
        webbrowser.open(url)
    httpd.serve_forever()

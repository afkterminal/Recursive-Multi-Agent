"""Loopback-only office UI and a single-worker bridge to the actual agent workflow."""

import json
import secrets
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from .core import Limits, Workspace


class Office:
    def __init__(self, root: Path):
        self.root = root.resolve()
        self.lock = threading.Lock()
        self.busy = False
        self.events = []
        self.report = None
        self.error = None
        self.run_number = 0
        self.token = secrets.token_urlsafe(32)

    def observe(self, event):
        with self.lock:
            self.events.append({**event, 'id': len(self.events) + 1})

    def state(self):
        with self.lock:
            return {'busy': self.busy, 'events': list(self.events), 'report': self.report,
                    'error': self.error, 'token': self.token, 'run_number': self.run_number}

    def start(self, demo: bool):
        with self.lock:
            if self.busy:
                return False
            self.busy = True
            self.run_number += 1
            self.events = []
            self.report = None
            self.error = None

        def worker():
            try:
                report = Workspace(self.root, observer=self.observe).run(Limits(), demo=demo)
                with self.lock:
                    self.report = report
            except Exception as exc:
                with self.lock:
                    self.error = str(exc)
            finally:
                with self.lock:
                    self.busy = False

        threading.Thread(target=worker, daemon=True).start()
        return True


def make_server(root: Path, port: int = 8765):
    office = Office(root)
    static = Path(__file__).parent / 'web'

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def send(self, status, body, content_type='application/json; charset=utf-8'):
            if not isinstance(body, bytes):
                body = json.dumps(body).encode('utf-8')
            self.send_response(status)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
            self.end_headers()
            self.wfile.write(body)

        def allowed_host(self):
            return self.headers.get('Host') == f'127.0.0.1:{self.server.server_port}'

        def do_GET(self):
            if not self.allowed_host():
                return self.send(403, {'error': 'Use the printed loopback URL'})
            path = urlparse(self.path).path
            if path == '/api/state':
                return self.send(200, office.state())
            files = {'/': ('index.html', 'text/html; charset=utf-8'),
                     '/paw.svg': ('paw.svg', 'image/svg+xml'),
                     '/office.css': ('office.css', 'text/css; charset=utf-8'),
                     '/office.js': ('office.js', 'text/javascript; charset=utf-8'),
                     '/room.js': ('room.js', 'text/javascript; charset=utf-8'),
                     '/studio-scene.js': ('studio-scene.js', 'text/javascript; charset=utf-8'),
                     '/studio-controls.js': ('studio-controls.js', 'text/javascript; charset=utf-8'),
                     '/studio-motion.js': ('studio-motion.js', 'text/javascript; charset=utf-8'),
                     '/studio-renderer.js': ('studio-renderer.js', 'text/javascript; charset=utf-8'),
                     '/audio/step.wav': ('audio/step.wav', 'audio/wav'),
                     '/audio/night-studio.wav': ('audio/night-studio.wav', 'audio/wav'),
                     '/vendor/three.module.js': ('vendor/three.module.js', 'text/javascript; charset=utf-8'),
                     '/vendor/THREE-LICENSE.txt': ('vendor/THREE-LICENSE.txt', 'text/plain; charset=utf-8')}
            if path in files:
                name, mime = files[path]
                return self.send(200, (static / name).read_bytes(), mime)
            return self.send(404, {'error': 'Not found'})

        def do_POST(self):
            expected_origin = f'http://127.0.0.1:{self.server.server_port}'
            if (not self.allowed_host() or self.headers.get('Origin') != expected_origin
                    or self.headers.get('X-Office-Token') != office.token):
                return self.send(403, {'error': 'Request must originate in this office'})
            try:
                size = int(self.headers.get('Content-Length', '0'))
                if not 0 < size <= 256:
                    raise ValueError('Invalid request size')
                body = json.loads(self.rfile.read(size))
                if urlparse(self.path).path != '/api/run' or body not in ({'mode': 'demo'}, {'mode': 'run'}):
                    raise ValueError('Choose demo or run')
            except (ValueError, TypeError):
                return self.send(400, {'error': 'Invalid request'})
            if not office.start(demo=body['mode'] == 'demo'):
                return self.send(409, {'error': 'An agent run is already in progress'})
            return self.send(202, {'started': True})

    server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    return server, office


def serve(root: Path, port: int):
    server, _ = make_server(root, port)
    print(f'Cat office: http://127.0.0.1:{server.server_port}', flush=True)
    print('Local deterministic agents. Press Ctrl+C to close the office.', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

import json
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest.mock import patch

from channel_agents.office import make_server


class OfficeTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / 'knowledge').mkdir()
        source = Path(__file__).resolve().parents[1] / 'knowledge' / 'syllabus.json'
        (self.root / 'knowledge' / 'syllabus.json').write_bytes(source.read_bytes())
        self.server, self.office = make_server(self.root, 0)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.shutdown)
        self.url = f'http://127.0.0.1:{self.server.server_port}'

    def shutdown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=3)

    def request(self, path, body=None, origin=None, token=None):
        headers = {}
        if origin is not None:
            headers['Origin'] = origin
        if token is not None:
            headers['X-Office-Token'] = token
        data = json.dumps(body).encode() if body is not None else None
        return urllib.request.urlopen(urllib.request.Request(self.url + path, data=data, headers=headers), timeout=3)

    def test_office_assets_and_no_arbitrary_file_reads(self):
        for path in ('/', '/office.js', '/office.css', '/room.js', '/paw.svg', '/vendor/three.module.js',
                     '/vendor/THREE-LICENSE.txt', '/studio-scene.js', '/studio-renderer.js',
                     '/studio-controls.js', '/studio-motion.js', '/audio/step.wav', '/audio/night-studio.wav'):
            with self.request(path) as response:
                self.assertEqual(response.status, 200)
                self.assertIn("frame-ancestors 'none'", response.headers['Content-Security-Policy'])
        with self.assertRaises(urllib.error.HTTPError) as error:
            self.request('/../knowledge/syllabus.json')
        self.assertEqual(error.exception.code, 404)

    def test_cross_origin_and_missing_token_rejected(self):
        for origin, token in [('https://example.com', self.office.token), (self.url, 'wrong')]:
            with self.assertRaises(urllib.error.HTTPError) as error:
                self.request('/api/run', {'mode': 'demo'}, origin, token)
            self.assertEqual(error.exception.code, 403)

    def test_run_endpoint_produces_real_report_and_events(self):
        with self.request('/api/run', {'mode': 'demo'}, self.url, self.office.token) as response:
            self.assertEqual(response.status, 202)
        deadline = time.monotonic() + 5
        while self.office.state()['busy'] and time.monotonic() < deadline:
            time.sleep(.01)
        state = self.office.state()
        self.assertFalse(state['busy'])
        self.assertIsNone(state['error'])
        self.assertEqual(state['report']['status'], 'completed')
        self.assertEqual({event['agent'] for event in state['events']}, {'creator', 'reviewer', 'manager'})

    def test_only_one_worker_at_a_time(self):
        gate = threading.Event()
        entered = threading.Event()
        def slow_run(*args, **kwargs):
            entered.set()
            gate.wait(2)
            return {'status': 'completed'}
        with patch('channel_agents.office.Workspace.run', side_effect=slow_run):
            self.assertTrue(self.office.start(True))
            self.assertTrue(entered.wait(1))
            self.assertFalse(self.office.start(True))
            gate.set()
            deadline = time.monotonic() + 2
            while self.office.state()['busy'] and time.monotonic() < deadline:
                time.sleep(.01)
            self.assertFalse(self.office.state()['busy'])

    def test_worker_failure_is_visible_and_releases_run_slot(self):
        with patch('channel_agents.office.Workspace.run', side_effect=ValueError('Bad syllabus')):
            self.assertTrue(self.office.start(True))
            deadline = time.monotonic() + 2
            while self.office.state()['busy'] and time.monotonic() < deadline:
                time.sleep(.01)
            self.assertFalse(self.office.state()['busy'])
            self.assertEqual(self.office.state()['error'], 'Bad syllabus')


if __name__ == '__main__':
    unittest.main()

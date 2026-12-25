import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

from launch_office import main, prepare_workspace


class LauncherTests(unittest.TestCase):
    def test_first_launch_copies_knowledge_and_preserves_edits(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder) / 'saved data'
            prepare_workspace(root)
            syllabus = root / 'knowledge' / 'syllabus.json'
            self.assertEqual(syllabus.read_bytes(),
                             (Path(__file__).resolve().parents[1] / 'knowledge' / 'syllabus.json').read_bytes())
            syllabus.write_text('user edits', encoding='utf-8')
            prepare_workspace(root)
            self.assertEqual(syllabus.read_text(encoding='utf-8'), 'user edits')

    def test_launcher_opens_bound_url_and_closes_server_on_interrupt(self):
        server = MagicMock(server_port=12345)
        server.serve_forever.side_effect = KeyboardInterrupt
        with tempfile.TemporaryDirectory() as folder, \
                patch('launch_office.make_server', return_value=(server, None)) as make, \
                patch('launch_office.webbrowser.open') as browser:
            self.assertEqual(main(['--root', folder]), 0)
            make.assert_called_once_with(Path(folder).resolve(), 0)
            browser.assert_called_once_with('http://127.0.0.1:12345')
            server.server_close.assert_called_once()

    def test_binding_error_returns_failure_without_opening_browser(self):
        with tempfile.TemporaryDirectory() as folder, \
                patch('launch_office.make_server', side_effect=OSError('Port in use')), \
                patch('launch_office.webbrowser.open') as browser:
            self.assertEqual(main(['--root', folder, '--port', '8765']), 1)
            browser.assert_not_called()


if __name__ == '__main__':
    unittest.main()

"""Entry point for the standalone Windows office launcher."""

import argparse
import os
import shutil
import sys
import webbrowser
from pathlib import Path

from channel_agents.office import make_server


def prepare_workspace(root: Path) -> Path:
    root = root.resolve()
    knowledge = root / 'knowledge'
    knowledge.mkdir(parents=True, exist_ok=True)
    bundled = Path(__file__).resolve().parent / 'knowledge'
    for name in ('syllabus.json', 'STYLE_GUIDE.md'):
        destination = knowledge / name
        if not destination.exists():
            shutil.copyfile(bundled / name, destination)
    return root


def main(argv=None):
    parser = argparse.ArgumentParser(description='Launch the local virtual cat office')
    parser.add_argument('--root', type=Path, default=Path(
        os.environ.get('LOCALAPPDATA', str(Path.home()))
    ) / 'Recursive Agents', help='Folder for knowledge and saved runs')
    parser.add_argument('--port', type=int, default=0,
                        help='Local port (default: choose an available port)')
    parser.add_argument('--no-browser', action='store_true', help='Print the URL without opening it')
    args = parser.parse_args(argv)
    server = None
    try:
        root = prepare_workspace(args.root)
        server, _ = make_server(root, args.port)
        url = f'http://127.0.0.1:{server.server_port}'
        print(f'Cat office: {url}', flush=True)
        print(f'Saved data: {root}', flush=True)
        print('Keep this window open. Press Ctrl+C or close it to stop the office.', flush=True)
        if not args.no_browser:
            try:
                webbrowser.open(url)
            except webbrowser.Error:
                print('Open the URL above in your browser.', flush=True)
        server.serve_forever()
    except KeyboardInterrupt:
        return 0
    except (OSError, ValueError) as exc:
        print(f'Unable to launch the office: {exc}', file=sys.stderr, flush=True)
        if getattr(sys, 'frozen', False) and sys.stdin and sys.stdin.isatty():
            input('Press Enter to close this window...')
        return 1
    finally:
        if server is not None:
            server.server_close()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())

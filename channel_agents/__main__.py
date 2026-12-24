import argparse
import json
from pathlib import Path

from .core import Limits, Workspace


def main():
    parser = argparse.ArgumentParser(description='Local Python lesson agents; no paid calls or publishing')
    parser.add_argument('command', choices=['demo', 'run', 'status', 'rollback', 'office'])
    parser.add_argument('--port', type=int, default=8765, help='Local office port')
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--max-depth', type=int, default=3)
    parser.add_argument('--max-iterations', type=int, default=4)
    parser.add_argument('--max-seconds', type=float, default=20)
    parser.add_argument('--json', action='store_true', help='Print the full report')
    args = parser.parse_args()
    if args.command == 'office':
        from .office import serve
        serve(args.root, args.port)
        return 0
    workspace = Workspace(args.root)
    try:
        if args.command in ('demo', 'run'):
            result = workspace.run(Limits(max_depth=args.max_depth,
                                         max_iterations=args.max_iterations,
                                         max_seconds=args.max_seconds), demo=args.command == 'demo')
        elif args.command == 'rollback':
            result = workspace.rollback()
        else:
            workspace.initialize()
            result = json.loads((workspace.runtime / 'active_policy.json').read_text(encoding='utf-8'))
        if 'run_id' in result and not args.json:
            print(f"Run {result['status']}: {result['run_id']}")
            print(f"Accepted improvements: {sum(event['accepted'] for event in result['experiments'])}")
            print(f"Report: {workspace.runtime / 'runs' / result['run_id'] / 'report.json'}")
            print('Cost: $0. Publishing: disabled.')
            if result.get('reason'):
                print(f"Stopped: {result['reason']}")
        else:
            print(json.dumps(result, indent=2))
        return 1 if result.get('status') == 'stopped' else 0
    except (OSError, ValueError, KeyError) as exc:
        workspace.alert(str(exc))
        parser.exit(1, f'Agent run failed: {exc}\n')


if __name__ == '__main__':
    raise SystemExit(main())

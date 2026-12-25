# Build with: .venv-build\Scripts\python.exe -m PyInstaller --noconfirm RecursiveAgents.spec
from pathlib import Path

root = Path(SPECPATH)
a = Analysis(
    [str(root / 'launch_office.py')],
    pathex=[str(root)],
    binaries=[],
    datas=[(str(root / 'channel_agents' / 'web'), 'channel_agents/web'),
           (str(root / 'knowledge'), 'knowledge')],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz, a.scripts, a.binaries, a.datas, [],
    name='RecursiveAgents',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
)

"""Prepare the open-source ADB client and its notices for the host OS."""
from hashlib import sha256
from pathlib import Path
import io
import sys
import urllib.request
import zipfile

archives = {
    'darwin': 'df21339b9371fef9b19264404338dc686f59a88a1dce634b963da344909001d6',
    'linux': '214548146cadb2ca3508143d8a1d4be4c59de5bb837253e3ede89ed74cf450d1',
    'win': '89d108360a3bf2924d3bea837239edaccc22fd6ff5befd3787c4348a9fe4f09d',
}
host = 'win' if sys.platform == 'win32' else sys.platform
url = f'https://dl.google.com/android/repository/platform-tools_r37.0.3-{host}.zip'
with urllib.request.urlopen(url, timeout=90) as response:
    content = response.read()
if sha256(content).hexdigest() != archives[host]:
    raise ValueError('Unexpected platform-tools checksum')
out = Path(__file__).resolve().parents[1] / '.vendor' / host
out.mkdir(parents=True, exist_ok=True)
files = ['adb.exe', 'AdbWinApi.dll', 'AdbWinUsbApi.dll'] if host == 'win' else ['adb']
with zipfile.ZipFile(io.BytesIO(content)) as archive:
    for name in files + ['NOTICE.txt']:
        path = out / name
        path.write_bytes(archive.read('platform-tools/' + name))
        if name == 'adb':
            path.chmod(0o755)

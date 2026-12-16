"""Validate downloads and set the release label before publishing the site."""
import json
import re
import sys
from pathlib import Path

release = json.load(sys.stdin)
tag = release['tag_name']
if not re.fullmatch(r'v\d+\.\d+\.\d+', tag):
    raise ValueError('Unsupported release tag')
page = Path('site/index.html')
source = page.read_text(encoding='utf8')
downloads = set(re.findall(r'releases/latest/download/([^"]+)', source))
available = {asset['name'] for asset in release['assets'] if asset['size'] > 0}
if len(downloads) != 6 or downloads - available:
    raise ValueError(f'Missing download links or assets: {downloads - available}')
page.write_text(source.replace('>最新版本</span>', f'>{tag}</span>'), encoding='utf8')

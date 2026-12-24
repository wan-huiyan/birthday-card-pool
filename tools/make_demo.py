#!/usr/bin/env python3
"""Build the read-only demo page from the invented Alex example and the skill's fake claude.ai runtime.

Usage: python3 tools/make_demo.py [out_dir]        (default: docs/demo)

The result is a plain static folder: no claude.ai, no database. Serve it over http (GitHub Pages does);
opening index.html straight from disk does not work, because browsers will not load its modules that way.
Python standard library only. tests/test_repo.py fails when docs/demo/ no longer matches this script.
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / 'plugins' / 'birthday-card-pool' / 'skills' / 'birthday-card-pool'

HEAD = '<script src="fake-claude.js"></script>\n<script src="demo.js"></script>\n'
HIDE = '<style>#pool-sync{display:none}</style>\n'  # the fake database would call itself "Live"
BANNER = ('\n  <p style="margin:0;padding:10px 16px;background:#24352b;color:#fff;font:15px/1.45 system-ui,sans-serif;'
          'text-align:center"><strong>Read-only demo.</strong> Everyone and everything here is invented. Nothing you '
          'type or tap is saved. <a style="color:#fff;text-decoration:underline" href="https://github.com/wan-huiyan/birthday-card-pool">'
          'Make your own</a></p>')


def put(text, mark, new, after=False):
    if text.count(mark) != 1:
        sys.exit(f'ERROR: expected {mark!r} exactly once in index.html, found {text.count(mark)}')
    return text.replace(mark, mark + new if after else new + mark)


def main(argv):
    out = Path(argv[1] if len(argv) > 1 else ROOT / 'docs' / 'demo').resolve()
    if out.exists() and any(out.iterdir()) and not (out / 'demo.js').exists():
        sys.exit(f'ERROR: {out} is not empty and is not an earlier demo build; not replacing it')
    with tempfile.TemporaryDirectory() as tmp:
        built = Path(tmp) / 'demo'
        run = subprocess.run([sys.executable, '-B', str(SKILL / 'scripts' / 'build.py'),
                              str(SKILL / 'config' / 'example-alex.json'), str(built)], capture_output=True, text=True)
        if run.returncode != 0:
            sys.exit('ERROR: build.py failed\n' + run.stdout + run.stderr)
        (built / '.birthday-kit-build').unlink()
        fake = (SKILL / 'scripts' / 'fake-claude.js').read_text(encoding='utf-8')
        note = ('/* A copy for the read-only demo only, where demo.js blocks every save. The rule below still holds\n'
                ' * for a real card. */\n')
        (built / 'fake-claude.js').write_text(note + fake, encoding='utf-8')
        shutil.copy(ROOT / 'tools' / 'demo.js', built / 'demo.js')
        index = built / 'index.html'
        page = index.read_text(encoding='utf-8')
        page = put(page, '</head>', HEAD + HIDE)
        page = put(page, '<body>', BANNER, after=True)
        index.write_text(page, encoding='utf-8')
        if out.exists():
            shutil.rmtree(out)
        shutil.copytree(built, out)
    print(f'demo -> {out}')


if __name__ == '__main__':
    main(sys.argv)

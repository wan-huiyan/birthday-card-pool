"""Assertive checks: manifests are where Claude Code looks, names agree, and the example config builds."""
import json, pathlib, subprocess, sys, tempfile, unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "plugins" / "birthday-card-pool"
SKILL = PLUGIN / "skills" / "birthday-card-pool"


class Manifests(unittest.TestCase):
    def test_layout(self):
        self.assertTrue((ROOT / ".claude-plugin" / "marketplace.json").is_file())
        self.assertTrue((PLUGIN / ".claude-plugin" / "plugin.json").is_file())
        self.assertTrue((SKILL / "SKILL.md").is_file())

    def test_names_and_versions_agree(self):
        m = json.loads((ROOT / ".claude-plugin" / "marketplace.json").read_text())
        p = json.loads((PLUGIN / ".claude-plugin" / "plugin.json").read_text())
        self.assertEqual(m["plugins"][0]["name"], p["name"])
        self.assertEqual(m["plugins"][0]["source"], "./plugins/birthday-card-pool")
        self.assertEqual(m["plugins"][0]["version"], p["version"])
        front = (SKILL / "SKILL.md").read_text().split("---")[1]
        self.assertIn(f"name: {p['name']}", front)

    def test_no_bytecode_shipped(self):
        tracked = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
        self.assertEqual([p for p in tracked if p.endswith(".pyc") or "__pycache__" in p], [])


class Build(unittest.TestCase):
    def test_example_builds(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = pathlib.Path(tmp) / "out"
            r = subprocess.run([sys.executable, str(SKILL / "scripts" / "build.py"),
                                str(SKILL / "config" / "example-alex.json"), str(out)],
                               capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stderr)
            html = (out / "index.html").read_text()
            self.assertNotIn("{{", html)
            self.assertIn("Leading the vote", html)
            self.assertTrue((out / "app.js").is_file())


class Demo(unittest.TestCase):
    def test_docs_demo_is_a_fresh_build(self):
        files = lambda d: {p.relative_to(d).as_posix(): p.read_bytes() for p in d.rglob("*") if p.is_file()}
        with tempfile.TemporaryDirectory() as tmp:
            out = pathlib.Path(tmp) / "demo"
            r = subprocess.run([sys.executable, "-B", str(ROOT / "tools" / "make_demo.py"), str(out)],
                               capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            fresh, committed = files(out), files(ROOT / "docs" / "demo")
            self.assertEqual(sorted(committed), sorted(fresh), "run python3 tools/make_demo.py")
            self.assertEqual([n for n in fresh if fresh[n] != committed[n]], [], "run python3 tools/make_demo.py")
            self.assertIn(b'<script src="demo.js"></script>', fresh["index.html"])


if __name__ == "__main__":
    unittest.main()

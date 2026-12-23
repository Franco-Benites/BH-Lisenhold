import json
import subprocess
import sys
import unittest
from pathlib import Path


SCRIPT = Path(__file__).with_name("check_prerequisites.py")
ROOT = SCRIPT.parents[3]


class PrerequisiteOptionsTest(unittest.TestCase):
    def run_check(self, *options):
        return subprocess.run(
            [sys.executable, str(SCRIPT), *options],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )

    def test_paths_only_rejects_template(self):
        for options in (
            ("--json", "--paths-only", "--template", "missing-template"),
            ("--template", "missing-template", "--paths-only"),
        ):
            with self.subTest(options=options):
                result = self.run_check(*options)
                self.assertEqual(result.returncode, 1)
                self.assertEqual(result.stdout, "")
                self.assertIn("--paths-only", result.stderr)
                self.assertIn("--template", result.stderr)

    def test_paths_only_still_returns_paths(self):
        result = self.run_check("--json", "--paths-only")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("FEATURE_DIR", json.loads(result.stdout))


if __name__ == "__main__":
    unittest.main()

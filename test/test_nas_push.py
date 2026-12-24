import importlib.util
import unittest
from pathlib import Path


AGENT_PATH = Path(__file__).parents[1] / "scripts" / "nas-push.py"
SPEC = importlib.util.spec_from_file_location("nas_push", AGENT_PATH)
AGENT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(AGENT)


class CpuPercentTests(unittest.TestCase):
    def test_linux_uses_idle_field_and_excludes_guest_counters(self):
        previous = {
            "kind": "linux",
            "counters": [100, 0, 100, 700, 50, 0, 0, 0, 0, 0],
        }
        current = {
            "kind": "linux",
            "counters": [200, 0, 200, 1700, 150, 0, 0, 0, 500, 500],
        }

        self.assertAlmostEqual(
            AGENT.calculate_cpu_percent(current, previous), 200 * 100 / 1300
        )

    def test_bsd_uses_last_counter_as_idle(self):
        previous = {"kind": "bsd", "counters": [100, 0, 0, 900]}
        current = {"kind": "bsd", "counters": [150, 0, 50, 1800]}

        self.assertEqual(AGENT.calculate_cpu_percent(current, previous), 10)


if __name__ == "__main__":
    unittest.main()

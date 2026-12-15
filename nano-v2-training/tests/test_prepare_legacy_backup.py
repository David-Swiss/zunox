import importlib.util
import sys
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "prepare_legacy_backup.py"
SPEC = importlib.util.spec_from_file_location("prepare_legacy_backup", MODULE_PATH)
MODULE = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = MODULE
SPEC.loader.exec_module(MODULE)


class LegacyBackupTests(unittest.TestCase):
    def test_extracts_archive_and_skips_model_weights(self):
        backup = {
            "archive": "Dies ist ein längerer deutscher Beispieltext für das Training. " * 3,
            "model": {"weights": [0.1, 0.2, 0.3]},
        }
        texts, conversations = MODULE.extract(backup)
        self.assertEqual(len(texts), 1)
        self.assertEqual(conversations, [])
        self.assertNotIn("0.1", texts[0])

    def test_extracts_localstorage_archive(self):
        backup = {
            "localStorage": {
                "closed10_archive": "Ein lokaler Text aus dem alten Trainingsarchiv. " * 3,
                "closed_stats_words": "1234",
            }
        }
        texts, _ = MODULE.extract(backup)
        self.assertEqual(len(texts), 1)
        self.assertIn("Trainingsarchiv", texts[0])

    def test_extracts_only_structured_user_assistant_dialogue(self):
        backup = {
            "conversations": [{
                "messages": [
                    {"role": "user", "content": "Was ist Neugier?"},
                    {"role": "assistant", "content": "Neugier ist der Wunsch, Neues zu erfahren."},
                ]
            }]
        }
        _, conversations = MODULE.extract(backup)
        self.assertEqual(len(conversations), 1)
        self.assertEqual(conversations[0][0]["role"], "user")
        self.assertEqual(conversations[0][1]["role"], "assistant")

    def test_decodes_url_encoded_german_text(self):
        self.assertEqual(MODULE.clean_text("%C3%A4%20ist%20ein%20Wort"), "ä ist ein Wort")


if __name__ == "__main__":
    unittest.main()

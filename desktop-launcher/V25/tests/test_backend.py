import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

PROJECT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT))
TEMP_ROOT = tempfile.TemporaryDirectory()
os.environ["APPDATA"] = TEMP_ROOT.name
import backend


class BackendTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        backend.DB = Path(self.temp.name) / "library.json"
        with backend.LOCK:
            backend.STATE["games"] = []
            backend.STATE["settings"] = {"sort": "name", "list": False, "mini": False}
            backend.STATE["warnings"] = []
            backend.STATE["scanning"] = False

    def tearDown(self):
        self.temp.cleanup()

    def test_add_game_is_idempotent_for_same_target(self):
        backend.add_game("Game One", "Manual", r"C:\Games\one.exe")
        backend.add_game("Renamed Game", "Manual", r"C:\Games\one.exe")
        self.assertEqual(len(backend.STATE["games"]), 1)
        self.assertEqual(backend.STATE["games"][0]["name"], "Renamed Game")

    def test_save_and_load_round_trip(self):
        backend.add_game("Game One", "Manual", r"C:\Games\one.exe")
        backend.save_db()
        saved = json.loads(backend.DB.read_text(encoding="utf-8"))
        self.assertEqual(saved["version"], 26)
        with backend.LOCK:
            backend.STATE["games"] = []
        backend.load_db()
        self.assertEqual(len(backend.STATE["games"]), 1)
        self.assertEqual(backend.STATE["games"][0]["name"], "Game One")

    def test_load_ignores_invalid_rows(self):
        backend.DB.write_text(json.dumps({"games": [None, {}, {"name": "Valid", "target": "x.exe"}]}), encoding="utf-8")
        backend.load_db()
        self.assertEqual([g["name"] for g in backend.STATE["games"]], ["Valid"])

    def test_load_sanitizes_corrupt_metadata(self):
        backend.DB.write_text(json.dumps({"games": [{
            "name": "Broken rating", "target": "broken.exe",
            "rating": "not-a-number", "launches": "bad", "tags": "not-a-list"
        }]}), encoding="utf-8")
        backend.load_db()
        game = backend.STATE["games"][0]
        self.assertEqual(game["rating"], 0)
        self.assertEqual(game["launches"], 0)
        self.assertEqual(game["tags"], [])

    def test_failed_scan_restores_previous_installed_flags(self):
        backend.add_game("Existing", "Steam", "steam://rungameid/123", True)
        with mock.patch.object(backend, "scan_registry", side_effect=RuntimeError("test failure")):
            backend.scan()
        self.assertTrue(backend.STATE["games"][0]["installed"])
        self.assertFalse(backend.STATE["scanning"])
        self.assertTrue(any("test failure" in warning for warning in backend.STATE["warnings"]))

    def test_duplicate_ids_are_normalized(self):
        backend.DB.write_text(json.dumps({"games": [
            {"id": "same", "name": "First", "target": "first.exe"},
            {"id": "same", "name": "Second", "target": "second.exe"}
        ]}), encoding="utf-8")
        backend.load_db()
        ids = [game["id"] for game in backend.STATE["games"]]
        self.assertEqual(len(ids), len(set(ids)))

    def test_extreme_timestamps_are_clamped(self):
        backend.DB.write_text(json.dumps({"games": [{
            "name": "Future", "target": "future.exe", "last": 10**100
        }]}), encoding="utf-8")
        backend.load_db()
        self.assertEqual(backend.STATE["games"][0]["last"], 253402300799)

    def test_changing_target_updates_stable_id(self):
        backend.add_game("One", "Manual", r"C:\\Games\\one.exe")
        game = backend.STATE["games"][0]
        old_id = game["id"]
        backend.set_game_target(game, r"C:\\Games\\renamed.exe")
        self.assertNotEqual(game["id"], old_id)
        self.assertEqual(game["id"], backend.gid(game["target"]))

    def test_changing_target_rejects_existing_target(self):
        backend.add_game("One", "Manual", r"C:\\Games\\one.exe")
        backend.add_game("Two", "Manual", r"C:\\Games\\two.exe")
        first, second = backend.STATE["games"]
        with self.assertRaises(ValueError):
            backend.set_game_target(first, second["target"])
        self.assertEqual(first["target"], r"C:\\Games\\one.exe")

    def test_backup_import_preserves_game_metadata(self):
        count = backend.import_games([{
            "name": "Imported Game", "target": r"C:\\Games\\imported.exe",
            "source": "Steam", "fav": True, "rating": 5,
            "collection": "RPG", "notes": "Keep this note",
            "tags": ["story", "singleplayer"], "launches": 12,
            "last": 1700000000, "total_seconds": 900
        }], settings={"theme": "dark", "unknown": "ignored"})
        self.assertEqual(count, 1)
        game = backend.STATE["games"][0]
        self.assertTrue(game["fav"])
        self.assertEqual(game["rating"], 5)
        self.assertEqual(game["collection"], "RPG")
        self.assertEqual(game["notes"], "Keep this note")
        self.assertEqual(game["tags"], ["story", "singleplayer"])
        self.assertEqual(game["launches"], 12)
        self.assertEqual(backend.STATE["settings"]["theme"], "dark")
        self.assertNotIn("unknown", backend.STATE["settings"])

    def test_backup_import_merges_existing_game_without_duplicate(self):
        target = r"C:\\Games\\same.exe"
        backend.add_game("Old name", "Manual", target)
        count = backend.import_games([{
            "name": "New name", "target": target, "fav": True
        }])
        self.assertEqual(count, 0)
        self.assertEqual(len(backend.STATE["games"]), 1)
        self.assertEqual(backend.STATE["games"][0]["name"], "New name")
        self.assertTrue(backend.STATE["games"][0]["fav"])

    def test_atomic_save_leaves_valid_database_without_temp_file(self):
        backend.add_game("Atomic", "Manual", r"C:\\Games\\atomic.exe")
        backend.save_db()
        self.assertTrue(backend.DB.is_file())
        saved = json.loads(backend.DB.read_text(encoding="utf-8"))
        self.assertEqual(saved["games"][0]["name"], "Atomic")
        self.assertEqual(list(backend.DB.parent.glob(f".{backend.DB.name}.*.tmp")), [])

    def test_legacy_backup_does_not_erase_existing_notes_and_tags(self):
        target = r"C:\\Games\\legacy.exe"
        backend.add_game("Existing", "Manual", target)
        game = backend.STATE["games"][0]
        game["notes"] = "Keep note"
        game["tags"] = ["important"]
        backend.import_games([{"name": "Existing", "target": target}])
        self.assertEqual(game["notes"], "Keep note")
        self.assertEqual(game["tags"], ["important"])


    def test_load_rejects_invalid_settings_and_unknown_keys(self):
        backend.DB.write_text(json.dumps({"games": [], "settings": {
            "sort": "DROP TABLE", "list": "yes", "mini": True,
            "theme": "neon", "showMissing": False, "unexpected": "value"
        }}), encoding="utf-8")
        backend.load_db()
        self.assertEqual(backend.STATE["settings"]["sort"], "name")
        self.assertFalse(backend.STATE["settings"]["list"])
        self.assertTrue(backend.STATE["settings"]["mini"])
        self.assertNotIn("unexpected", backend.STATE["settings"])

    def test_import_settings_rejects_invalid_values_and_types(self):
        backend.import_games([], settings={
            "sort": "DROP TABLE",
            "list": "yes",
            "mini": 1,
            "theme": "neon",
            "showMissing": False,
            "unknown": "ignored"
        })
        self.assertEqual(backend.STATE["settings"]["sort"], "name")
        self.assertFalse(backend.STATE["settings"]["list"])
        self.assertFalse(backend.STATE["settings"]["mini"])
        self.assertFalse(backend.STATE["settings"]["showMissing"])
        self.assertNotIn("unknown", backend.STATE["settings"])

    def test_track_session_updates_playtime_and_notifies_gui_queue(self):
        import queue
        class FinishedProcess:
            def wait(self):
                return 0
        events = queue.Queue()
        backend.add_game("Session Game", "Manual", r"C:\\Games\\session.exe")
        game = backend.STATE["games"][0]
        with mock.patch.object(backend.time, "monotonic", side_effect=[10.0, 75.0]):
            backend.track_session(game["id"], FinishedProcess(), events)
        self.assertEqual(game["total_seconds"], 65)
        kind, message = events.get_nowait()
        self.assertEqual(kind, "session")
        self.assertIn("Session Game", message)

    def test_failed_atomic_replace_keeps_previous_database(self):
        backend.add_game("Stable", "Manual", r"C:\\Games\\stable.exe")
        backend.save_db()
        original = backend.DB.read_text(encoding="utf-8")
        backend.STATE["games"][0]["name"] = "Changed"
        with mock.patch.object(backend.os, "replace", side_effect=OSError("disk error")):
            with self.assertRaises(OSError):
                backend.save_db()
        self.assertEqual(backend.DB.read_text(encoding="utf-8"), original)
        self.assertEqual(list(backend.DB.parent.glob(f".{backend.DB.name}.*.tmp")), [])


if __name__ == "__main__":
    unittest.main()

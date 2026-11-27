
from pathlib import Path

from config import settings


class LokaCore:

    def __init__(self):
        self.name = settings.APP_NAME
        self.version = settings.VERSION
        self.root = settings.ROOT
        self.initialized = False

    def initialize(self):
        directories = [
            settings.CORE_DIR,
            settings.EDITOR_DIR,
            settings.LANGUAGES_DIR,
            settings.INTERFACE_DIR,
            settings.TERMINAL_DIR,
            settings.DEBUGGER_DIR,
            settings.PLUGINS_DIR,
            settings.CONFIG_DIR,
            settings.TESTS_DIR,
            settings.BACKUPS_DIR,
        ]

        for directory in directories:
            directory.mkdir(parents=True, exist_ok=True)

        self.initialized = True

        return {
            "status": "ready",
            "directories": len(directories),
            "root": str(self.root),
        }

    def get_status(self):
        return {
            "name": self.name,
            "version": self.version,
            "initialized": self.initialized,
            "root": str(self.root),
        }

    def get_directory(self, name):
        directories = {
            "core": settings.CORE_DIR,
            "editor": settings.EDITOR_DIR,
            "languages": settings.LANGUAGES_DIR,
            "interface": settings.INTERFACE_DIR,
            "terminal": settings.TERMINAL_DIR,
            "debugger": settings.DEBUGGER_DIR,
            "plugins": settings.PLUGINS_DIR,
            "config": settings.CONFIG_DIR,
            "tests": settings.TESTS_DIR,
            "backups": settings.BACKUPS_DIR,
        }

        directory = directories.get(name)

        if directory is None:
            raise ValueError(f"Unknown directory: {name}")

        return directory

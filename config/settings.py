
from pathlib import Path

# LOKA HYBRID IDE ROOT
ROOT = Path(__file__).resolve().parent.parent

# PROJECT DIRECTORIES
CORE_DIR = ROOT / "core"
EDITOR_DIR = ROOT / "editor"
LANGUAGES_DIR = ROOT / "languages"
INTERFACE_DIR = ROOT / "interface"
TERMINAL_DIR = ROOT / "terminal"
DEBUGGER_DIR = ROOT / "debugger"
PLUGINS_DIR = ROOT / "plugins"
CONFIG_DIR = ROOT / "config"
TESTS_DIR = ROOT / "tests"
BACKUPS_DIR = ROOT / "backups"

# GENERAL SETTINGS
APP_NAME = "LOKA HYBRID IDE"
VERSION = "3.0.0"
ENCODING = "utf-8"

# EDITOR SETTINGS
DEFAULT_LANGUAGE = "python"
AUTO_SAVE = False
CREATE_BACKUPS = True

def get_project_info():
    return {
        "name": APP_NAME,
        "version": VERSION,
        "root": str(ROOT),
        "encoding": ENCODING,
    }


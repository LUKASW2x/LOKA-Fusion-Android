"""Terminal session service for LOKA Fusion."""

import threading

from core.terminal_engine import TerminalEngine


class TerminalService:
    """Manage one shared Termux terminal session."""

    def __init__(self, root):
        self.engine = TerminalEngine(root=root)
        self._run_lock = threading.Lock()

    def run(self, command, timeout=30):
        if not isinstance(command, str) or not command.strip():
            raise ValueError("Command cannot be empty.")

        if len(command) > 4096:
            raise ValueError("Command is too long.")

        timeout = int(timeout)
        if not 1 <= timeout <= 120:
            raise ValueError("Timeout must be between 1 and 120 seconds.")

        if not self._run_lock.acquire(blocking=False):
            return {
                "command": command,
                "stdout": "",
                "stderr": "Terminal is busy running another command.",
                "returncode": 125,
                "success": False,
                "cwd": str(self.engine.current_directory),
            }

        try:
            return self.engine.run(command, timeout=timeout)
        finally:
            self._run_lock.release()

    def stop(self):
        stopped = self.engine.stop()
        return {
            "stopped": stopped,
            "cwd": str(self.engine.current_directory),
        }

    def get_state(self):
        return {
            "cwd": str(self.engine.current_directory),
            "running": self.engine._process is not None
            and self.engine._process.poll() is None,
        }

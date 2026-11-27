"""Linux command execution engine for LOKA Fusion."""

import os
import shlex
import signal
import subprocess
import threading
from pathlib import Path


class TerminalEngine:
    """Execute Linux commands inside the Termux user environment."""

    def __init__(self, root=None, timeout=30, max_output=1024 * 1024):
        self.root = Path(root or Path(__file__).resolve().parent.parent).resolve()
        self.current_directory = self.root
        self.timeout = max(1, int(timeout))
        self.max_output = max(1024, int(max_output))
        self._process = None
        self._lock = threading.Lock()

    def _resolve_directory(self, value):
        candidate = Path(value).expanduser()

        if not candidate.is_absolute():
            candidate = self.current_directory / candidate

        candidate = candidate.resolve()

        try:
            candidate.relative_to(self.root)
        except ValueError:
            raise PermissionError("Directory is outside the project root.")

        if not candidate.is_dir():
            raise NotADirectoryError(str(candidate))

        return candidate

    def _decode(self, data):
        text = data.decode("utf-8", errors="replace")
        if len(text) > self.max_output:
            text = text[:self.max_output] + "\n[Output truncated]"
        return text

    def run(self, command, timeout=None):
        if not isinstance(command, str) or not command.strip():
            raise ValueError("Command must be a non-empty string.")

        try:
            args = shlex.split(command)
        except ValueError as exc:
            raise ValueError(f"Invalid command syntax: {exc}") from exc

        if not args:
            raise ValueError("Command is empty.")

        name = args[0]

        if name == "cd":
            target = args[1] if len(args) > 1 else str(self.root)
            if len(args) > 2:
                raise ValueError("cd accepts one directory.")
            self.current_directory = self._resolve_directory(target)
            return {
                "command": command,
                "stdout": str(self.current_directory),
                "stderr": "",
                "returncode": 0,
                "success": True,
                "cwd": str(self.current_directory),
            }

        if name == "pwd":
            return {
                "command": command,
                "stdout": str(self.current_directory),
                "stderr": "",
                "returncode": 0,
                "success": True,
                "cwd": str(self.current_directory),
            }

        if name == "clear":
            return {
                "command": command,
                "stdout": "\033[2J\033[H",
                "stderr": "",
                "returncode": 0,
                "success": True,
                "cwd": str(self.current_directory),
            }

        if name in {"exit", "logout"}:
            raise ValueError("Closing the terminal session is not supported here.")

        duration = self.timeout if timeout is None else max(1, int(timeout))

        try:
            process = subprocess.Popen(
                args,
                cwd=str(self.current_directory),
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                env=os.environ.copy(),
                start_new_session=True,
            )
        except FileNotFoundError:
            return {
                "command": command,
                "stdout": "",
                "stderr": f"Command not found: {name}",
                "returncode": 127,
                "success": False,
                "cwd": str(self.current_directory),
            }
        except PermissionError as exc:
            return {
                "command": command,
                "stdout": "",
                "stderr": f"Permission denied: {exc}",
                "returncode": 126,
                "success": False,
                "cwd": str(self.current_directory),
            }

        with self._lock:
            self._process = process

        try:
            try:
                stdout, stderr = process.communicate(timeout=duration)
                returncode = process.returncode
            except subprocess.TimeoutExpired:
                self._terminate_process(process)
                stdout, stderr = process.communicate()
                return {
                    "command": command,
                    "stdout": self._decode(stdout),
                    "stderr": self._decode(stderr) + "\n[Execution timed out]",
                    "returncode": process.returncode,
                    "success": False,
                    "timed_out": True,
                    "cwd": str(self.current_directory),
                }

            return {
                "command": command,
                "stdout": self._decode(stdout),
                "stderr": self._decode(stderr),
                "returncode": returncode,
                "success": returncode == 0,
                "cwd": str(self.current_directory),
            }
        finally:
            with self._lock:
                if self._process is process:
                    self._process = None

    def _terminate_process(self, process):
        if process.poll() is not None:
            return

        try:
            os.killpg(process.pid, signal.SIGTERM)
            process.wait(timeout=2)
        except (ProcessLookupError, subprocess.TimeoutExpired, OSError):
            try:
                process.kill()
            except ProcessLookupError:
                pass

    def stop(self):
        with self._lock:
            process = self._process

        if process is None or process.poll() is not None:
            return False

        self._terminate_process(process)
        return True

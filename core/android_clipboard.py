import shutil
import subprocess


class AndroidClipboardError(RuntimeError):
    """Raised when Android clipboard operations fail."""


class AndroidClipboard:
    """Interface for accessing the Android system clipboard through Termux."""

    GET_COMMAND = "termux-clipboard-get"
    SET_COMMAND = "termux-clipboard-set"
    TIMEOUT = 10

    @property
    def is_available(self):
        return (
            shutil.which(self.GET_COMMAND) is not None
            and shutil.which(self.SET_COMMAND) is not None
        )

    def get_text(self):
        command = shutil.which(self.GET_COMMAND)

        if command is None:
            raise AndroidClipboardError(
                "termux-clipboard-get is not available"
            )

        try:
            result = subprocess.run(
                [command],
                capture_output=True,
                text=True,
                encoding="utf-8",
                timeout=self.TIMEOUT,
                check=False,
            )
        except (OSError, subprocess.TimeoutExpired) as error:
            raise AndroidClipboardError(
                f"Clipboard read failed: {error}"
            ) from error

        if result.returncode != 0:
            raise AndroidClipboardError(
                result.stderr.strip() or "Clipboard read failed"
            )

        return result.stdout

    def set_text(self, value):
        if not isinstance(value, str):
            raise TypeError("Clipboard value must be a string")

        command = shutil.which(self.SET_COMMAND)

        if command is None:
            raise AndroidClipboardError(
                "termux-clipboard-set is not available"
            )

        try:
            result = subprocess.run(
                [command],
                input=value,
                capture_output=True,
                text=True,
                encoding="utf-8",
                timeout=self.TIMEOUT,
                check=False,
            )
        except (OSError, subprocess.TimeoutExpired) as error:
            raise AndroidClipboardError(
                f"Clipboard write failed: {error}"
            ) from error

        if result.returncode != 0:
            raise AndroidClipboardError(
                result.stderr.strip() or "Clipboard write failed"
            )

        return True

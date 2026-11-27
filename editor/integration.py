from editor.document import Document
from editor.input import TextInputEngine
from editor.selection import SelectionEngine
from editor.navigation import NavigationEngine
from editor.commands import EditorCommands
from editor.keyboard import KeyboardEngine
from editor.file_session import EditorFileSession
from core.android_clipboard import AndroidClipboard
from core.clipboard_manager import ClipboardManager


class EditorIntegration:
    """Combines all LOKA editor engines."""

    def __init__(self, text="", android_clipboard=None):
        self.document = Document(text)

        self.android_clipboard = (
            android_clipboard or AndroidClipboard()
        )

        self.clipboard = ClipboardManager(
            self.android_clipboard
        )

        self.commands = EditorCommands(
            self.document, self.clipboard
        )

        self.keyboard = KeyboardEngine(self.commands)
        self.input = TextInputEngine(self.document)
        self.selection = SelectionEngine(self.document)
        self.navigation = NavigationEngine(
            self.document, self.selection
        )

        self.files = EditorFileSession(self)

    @property
    def text(self):
        return self.document.text

    @property
    def cursor(self):
        return self.document.cursor

    @property
    def is_dirty(self):
        return self.document.is_dirty

    def insert(self, value):
        return self.input.insert_text(value)

    def newline(self):
        return self.input.insert_newline()

    def backspace(self):
        return self.input.backspace()

    def delete_forward(self):
        return self.input.delete_forward()

    def move(self, direction, extend=False):
        method = getattr(self.navigation, direction, None)

        if method is None or not callable(method):
            raise ValueError(
                f"Unknown navigation direction: {direction}"
            )

        return method(extend=extend)

    def select_all(self):
        return self.selection.select_all()

    def select_word(self):
        return self.selection.select_word()

    def select_line(self):
        return self.selection.select_line()

    def clear_selection(self):
        return self.selection.clear()

    def execute(self, command_name):
        return self.commands.execute(command_name)

    def handle_shortcut(self, shortcut):
        return self.keyboard.handle(shortcut)

    def open_file(self, path, discard_changes=False):
        return self.files.open_file(path, discard_changes)

    def save_file(self, path=None):
        return self.files.save_file(path)

    def new_file(self, discard_changes=False):
        return self.files.new_file(discard_changes)

    def mark_saved(self):
        self.document.mark_saved()

    def get_status(self):
        status = {
            "text_length": len(self.document.text),
            "cursor": self.document.cursor,
            "line_count": self.document.line_count,
            "has_selection": self.document.has_selection,
            "is_dirty": self.document.is_dirty,
        }

        status.update(self.files.get_status())
        return status

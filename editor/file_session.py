from pathlib import Path

from core.file_manager import LokaFileManager


class EditorFileSession:
    """Connects the editor document to project file operations."""

    def __init__(self, editor, file_manager=None):
        self.editor = editor
        self.file_manager = file_manager or LokaFileManager()
        self.current_path = None

    def _reset_document(self, content):
        document = self.editor.document

        document.text = content
        document.cursor = 0
        document.selection_anchor = None
        document.preferred_column = None
        document.undo_stack.clear()
        document.redo_stack.clear()
        document.saved_text = content

    def open_file(self, path, discard_changes=False):
        if self.editor.is_dirty and not discard_changes:
            raise RuntimeError(
                "Unsaved changes. Save or discard them before opening."
            )

        content = self.file_manager.read_file(path)
        resolved = self.file_manager.resolve_path(path)

        self._reset_document(content)
        self.current_path = resolved

        return content

    def save_file(self, path=None):
        target = path or self.current_path

        if target is None:
            raise ValueError("No file path specified")

        resolved = self.file_manager.resolve_path(target)
        exists = resolved.exists()

        self.file_manager.write_file(
            resolved,
            self.editor.text,
            overwrite=exists,
        )

        self.current_path = resolved
        self.editor.mark_saved()

        return resolved

    def new_file(self, discard_changes=False):
        if self.editor.is_dirty and not discard_changes:
            raise RuntimeError(
                "Unsaved changes. Save or discard them before creating a new file."
            )

        self._reset_document("")
        self.current_path = None

        return True

    def get_status(self):
        return {
            "current_path": (
                str(self.current_path)
                if self.current_path is not None
                else None
            ),
            "is_dirty": self.editor.is_dirty,
            "text_length": len(self.editor.text),
        }

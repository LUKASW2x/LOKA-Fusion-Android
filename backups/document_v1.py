
from dataclasses import dataclass


@dataclass
class EditRecord:
    old_text: str
    new_text: str
    start: int


class Document:

    def __init__(self, text=""):
        self.text = text
        self.cursor = 0

        self.undo_stack = []
        self.redo_stack = []

        self.saved_text = text

    @property
    def is_dirty(self):
        return self.text != self.saved_text

    @property
    def line_count(self):
        return len(self.text.splitlines()) or 1

    def insert(self, value):

        if not isinstance(value, str):
            raise TypeError("Inserted value must be a string")

        start = self.cursor

        old_text = self.text
        new_text = (
            self.text[:start]
            + value
            + self.text[start:]
        )

        self.undo_stack.append(
            EditRecord("", value, start)
        )

        self.redo_stack.clear()

        self.text = new_text
        self.cursor += len(value)

    def delete(self, length=1):

        if length < 0:
            raise ValueError("Length cannot be negative")

        if length == 0 or self.cursor >= len(self.text):
            return

        start = self.cursor

        removed = self.text[
            start:start + length
        ]

        self.undo_stack.append(
            EditRecord(removed, "", start)
        )

        self.redo_stack.clear()

        self.text = (
            self.text[:start]
            + self.text[start + length:]
        )

    def undo(self):

        if not self.undo_stack:
            return False

        record = self.undo_stack.pop()

        self.text = (
            self.text[:record.start]
            + record.old_text
            + self.text[record.start + len(record.new_text):]
        )

        self.cursor = record.start
        self.redo_stack.append(record)

        return True

    def redo(self):

        if not self.redo_stack:
            return False

        record = self.redo_stack.pop()

        self.text = (
            self.text[:record.start]
            + record.new_text
            + self.text[record.start + len(record.old_text):]
        )

        self.cursor = record.start + len(record.new_text)
        self.undo_stack.append(record)

        return True

    def move_cursor(self, position):

        if not 0 <= position <= len(self.text):
            raise ValueError("Invalid cursor position")

        self.cursor = position

    def mark_saved(self):
        self.saved_text = self.text


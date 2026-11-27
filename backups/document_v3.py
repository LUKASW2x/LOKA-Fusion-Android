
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
        self.selection_anchor = None

        self.undo_stack = []
        self.redo_stack = []

        self.clipboard = ""
        self.saved_text = text

    @property
    def is_dirty(self):
        return self.text != self.saved_text

    @property
    def line_count(self):
        return len(self.text.splitlines()) or 1

    @property
    def has_selection(self):
        return (
            self.selection_anchor is not None
            and self.selection_anchor != self.cursor
        )

    @property
    def selected_text(self):
        if not self.has_selection:
            return ""

        start = min(self.selection_anchor, self.cursor)
        end = max(self.selection_anchor, self.cursor)

        return self.text[start:end]

    def _replace(self, start, end, value):

        old = self.text[start:end]

        if old == value:
            return False

        self.undo_stack.append(
            EditRecord(old, value, start)
        )

        self.redo_stack.clear()

        self.text = (
            self.text[:start]
            + value
            + self.text[end:]
        )

        self.cursor = start + len(value)
        self.selection_anchor = None

        return True

    def insert(self, value):

        if not isinstance(value, str):
            raise TypeError("Inserted value must be a string")

        if self.has_selection:
            start = min(self.selection_anchor, self.cursor)
            end = max(self.selection_anchor, self.cursor)
        else:
            start = self.cursor
            end = self.cursor

        self._replace(start, end, value)

    def delete(self, length=1):

        if length < 0:
            raise ValueError("Length cannot be negative")

        if self.has_selection:
            start = min(self.selection_anchor, self.cursor)
            end = max(self.selection_anchor, self.cursor)
        else:
            start = self.cursor
            end = min(len(self.text), self.cursor + length)

        if start == end:
            return

        self._replace(start, end, "")

    def select(self, start, end):

        if not (
            0 <= start <= len(self.text)
            and 0 <= end <= len(self.text)
        ):
            raise ValueError("Invalid selection range")

        self.selection_anchor = start
        self.cursor = end

    def clear_selection(self):
        self.selection_anchor = None

    def copy(self):

        if not self.has_selection:
            return ""

        self.clipboard = self.selected_text
        return self.clipboard

    def cut(self):

        if not self.has_selection:
            return ""

        copied = self.copy()

        start = min(self.selection_anchor, self.cursor)
        end = max(self.selection_anchor, self.cursor)

        self._replace(start, end, "")

        return copied

    def paste(self):

        if self.clipboard:
            self.insert(self.clipboard)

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
        self.selection_anchor = None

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
        self.selection_anchor = None

        self.undo_stack.append(record)

        return True

    def move_cursor(self, position):

        if not 0 <= position <= len(self.text):
            raise ValueError("Invalid cursor position")

        self.cursor = position
        self.selection_anchor = None

    def mark_saved(self):
        self.saved_text = self.text


    def get_line_column(self):
        before_cursor = self.text[:self.cursor]

        line = before_cursor.count("\n")
        last_newline = before_cursor.rfind("\n")

        column = self.cursor - last_newline - 1

        return line + 1, column + 1

    def get_position(self):
        line, column = self.get_line_column()

        return {
            "offset": self.cursor,
            "line": line,
            "column": column,
            "total_lines": self.line_count,
        }

    def move_right(self):
        self.cursor = min(
            len(self.text),
            self.cursor + 1
        )
        self.selection_anchor = None

    def move_left(self):
        self.cursor = max(
            0,
            self.cursor - 1
        )
        self.selection_anchor = None

    def move_home(self):
        line_start = self.text.rfind(
            "\n", 0, self.cursor
        ) + 1

        self.cursor = line_start
        self.selection_anchor = None

    def move_end(self):
        line_end = self.text.find(
            "\n", self.cursor
        )

        if line_end == -1:
            line_end = len(self.text)

        self.cursor = line_end
        self.selection_anchor = None

    def move_up(self):
        line, column = self.get_line_column()

        if line == 1:
            return

        current_start = self.text.rfind(
            "\n", 0, self.cursor
        ) + 1

        previous_end = current_start - 1

        previous_start = self.text.rfind(
            "\n", 0, previous_end
        ) + 1

        previous_length = previous_end - previous_start

        self.cursor = previous_start + min(
            column - 1,
            previous_length
        )

        self.selection_anchor = None

    def move_down(self):
        line, column = self.get_line_column()

        if line >= self.line_count:
            return

        current_start = self.text.rfind(
            "\n", 0, self.cursor
        ) + 1

        current_end = self.text.find(
            "\n", self.cursor
        )

        if current_end == -1:
            current_end = len(self.text)

        next_start = current_end + 1

        next_end = self.text.find(
            "\n", next_start
        )

        if next_end == -1:
            next_end = len(self.text)

        next_length = next_end - next_start

        self.cursor = next_start + min(
            column - 1,
            next_length
        )

        self.selection_anchor = None

    def move_file_start(self):
        self.cursor = 0
        self.selection_anchor = None

    def move_file_end(self):
        self.cursor = len(self.text)
        self.selection_anchor = None


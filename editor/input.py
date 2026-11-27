class TextInputEngine:
    """Handles text input and deletion for the editor."""

    def __init__(self, document):
        self.document = document

    def insert_text(self, value):
        if not isinstance(value, str):
            raise TypeError("Input value must be a string")

        if not value:
            return False

        before = self.document.text
        self.document.insert(value)
        return self.document.text != before

    def insert_newline(self):
        return self.insert_text("\n")

    def backspace(self):
        if self.document.has_selection:
            before = self.document.text
            self.document.delete(0)
            return self.document.text != before

        if self.document.cursor <= 0:
            return False

        cursor = self.document.cursor
        self.document.select(cursor - 1, cursor)

        before = self.document.text
        self.document.delete(0)
        return self.document.text != before

    def delete_forward(self):
        if self.document.has_selection:
            before = self.document.text
            self.document.delete(0)
            return self.document.text != before

        if self.document.cursor >= len(self.document.text):
            return False

        before = self.document.text
        self.document.delete(1)
        return self.document.text != before

class SelectionEngine:
    """Coordinates advanced text selection operations."""

    def __init__(self, document):
        self.document = document

    def start(self):
        self.document.selection_anchor = self.document.cursor
        return self.document.cursor

    def select_to(self, position):
        if not 0 <= position <= len(self.document.text):
            raise ValueError("Invalid selection position")

        if self.document.selection_anchor is None:
            self.document.selection_anchor = self.document.cursor

        anchor = self.document.selection_anchor
        self.document.move_cursor(position)
        self.document.selection_anchor = anchor

        return self.document.has_selection

    def select_all(self):
        return self.document.select_all()

    def select_word(self):
        return self.document.select_word()

    def select_line(self):
        return self.document.select_line()

    def extend_left(self):
        if self.document.cursor <= 0:
            return False

        return self.select_to(self.document.cursor - 1)

    def extend_right(self):
        if self.document.cursor >= len(self.document.text):
            return False

        return self.select_to(self.document.cursor + 1)

    def extend_up(self):
        anchor = self.document.selection_anchor
        if anchor is None:
            anchor = self.document.cursor

        before = self.document.cursor
        self.document.move_up()
        self.document.selection_anchor = anchor

        return self.document.cursor != before

    def extend_down(self):
        anchor = self.document.selection_anchor
        if anchor is None:
            anchor = self.document.cursor

        before = self.document.cursor
        self.document.move_down()
        self.document.selection_anchor = anchor

        return self.document.cursor != before

    def clear(self):
        self.document.clear_selection()
        return True

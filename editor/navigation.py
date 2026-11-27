class NavigationEngine:
    """Handles cursor navigation within the document."""

    def __init__(self, document, selection_engine=None):
        self.document = document
        self.selection = selection_engine

    def _move(self, method_name, extend=False):
        method = getattr(self.document, method_name)
        before = self.document.cursor

        if extend:
            anchor = self.document.selection_anchor

            if anchor is None:
                anchor = before

            method()
            self.document.selection_anchor = anchor
        else:
            method()

        return self.document.cursor != before

    def left(self, extend=False):
        return self._move("move_left", extend)

    def right(self, extend=False):
        return self._move("move_right", extend)

    def up(self, extend=False):
        return self._move("move_up", extend)

    def down(self, extend=False):
        return self._move("move_down", extend)

    def home(self, extend=False):
        return self._move("move_home", extend)

    def end(self, extend=False):
        return self._move("move_end", extend)

    def file_start(self, extend=False):
        return self._move("move_file_start", extend)

    def file_end(self, extend=False):
        return self._move("move_file_end", extend)

    def word_left(self, extend=False):
        return self._move("move_word_left", extend)

    def word_right(self, extend=False):
        return self._move("move_word_right", extend)

from editor.integration import EditorIntegration


class EditorService:
    """Service layer connecting the API to the shared editor engine."""

    def __init__(self):
        self.editor = EditorIntegration()

    def get_state(self):
        return {
            "text": self.editor.text,
            "cursor": self.editor.cursor,
            "status": self.editor.get_status(),
        }

    def insert_text(self, value):
        if not isinstance(value, str):
            raise TypeError("Text value must be a string")

        self.editor.insert(value)
        return self.get_state()

    def newline(self):
        self.editor.newline()
        return self.get_state()

    def backspace(self):
        self.editor.backspace()
        return self.get_state()

    def delete_forward(self):
        self.editor.delete_forward()
        return self.get_state()

    def move(self, direction, extend=False):
        if direction not in {
            "left", "right", "up", "down",
            "home", "end", "file_start", "file_end",
            "word_left", "word_right",
        }:
            raise ValueError("Unsupported cursor direction")

        self.editor.move(direction, extend)
        return self.get_state()

    def select_all(self):
        self.editor.select_all()
        return self.get_state()

    def open_file(self, path, discard_changes=False):
        self.editor.open_file(path, discard_changes)
        return self.get_state()

    def save_file(self, path=None):
        saved_path = self.editor.save_file(path)
        state = self.get_state()
        state["saved_path"] = str(saved_path)
        return state

    def new_file(self, discard_changes=False):
        self.editor.new_file(discard_changes)
        return self.get_state()

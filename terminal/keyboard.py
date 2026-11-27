from prompt_toolkit.key_binding import KeyBindings
from prompt_toolkit.keys import Keys


class KeyboardController:
    """Connects terminal keyboard events to LOKA editor engines."""

    def __init__(self, editor, renderer):
        self.editor = editor
        self.renderer = renderer
        self.bindings = KeyBindings()
        self._register_bindings()

    def _refresh(self, event):
        self.renderer.refresh()
        event.app.invalidate()

    def _bind(self, key, action):
        def handler(event):
            action()
            self._refresh(event)

        self.bindings.add(key)(handler)

    def _handle_character(self, event):
        value = event.data

        if len(value) == 1 and value.isprintable():
            self.editor.insert(value)
            self._refresh(event)

    def _register_bindings(self):
        navigation = {
            "left": "left",
            "right": "right",
            "up": "up",
            "down": "down",
            "home": "home",
            "end": "end",
            "c-home": "file_start",
            "c-end": "file_end",
            "c-left": "word_left",
            "c-right": "word_right",
        }

        for key, direction in navigation.items():
            self._bind(
                key,
                lambda direction=direction: self.editor.move(direction),
            )

        selection = {
            "s-left": "left",
            "s-right": "right",
            "s-up": "up",
            "s-down": "down",
            "s-home": "home",
            "s-end": "end",
        }

        for key, direction in selection.items():
            self._bind(
                key,
                lambda direction=direction: self.editor.move(
                    direction, extend=True
                ),
            )

        editing = {
            "enter": self.editor.newline,
            "backspace": self.editor.backspace,
            "delete": self.editor.delete_forward,
        }

        for key, action in editing.items():
            self._bind(key, action)

        shortcuts = {
            "c-c": "copy",
            "c-x": "cut",
            "c-v": "paste",
            "f5": "paste_from_system",
            "c-z": "undo",
            "c-y": "redo",
        }

        for key, command in shortcuts.items():
            self._bind(
                key,
                lambda command=command: self.editor.execute(command),
            )

        self._bind("c-a", self.editor.select_all)

        self.bindings.add(Keys.Any)(self._handle_character)

    def get_bindings(self):
        return self.bindings

class KeyboardEngine:
    """Maps keyboard shortcuts to editor commands."""

    def __init__(self, editor_commands):
        self.commands = editor_commands

        self.shortcuts = {
            "c-c": "copy",
            "c-x": "cut",
            "c-v": "paste",
            "c-s-v": "paste_from_system",
            "c-z": "undo",
            "c-y": "redo",
        }

    def handle(self, shortcut):
        command_name = self.shortcuts.get(shortcut)

        if command_name is None:
            return False

        return self.commands.execute(command_name)

    def register(self, shortcut, command_name):
        if command_name not in self.commands._commands:
            raise ValueError(
                f"Unknown editor command: {command_name}"
            )

        self.shortcuts[shortcut] = command_name

    def unregister(self, shortcut):
        return self.shortcuts.pop(shortcut, None) is not None

    def get_shortcuts(self):
        return self.shortcuts.copy()

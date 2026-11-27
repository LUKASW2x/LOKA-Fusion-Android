class EditorCommands:
    """Coordinates editor commands with the document and clipboard."""

    def __init__(self, document, clipboard_manager):
        self.document = document
        self.clipboard = clipboard_manager

        self._commands = {
            "copy": self.copy,
            "cut": self.cut,
            "paste": self.paste,
            "paste_from_system": self.paste_from_system,
            "undo": self.undo,
            "redo": self.redo,
        }

    def copy(self):
        return self.clipboard.copy_to_system(self.document)

    def cut(self):
        return self.clipboard.cut_to_system(self.document)

    def paste(self):
        return self.clipboard.paste_internal(self.document)

    def paste_from_system(self):
        return self.clipboard.paste_from_system(self.document)

    def undo(self):
        return self.document.undo()

    def redo(self):
        return self.document.redo()

    def execute(self, command_name):
        command = self._commands.get(command_name)

        if command is None:
            raise ValueError(
                f"Unknown editor command: {command_name}"
            )

        return command()

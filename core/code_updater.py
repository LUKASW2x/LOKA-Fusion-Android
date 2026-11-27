from pathlib import Path
from datetime import datetime
import ast
import shutil
import textwrap


class LokaCodeUpdater:

    def __init__(self, root):
        self.root = Path(root).resolve()
        self.backup_dir = self.root / "backups"
        self.backup_dir.mkdir(parents=True, exist_ok=True)

    def resolve(self, filename):
        path = (self.root / filename).resolve()

        if not path.is_relative_to(self.root):
            raise PermissionError("Outside project")

        if not path.is_file():
            raise FileNotFoundError(path)

        return path

    def backup(self, path):
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
        backup = self.backup_dir / f"{path.name}.{stamp}.bak"
        shutil.copy2(path, backup)
        return backup

    def validate(self, source, filename):
        ast.parse(source, filename=filename)

    def _commit(self, path, source):
        self.validate(source, str(path))
        backup = self.backup(path)
        temporary = path.with_name(path.name + ".loka-tmp")

        try:
            temporary.write_text(source, encoding="utf-8")
            self.validate(
                temporary.read_text(encoding="utf-8"),
                str(path)
            )
            temporary.replace(path)

        except Exception:
            if temporary.exists():
                temporary.unlink()
            shutil.copy2(backup, path)
            raise

        return {
            "updated": path.name,
            "backup": backup.name,
            "status": "success",
        }

    def replace_file(self, filename, source):
        path = self.resolve(filename)

        if not isinstance(source, str):
            raise TypeError("Source must be text")

        return self._commit(path, source)

    def append_code(self, filename, code):
        path = self.resolve(filename)
        current = path.read_text(encoding="utf-8")

        if not isinstance(code, str):
            raise TypeError("Code must be text")

        updated = current.rstrip() + "\n\n" + code.strip() + "\n"
        return self._commit(path, updated)

    def replace_method(
        self,
        filename,
        method_name,
        new_code,
        class_name="Document"
    ):
        path = self.resolve(filename)
        source = path.read_text(encoding="utf-8")
        lines = source.splitlines(keepends=True)

        tree = ast.parse(source)

        target_class = None

        for node in ast.walk(tree):
            if isinstance(node, ast.ClassDef):
                if node.name == class_name:
                    target_class = node
                    break

        if target_class is None:
            raise LookupError(
                f"Class not found: {class_name}"
            )

        target_method = None

        for node in target_class.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                if node.name == method_name:
                    target_method = node
                    break

        if target_method is None:
            raise LookupError(
                f"Method not found: {method_name}"
            )

        if not isinstance(new_code, str):
            raise TypeError("New code must be text")

        clean_code = textwrap.dedent(new_code).strip("\n")

        new_tree = ast.parse(clean_code)

        if len(new_tree.body) != 1:
            raise ValueError("Provide exactly one method")

        new_method = new_tree.body[0]

        if not isinstance(
            new_method,
            (ast.FunctionDef, ast.AsyncFunctionDef)
        ):
            raise TypeError("Replacement must be a method")

        if new_method.name != method_name:
            raise ValueError("Method names do not match")

        start_line = target_method.lineno

        if target_method.decorator_list:
            start_line = min(
                item.lineno
                for item in target_method.decorator_list
            )

        end_line = target_method.end_lineno

        original_line = lines[start_line - 1]
        indent = original_line[:len(original_line) - len(original_line.lstrip())]

        replacement_lines = [
            indent + line if line.strip() else line
            for line in clean_code.splitlines()
        ]

        replacement = "\n".join(replacement_lines) + "\n"

        updated_lines = (
            lines[:start_line - 1]
            + [replacement]
            + lines[end_line:]
        )

        updated_source = "".join(updated_lines)

        return self._commit(path, updated_source)

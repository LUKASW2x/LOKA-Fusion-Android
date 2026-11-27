
from pathlib import Path
from datetime import datetime
import shutil

from config import settings


class LokaFileManager:

    def __init__(self, root=None):
        self.root = Path(root or settings.ROOT).resolve()
        self.backup_dir = settings.BACKUPS_DIR
        self.backup_dir.mkdir(parents=True, exist_ok=True)

    def resolve_path(self, path):
        target = Path(path)

        if not target.is_absolute():
            target = self.root / target

        target = target.resolve()

        try:
            target.relative_to(self.root)
        except ValueError:
            raise PermissionError("Path is outside LOKA project")

        return target

    def create_file(self, path, content=""):
        target = self.resolve_path(path)

        if target.exists():
            raise FileExistsError(target)

        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding=settings.ENCODING)

        return target

    def read_file(self, path):
        target = self.resolve_path(path)

        if not target.is_file():
            raise FileNotFoundError(target)

        return target.read_text(encoding=settings.ENCODING)

    def write_file(self, path, content, overwrite=False):
        target = self.resolve_path(path)

        if target.exists():
            if not overwrite:
                raise FileExistsError(target)

            if not target.is_file():
                raise IsADirectoryError(target)

            self.create_backup(target)

        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding=settings.ENCODING)

        return target

    def create_backup(self, target):
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
        backup_name = f"{target.name}.{timestamp}.bak"
        backup_path = self.backup_dir / backup_name

        shutil.copy2(target, backup_path)

        return backup_path

    def list_directory(self, path="."):
        target = self.resolve_path(path)

        if not target.is_dir():
            raise NotADirectoryError(target)

        return sorted(
            target.iterdir(),
            key=lambda item: (item.is_file(), item.name.lower())
        )

    def get_file_info(self, path):
        target = self.resolve_path(path)

        if not target.exists():
            raise FileNotFoundError(target)

        stat = target.stat()

        return {
            "name": target.name,
            "extension": target.suffix,
            "size": stat.st_size,
            "is_file": target.is_file(),
            "is_directory": target.is_dir(),
            "modified": datetime.fromtimestamp(
                stat.st_mtime
            ).isoformat(),
        }


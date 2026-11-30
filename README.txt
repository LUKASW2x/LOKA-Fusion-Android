LOKA Fusion — Ready-to-upload development file

This archive contains a COMPLETE replacement file at the original repository path:
android/app/src/main/assets/interface/js/file-manager.js

Target branch: feature/file-manager-test-app

Change:
- Adds an explicit conflict confirmation before paste when destination names already exist.
- “Keep both” confirms use of the existing native transfer engine's unique-name behavior.
- The native engine already generates a new name and does not overwrite the existing item.
- Cancel leaves the transfer untouched.

Upload this ZIP through LOKA Bridge and inspect the preview. It should show exactly one modified file at the path above. Do not apply to main or backup files.

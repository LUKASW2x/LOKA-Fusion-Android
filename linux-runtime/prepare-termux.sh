#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

ROOT="$(pwd)"
OUT="$ROOT/linux-runtime/payload"
PROOT_DIR="$OUT/proot"
ROOTFS_DIR="$OUT/debian-rootfs"
TMP="$ROOT/linux-runtime/.download"

PROOT_TAG="v26.10.08-a179d3e"
PROOT_ZIP="proot-aarch64.zip"
PROOT_SHA256="d621d71fb68bf07accbada37ffc4208cf4a963eed70916ee68f848cbd9555cc3"
PROOT_URL="https://github.com/ahmed-alnassif/proot/releases/download/${PROOT_TAG}/${PROOT_ZIP}"

ROOTFS_URL="https://raw.githubusercontent.com/TermuxPRoot/root.images/master/debian.aarch64.stable.tar.gz"
ROOTFS_SUM_URL="https://raw.githubusercontent.com/TermuxPRoot/root.images/master/debian.aarch64.stable.tar.gz.sha512"

mkdir -p "$PROOT_DIR" "$TMP"
command -v curl >/dev/null || { echo "Install curl first: pkg install curl"; exit 1; }
command -v unzip >/dev/null || { echo "Install unzip first: pkg install unzip"; exit 1; }
command -v sha256sum >/dev/null || { echo "sha256sum is required"; exit 1; }
command -v sha512sum >/dev/null || { echo "sha512sum is required"; exit 1; }

echo "[1/4] Downloading Android ARM64 PRoot..."
curl -fL --retry 3 "$PROOT_URL" -o "$TMP/$PROOT_ZIP"
echo "$PROOT_SHA256  $TMP/$PROOT_ZIP" | sha256sum -c -

echo "[2/4] Extracting PRoot..."
unzip -o "$TMP/$PROOT_ZIP" -d "$PROOT_DIR"
PROOT_BIN="$(find "$PROOT_DIR" -type f -name proot -print -quit)"
[ -n "$PROOT_BIN" ] || { echo "PRoot binary was not found in archive"; exit 1; }
chmod 700 "$PROOT_BIN"

echo "[3/4] Downloading Debian ARM64 root filesystem..."
curl -fL --retry 3 "$ROOTFS_URL" -o "$TMP/debian.aarch64.stable.tar.gz"
curl -fL --retry 3 "$ROOTFS_SUM_URL" -o "$TMP/debian.aarch64.stable.tar.gz.sha512"

EXPECTED="$(awk 'NR==1 {print $1}' "$TMP/debian.aarch64.stable.tar.gz.sha512")"
[ -n "$EXPECTED" ] || { echo "Could not read Debian SHA512 file"; exit 1; }
echo "$EXPECTED  $TMP/debian.aarch64.stable.tar.gz" | sha512sum -c -

echo "[4/4] Extracting Debian root filesystem..."
mkdir -p "$ROOTFS_DIR"
tar -xzf "$TMP/debian.aarch64.stable.tar.gz" -C "$ROOTFS_DIR"

[ -x "$ROOTFS_DIR/bin/sh" ] || [ -x "$ROOTFS_DIR/usr/bin/bash" ] || {
  echo "Rootfs extraction appears incomplete"; exit 1;
}

echo
echo "Payload prepared:"
echo "  $PROOT_DIR"
echo "  $ROOTFS_DIR"
echo
echo "This prepares payload files only. Android bridge integration and APK testing are still required."

#!/bin/sh
# Installs the Time Tracker top-bar indicator for the current user:
# copies it to ~/.local/share/ptt-indicator, adds an app-menu entry and an
# autostart entry, then starts it. Re-run to update. No sudo needed.
set -e
SRC="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/.local/share/ptt-indicator"
APPS="$HOME/.local/share/applications"
AUTO="$HOME/.config/autostart"

python3 -c "import gi; gi.require_version('AppIndicator3', '0.1')" 2>/dev/null || {
  echo "Missing AppIndicator library. Install it with:"
  echo "  sudo apt install gir1.2-appindicator3-0.1"
  exit 1
}

mkdir -p "$DEST/icons" "$APPS" "$AUTO"
cp "$SRC/ptt-indicator.py" "$DEST/"
cp "$SRC"/icons/*.svg "$DEST/icons/"
chmod +x "$DEST/ptt-indicator.py"

cat > "$APPS/ptt-indicator.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Time Tracker Indicator
Comment=Shows your running project timers in the top bar
Exec=/usr/bin/python3 $DEST/ptt-indicator.py
Icon=$DEST/icons/ptt-app.svg
Terminal=false
Categories=Utility;
DESKTOP
cp "$APPS/ptt-indicator.desktop" "$AUTO/ptt-indicator.desktop"
echo "X-GNOME-Autostart-enabled=true" >> "$AUTO/ptt-indicator.desktop"

pkill -f "$DEST/ptt-indicator.py" 2>/dev/null || true
nohup /usr/bin/python3 "$DEST/ptt-indicator.py" >/dev/null 2>&1 &
echo "Installed. The indicator is in the top bar and will start at every login."

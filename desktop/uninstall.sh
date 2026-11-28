#!/bin/sh
# Removes the indicator, its menu/autostart entries and its saved login.
DEST="$HOME/.local/share/ptt-indicator"
pkill -f "$DEST/ptt-indicator.py" 2>/dev/null || true
rm -rf "$DEST" "$HOME/.config/ptt-indicator"
rm -f "$HOME/.local/share/applications/ptt-indicator.desktop" "$HOME/.config/autostart/ptt-indicator.desktop"
echo "Removed."

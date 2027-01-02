#!/bin/sh
# Starts FitMate. The first run installs what it needs (internet needed once).
#   ./start.sh            on this computer
#   ./start.sh --phone    on your phone too, over the same Wi-Fi
set -e
cd "$(dirname "$0")"
PY=$(command -v python3 || command -v python || true)
if [ -z "$PY" ] || ! "$PY" -c 'import sys; sys.exit(sys.version_info < (3, 10))'; then
  echo "FitMate needs Python 3.10 or newer: https://www.python.org/downloads/"
  exit 1
fi
[ -x .venv/bin/python ] || "$PY" -m venv .venv
if ! cmp -s requirements.txt .venv/installed.txt; then
  .venv/bin/python -m pip install --disable-pip-version-check -q -r requirements.txt
  cp requirements.txt .venv/installed.txt
fi
exec .venv/bin/python run.py "$@"

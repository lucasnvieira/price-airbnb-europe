#!/usr/bin/env bash
# Downloads the original data, fits the models and regenerates app/data.js and analysis/numbers.md.
# Takes about 30 seconds on a laptop CPU.
set -euo pipefail
cd "$(dirname "$0")/src"
python download.py
python prepare.py
python model.py
python build_report.py

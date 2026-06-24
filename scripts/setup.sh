#!/bin/bash
set -e

echo "=== Installing dependencies ==="
pip install -r requirements.txt --no-cache-dir
pip install -r scripts/Auto-Slides/requirements.txt --no-cache-dir
pip install -r scripts/Insta-Kctv/requirements.txt --no-cache-dir

echo "=== Initializing submodules ==="
git submodule update --init --recursive

echo "=== Downloading Auto-Slides model ==="
python scripts/Auto-Slides/down_model.py

echo "=== Setup complete ==="
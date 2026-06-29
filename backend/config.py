import os
import json

CONFIG_FILE = "config.json"

_config = {}

def _load_config():
    global _config
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE) as f:
            _config = json.load(f)
    else:
        _config = {}
        with open(CONFIG_FILE, "w") as f:
            json.dump(_config, f)

def save_config(new_data: dict):
    _load_config()
    for k in new_data:
        if new_data[k] is not None:
            _config[k] = new_data[k]
            os.environ[k] = new_data[k]
    with open(CONFIG_FILE, "w") as f:
        json.dump(_config, f, indent=2)

def get(key: str, default=None):
    _load_config()
    return _config.get(key, default)

_load_config()
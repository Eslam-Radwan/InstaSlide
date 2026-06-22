import os
import json

CONFIG_FILE = "config.json"

# In-memory config dictionary with static defaults
_config = {
    "OPENAI_API_KEY": None,
    "OPENAI_BASE_URL": None,
    "MODEL_NAME": None,
    "API_KEY": None
}

def load_config():
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r") as f:
                data = json.load(f)
                for k in _config.keys():
                    if k in data and data[k] is not None:
                        _config[k] = data[k]
                        # Sync to os.environ for subprocesses and external libraries
                        os.environ[k] = data[k]
        except Exception as e:
            print(f"Error loading config.json: {e}")

def save_config(new_data: dict):
    # Update internal dict and os.environ
    for k in _config.keys():
        if k in new_data and new_data[k] is not None:
            _config[k] = new_data[k]
            os.environ[k] = new_data[k]
            
    # Persist config to file
    try:
        with open(CONFIG_FILE, "w") as f:
            json.dump(_config, f, indent=4)
    except Exception as e:
        print(f"Error saving config.json: {e}")
        raise e

def get(key: str, default=None):
    return _config.get(key, default)

# Load configuration on module import
load_config()

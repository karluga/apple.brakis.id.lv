#!/usr/bin/env python3
import json
import logging
import os

SKINS_FILE = os.path.join(os.path.dirname(__file__), "user_skins.json")
CONFIG_FILE = os.path.join(os.path.dirname(__file__), "server_config.json")

def load_server_config():
    default_cfg = {
        "next_reward_skin": "greenpillow.png",
        "default_skin": "redpillow.png"
    }
    try:
        if os.path.exists(CONFIG_FILE):
            with open(CONFIG_FILE, "r") as f:
                cfg = json.load(f)
                default_cfg.update(cfg)
                return default_cfg
    except Exception as e:
        logging.warning(f"Failed to load server config: {e}")
    return default_cfg

SERVER_CONFIG = load_server_config()

def load_user_skins():
    try:
        if os.path.exists(SKINS_FILE):
            with open(SKINS_FILE, "r") as f:
                data = json.load(f)
                migrated = {}
                for token, skin in data.items():
                    if skin == "chair.png":
                        migrated[token] = "redpillow.png"
                    elif skin == "chair_but_yellow.png":
                        migrated[token] = "yellowpillow.png"
                    else:
                        migrated[token] = skin
                return migrated
    except Exception as e:
        logging.warning(f"Failed to load user skins: {e}")
    return {}

def save_user_skins(skins_data):
    try:
        with open(SKINS_FILE, "w") as f:
            json.dump(skins_data, f, indent=2)
    except Exception as e:
        logging.warning(f"Failed to save user skins: {e}")

USER_SKINS = load_user_skins()

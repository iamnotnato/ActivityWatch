from aw_core.config import load_config_toml

default_config = """
[server]
host = "localhost"
port = "5600"
storage = "peewee"
cors_origins = ""
api_key = ""

[server.custom_static]

[server-testing]
host = "localhost"
port = "5666"
storage = "peewee"
cors_origins = ""
api_key = ""

[server-testing.custom_static]
""".strip()

config = load_config_toml("aw-server", default_config)

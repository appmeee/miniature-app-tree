import os
import sys

import yaml


def configure(config, server_name, database_password):
    configured_name = config.get("server_name")
    if configured_name != server_name:
        raise SystemExit(
            f"homeserver.yaml was made for {configured_name}, but "
            f"NEXT_PUBLIC_MATRIX_SERVER_NAME is {server_name}. "
            "A Matrix server name cannot change after the first start."
        )
    config["database"] = {
        "name": "psycopg2",
        "args": {
            "user": "synapse",
            "password": database_password,
            "dbname": "synapse",
            "host": "synapse-db",
            "port": 5432,
            "cp_min": 5,
            "cp_max": 10,
        },
    }
    config["enable_registration"] = True
    config["enable_registration_without_verification"] = True
    return config


def main(path):
    with open(path, encoding="utf-8") as source:
        config = yaml.safe_load(source)
    configure(
        config,
        os.environ["SYNAPSE_SERVER_NAME"],
        os.environ["SYNAPSE_DB_PASSWORD"],
    )
    with open(path, "w", encoding="utf-8") as target:
        yaml.safe_dump(config, target, default_flow_style=False, sort_keys=False)
    print(f"Configured {path} for {config['server_name']}")


if __name__ == "__main__":
    main(sys.argv[1])

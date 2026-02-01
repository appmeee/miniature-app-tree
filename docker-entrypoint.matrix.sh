#!/bin/bash
set -e

# Generate homeserver.yaml if it doesn't exist
if [ ! -f /data/homeserver.yaml ]; then
    echo "Generating Synapse configuration..."
    python -m synapse.app.homeserver \
        --server-name "${SYNAPSE_SERVER_NAME:-localhost}" \
        --config-path /data/homeserver.yaml \
        --generate-config \
        --report-stats=no

    # Enable registration if secret is set
    if [ -n "$SYNAPSE_REGISTRATION_SECRET" ]; then
        echo "registration_shared_secret: \"$SYNAPSE_REGISTRATION_SECRET\"" >> /data/homeserver.yaml
    fi

    # Configure database if PostgreSQL is used
    if [ -n "$POSTGRES_HOST" ]; then
        cat >> /data/homeserver.yaml <<EOF

database:
  name: psycopg2
  args:
    user: ${POSTGRES_USER:-synapse}
    password: ${POSTGRES_PASSWORD}
    database: ${POSTGRES_DB:-synapse}
    host: ${POSTGRES_HOST}
    port: ${POSTGRES_PORT:-5432}
    cp_min: 5
    cp_max: 10
EOF
    fi
fi

# Include bridge registration files
if [ -d /data/bridges ] && [ "$(ls -A /data/bridges 2>/dev/null)" ]; then
    echo "Loading bridge registrations..."
    for reg in /data/bridges/*.yaml; do
        if [ -f "$reg" ]; then
            echo "  - $reg"
        fi
    done
fi

# Start Synapse
exec python -m synapse.app.homeserver \
    --config-path /data/homeserver.yaml \
    "$@"

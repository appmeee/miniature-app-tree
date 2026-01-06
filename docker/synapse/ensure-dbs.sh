#!/bin/sh
# Ensure all required databases exist for Matrix bridges

set -e

echo "Checking/creating databases..."

# List of databases needed by bridges
# Note: bridge configs use mautrix_* naming convention
DATABASES="synapse mautrix_whatsapp mautrix_discord mautrix_slack mautrix_telegram mautrix_signal mautrix_gmessages mautrix_gvoice mautrix_linkedin"

for db in $DATABASES; do
  echo "Checking database: $db"
  psql -tc "SELECT 1 FROM pg_database WHERE datname = '$db'" | grep -q 1 || \
    psql -c "CREATE DATABASE $db"
done

echo "All databases ready."

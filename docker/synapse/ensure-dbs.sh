#!/bin/sh
# Ensure all required databases exist for Matrix bridges

set -e

echo "Checking/creating databases..."

# List of databases needed by bridges
DATABASES="synapse whatsapp discord slack telegram signal"

for db in $DATABASES; do
  echo "Checking database: $db"
  psql -tc "SELECT 1 FROM pg_database WHERE datname = '$db'" | grep -q 1 || \
    psql -c "CREATE DATABASE $db"
done

echo "All databases ready."

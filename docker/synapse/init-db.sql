-- Initialize databases for Synapse and Matrix bridges
-- This script runs ONCE when PostgreSQL data directory is first initialized
-- Each bridge gets its own database for clean separation

-- Main Synapse database
CREATE DATABASE synapse
    ENCODING 'UTF8'
    LC_COLLATE 'C'
    LC_CTYPE 'C'
    TEMPLATE template0;

-- Bridge databases
CREATE DATABASE mautrix_whatsapp;
CREATE DATABASE mautrix_discord;
CREATE DATABASE mautrix_slack;
CREATE DATABASE mautrix_signal;
CREATE DATABASE mautrix_telegram;

-- Grant full access to synapse user
GRANT ALL PRIVILEGES ON DATABASE synapse TO synapse;
GRANT ALL PRIVILEGES ON DATABASE mautrix_whatsapp TO synapse;
GRANT ALL PRIVILEGES ON DATABASE mautrix_discord TO synapse;
GRANT ALL PRIVILEGES ON DATABASE mautrix_slack TO synapse;
GRANT ALL PRIVILEGES ON DATABASE mautrix_signal TO synapse;
GRANT ALL PRIVILEGES ON DATABASE mautrix_telegram TO synapse;

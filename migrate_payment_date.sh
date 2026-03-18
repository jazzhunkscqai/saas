#!/bin/bash

# Database connection details
PGUSER="postgres"
PGPASSWORD="postgres"
PGHOST="localhost"

# Get all tenant database names (adjust pattern as needed)
TENANT_DBS=$(psql -U $PGUSER -h $PGHOST -d coaching_saas -t -c "SELECT datname FROM pg_database WHERE datname LIKE 'tenant_%';")

for DB in $TENANT_DBS; do
  DB=$(echo $DB | xargs) # trim whitespace
  if [ -n "$DB" ]; then
    echo "Migrating $DB..."
    psql -U $PGUSER -h $PGHOST -d $DB -c 'ALTER TABLE fee_payments ADD COLUMN "paymentDate" date;'
    psql -U $PGUSER -h $PGHOST -d $DB -c 'UPDATE fee_payments SET "paymentDate" = "createdAt" WHERE "paymentDate" IS NULL;'
    psql -U $PGUSER -h $PGHOST -d $DB -c 'ALTER TABLE fee_payments ALTER COLUMN "paymentDate" SET NOT NULL;'
  fi

done

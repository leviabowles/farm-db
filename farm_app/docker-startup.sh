#!/bin/bash
# Django startup script that waits for MySQL and skips migration checks

# Wait for MySQL to be ready
echo "Waiting for MySQL database..."
until python3 manage.py showmigrations --list > /dev/null 2>&1; do
    sleep 2
done

echo "Database is ready. Starting Django server..."
# Run Django with migration checks disabled
python3 manage.py runserver 0.0.0.0:8000

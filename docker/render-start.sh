#!/bin/sh
# Démarrage de la démo en ligne (Render, offre gratuite) : MariaDB locale,
# migrations, données de démonstration, compte visiteur, puis API + site.
set -eu

PORT="${PORT:-10000}"
DB_DIR=/tmp/mariadb
DB_SOCKET=/tmp/mariadb.sock
DB_NAME=jobaggregator
DB_USER=jobaggregator
DB_PASSWORD="$(openssl rand -hex 16)"

# 1. Base MariaDB locale, neuve à chaque démarrage.
rm -rf "$DB_DIR"
mkdir -p "$DB_DIR"
chown -R mysql:mysql "$DB_DIR"
mariadb-install-db --user=mysql --datadir="$DB_DIR" --skip-test-db >/dev/null
mariadbd --user=mysql --datadir="$DB_DIR" --socket="$DB_SOCKET" \
  --pid-file=/tmp/mariadb.pid \
  --bind-address=127.0.0.1 --port=3306 --skip-name-resolve \
  --innodb-buffer-pool-size=32M --performance-schema=OFF \
  --max-connections=40 --key-buffer-size=8M >/tmp/mariadb.log 2>&1 &

for _ in $(seq 1 60); do
  mariadb-admin --socket="$DB_SOCKET" ping >/dev/null 2>&1 && break
  sleep 1
done
if ! mariadb-admin --socket="$DB_SOCKET" ping >/dev/null 2>&1; then
  echo "MariaDB n'a pas démarré :" >&2
  tail -n 20 /tmp/mariadb.log >&2
  exit 1
fi

mariadb --socket="$DB_SOCKET" -uroot <<SQL
CREATE DATABASE $DB_NAME CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASSWORD';
CREATE USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON $DB_NAME.* TO '$DB_USER'@'127.0.0.1';
GRANT ALL PRIVILEGES ON $DB_NAME.* TO '$DB_USER'@'localhost';
FLUSH PRIVILEGES;
SQL

# 2. Configuration de l'API.
export DATABASE_URL="mysql://$DB_USER:$DB_PASSWORD@127.0.0.1:3306/$DB_NAME"
export FRONTEND_ORIGIN="${FRONTEND_ORIGIN:-${RENDER_EXTERNAL_URL:-http://localhost:$PORT}}"
export COOKIE_SECURE="${COOKIE_SECURE:-true}"
export TRUST_PROXY="${TRUST_PROXY:-1}"
export JWT_SECRET="${JWT_SECRET:-$(openssl rand -hex 32)}"
# Mot de passe aléatoire : les comptes du seed (admin compris) restent inaccessibles au public.
export SEED_USER_PASSWORD="${SEED_USER_PASSWORD:-$(openssl rand -hex 16)Aa1!}"

# 3. Tables et données de démonstration.
npx prisma migrate deploy
npm run db:seed

# 4. Une fois l'API prête : compte visiteur public, puis vraies offres Arbeitnow
#    (source gratuite sans clé, 2 pages au maximum) en arrière-plan.
(
  for _ in $(seq 1 60); do
    curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1 && break
    sleep 1
  done
  curl -fsS -X POST "http://127.0.0.1:$PORT/api/auth/register" \
    -H "Content-Type: application/json" \
    -d '{"email":"visiteur@example.com","name":"Visiteur","password":"Visiteur-Demo-2026!"}' \
    >/dev/null 2>&1 && echo "Compte visiteur créé" || echo "Compte visiteur non créé"
  npm run --silent collect:sources -- --once --source=arbeitnow --max-pages=2 \
    >/tmp/collect.log 2>&1 && echo "Offres Arbeitnow importées" || echo "Collecte Arbeitnow impossible (voir /tmp/collect.log)"
) &

exec node dist/server.js

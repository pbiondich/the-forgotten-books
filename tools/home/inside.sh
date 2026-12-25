#!/bin/sh
# Runs inside the container, on the first install and on every update. Saved games in /srv/landor/saves are never replaced.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
if ! command -v nginx >/dev/null || ! command -v openssl >/dev/null; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq --no-install-recommends nginx openssl >/dev/null
fi
mkdir -p /srv/landor/saves /srv/landor/tmp
rm -rf /srv/landor/web.new /srv/landor/web.old
cp -r "$here/web" /srv/landor/web.new
if [ -d /srv/landor/web ]; then mv /srv/landor/web /srv/landor/web.old; fi
mv /srv/landor/web.new /srv/landor/web
rm -rf /srv/landor/web.old
if [ -d "$here/saves" ]; then
  for f in "$here"/saves/*.json; do
    [ -e "$f" ] || continue
    to=/srv/landor/saves/$(basename "$f")
    if [ ! -e "$to" ]; then cp "$f" "$to"; fi
  done
fi
chown -R www-data:www-data /srv/landor/saves /srv/landor/tmp
chmod -R a+rX /srv/landor/web
if [ ! -e /etc/ssl/landor.crt ]; then
  openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj "/CN=landor" -addext "subjectAltName=DNS:landor,DNS:landor.local" \
    -keyout /etc/ssl/landor.key -out /etc/ssl/landor.crt 2>/dev/null
  chmod 600 /etc/ssl/landor.key
fi
cp "$here/nginx.conf" /etc/nginx/sites-available/landor
rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/landor /etc/nginx/sites-enabled/landor
nginx -t -q
systemctl enable -q nginx
systemctl restart nginx

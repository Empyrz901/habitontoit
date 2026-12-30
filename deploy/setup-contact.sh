#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
branch=$(git branch --show-current)
case "$branch" in
  main) private="$HOME/.habitontoit-preview" ;;
  production) private="$HOME/.habitontoit" ;;
  *) exit 1 ;;
esac
mkdir -p "$private/limits"
composer --working-dir="$private" require 'phpmailer/phpmailer:^6.10 || ^7.0' --no-interaction --no-scripts --no-plugins

case "${1:-}" in
  --local)
    host=local
    username=wordpress@habitontoit.fr
    password=$(php -r 'echo bin2hex(random_bytes(32));')
    ;;
  "")
    read -rp 'Serveur SMTP o2switch (SSL, 465) : ' host
    read -rp 'Adresse de la boîte SMTP : ' username
    read -rsp 'Mot de passe SMTP : ' password
    echo
    ;;
  *) exit 1 ;;
esac
read -rp 'Destinataire actuel Habitontoit : ' recipient
copy=''
if [[ "$branch" == main ]]; then
  read -rp 'Copie cachée de préproduction : ' copy
fi
printf '%s\n' "$host" "$username" "$password" "$recipient" "$copy" |
  php deploy/setup-contact.php "$private"
unset password
rm -f "$private/published"
/bin/bash deploy/o2switch.sh

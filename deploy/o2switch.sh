#!/bin/bash
# Un clone cPanel par branche, hors de la racine web.
# Cron : /bin/bash "$HOME/repositories/habitontoit-preview/deploy/o2switch.sh" --update
# Cron : /bin/bash "$HOME/repositories/habitontoit/deploy/o2switch.sh" --update
set -euo pipefail
umask 077
export PATH="/usr/local/cpanel/3rdparty/bin:/usr/local/bin:/usr/bin:/bin"
export GIT_TERMINAL_PROMPT=0

cd "$(dirname "$0")/.."
branch=$(git branch --show-current)
case "$branch" in
  main)
    root="$HOME/preview.habitontoit.fr"
    state="$HOME/.habitontoit-preview"
    [[ ! -e "$root/wp-content" && ! -e "$root/index.php" ]] || {
      echo "Prévisualisation interrompue : installation PHP détectée" >&2
      exit 1
    }
    ;;
  production)
    root="$HOME/public_html"
    state="$HOME/.habitontoit"
    [[ -f "$root/index.php" && -d "$root/wp-content" ]] || {
      echo "Racine WordPress introuvable : $root" >&2
      exit 1
    }
    ;;
  *)
    echo "Branche non déployable : $branch" >&2
    exit 1
    ;;
esac
[[ -d "$root" && ! -L "$root" && ! "$root" -ef "$PWD" ]] || {
  echo "Racine web absente ou non isolée : $root" >&2
  exit 1
}
mkdir -p "$state"
exec 9>"$state/deploy.lock"
flock -n 9 || { status=$?; [[ $status == 1 ]] && exit 0; exit "$status"; }

# cPanel publie le commit sélectionné. Seule la tâche planifiée interroge GitHub.
if [[ ${1:-} == --update ]]; then
  changes=$(git status --porcelain)
  [[ -z "$changes" ]] || { echo "Dépôt modifié sur le serveur" >&2; exit 1; }
  previous=$(git rev-parse HEAD)
  git pull --quiet --ff-only --no-tags origin "$branch"
  # Charger la nouvelle liste de fichiers dès le premier passage de la tâche.
  if ! git diff --quiet "$previous" HEAD -- deploy/o2switch.sh; then
    exec 9>&-
    exec /bin/bash deploy/o2switch.sh
  fi
fi
revision=$(git rev-parse --verify 'HEAD^{commit}')
template="$state/contact.html"
if [[ "$branch" == main ]]; then
  template="$root/contact/index.html"
fi
# Un ancien script a pu marquer la révision publiée sans copier le formulaire.
if [[ -f "$state/published" && $(cat "$state/published") == "$revision" &&
      -s "$template" && -s "$root/contact.js" && -s "$root/contact.css" ]]; then
  exit 0
fi

stage=$(mktemp -d "$state/stage.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
git ls-tree -rz "$revision" > "$stage/manifest"
files=()
while IFS= read -r -d '' entry; do
  file=${entry#*$'\t'}
  case "$file" in
    contact/index.html|contact.js|contact.css) ;;
    index.html|site.js|style.css|manrope.woff2|manrope-license.txt|robots.txt|sitemap-habitontoit.xml|llms.txt|apple-touch-icon.png|favicon.png|soleil.jpg|[1-8].jpg) ;;
    *) [[ "$file" =~ ^images/[a-zA-Z0-9_-]+\.(webp|jpg|png|avif)$ ]] || continue ;;
  esac
  [[ "$entry" == "100644 blob "* && ! -L "$root/$file" ]] || {
    echo "Fichier inhabituel : $file" >&2
    exit 1
  }
  mkdir -p "$stage/$(dirname "$file")"
  git cat-file blob "$revision:$file" > "$stage/$file"
  chmod 644 "$stage/$file"
  if [[ "$file" != index.html ]]; then
    files+=("$file")
  fi
done < "$stage/manifest"

for file in index.html style.css site.js manrope.woff2 contact/index.html contact.js contact.css; do
  [[ -s "$stage/$file" ]] || { echo "Fichier indispensable absent : $file" >&2; exit 1; }
done
if [[ "$branch" == main ]]; then
  [[ ! -L "$root/.htaccess" ]] || exit 1
  if [[ ! -f "$root/.htaccess" ]] || ! grep -q '# Habitontoit preview HTTPS' "$root/.htaccess"; then
    cat > "$stage/.htaccess" <<'APACHE'
# Habitontoit preview HTTPS
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteCond %{HTTPS} !=on
RewriteCond %{HTTP:X-Forwarded-Proto} !^https$ [NC]
RewriteRule ^ https://preview.habitontoit.fr%{REQUEST_URI} [R=308,L,NE]
</IfModule>
# End Habitontoit preview HTTPS

APACHE
    if [[ -f "$root/.htaccess" ]]; then
      cat "$root/.htaccess" >> "$stage/.htaccess"
    fi
    chmod 644 "$stage/.htaccess"
    files=(.htaccess "${files[@]}")
  fi
  [[ ! -L "$root/contact" ]] || { echo "Dossier contact lié" >&2; exit 1; }
  if [[ ! -d "$root/contact" ]]; then
    (umask 022; mkdir "$root/contact")
  fi
  sed -i 's|action="https://www.habitontoit.fr/contact/"|action="./send.php"|' "$stage/contact/index.html"
  # Activer le SMTP uniquement après la configuration privée de la préproduction.
  if [[ -s "$state/smtp.json" && -s "$state/vendor/autoload.php" ]]; then
    [[ ! -L "$root/contact/send.php" ]] || exit 1
    git cat-file blob "$revision:deploy/contact-preview.php" > "$stage/contact/send.php"
    chmod 644 "$stage/contact/send.php"
    files=(contact/send.php "${files[@]}")
    sed -i 's/id="request" action=/id="request" data-endpoint=".\/send.php" action=/' "$stage/contact/index.html"
    grep -q 'data-endpoint="./send.php"' "$stage/contact/index.html"
  fi
  # Garder la prévisualisation accessible aux robots pour qu'ils lisent le noindex.
  sed -i '/<meta name="robots"/d; /<head>/a\<meta name="robots" content="noindex,follow">' "$stage/index.html"
  grep -q 'name="robots" content="noindex,follow"' "$stage/index.html"
  printf 'User-agent: *\nAllow: /\n' > "$stage/robots.txt"
fi
[[ ! -L "$root/images" ]] || { echo "Dossier images lié : publication interrompue" >&2; exit 1; }
if [[ ! -d "$root/images" && -d "$stage/images" ]]; then
  (umask 022; mkdir "$root/images")
fi

# Préserver les fichiers remplacés en dehors de public_html. Publier l'accueil en dernier.
backup="$state/backup-$revision"
if [[ "$branch" == production && -f "$template" ]] && ! cmp -s "$stage/contact/index.html" "$template"; then
  mkdir -p "$backup/contact"
  cp -pn "$template" "$backup/contact/index.html"
fi
for file in "${files[@]}" index.html; do
  # WordPress garde la route /contact/ et son formulaire Kadence en production.
  # Son extension lit le modèle privé, sans créer de dossier public_html/contact.
  if [[ "$branch" == production && "$file" == contact/index.html ]]; then
    mv -T "$stage/$file" "$state/contact.html"
    continue
  fi
  if [[ -f "$root/$file" ]]; then
    cmp -s "$stage/$file" "$root/$file" && continue
    mkdir -p "$backup/$(dirname "$file")"
    cp -pn "$root/$file" "$backup/$file"
  fi
  mv -T "$stage/$file" "$root/$file"
done
printf '%s\n' "$revision" > "$stage/published"
mv -T "$stage/published" "$state/published"

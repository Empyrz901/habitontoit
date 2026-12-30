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
contactReady=false
if [[ -s "$state/smtp.json" && -s "$state/vendor/autoload.php" && -d "$state/limits" ]]; then
  contactReady=true
elif [[ "$branch" == main || -e "$root/contact/index.html" ]]; then
  echo "Configuration contact absente : publication interrompue" >&2
  exit 1
fi
if [[ -f "$state/published" && $(cat "$state/published") == "$revision" && -s "$root/contact.css" ]]; then
  if [[ "$contactReady" == false ]]; then
    exit 0
  fi
  if [[ -s "$root/contact/index.html" && -s "$root/contact/form.js" && -s "$root/contact/send.php" ]]; then
    exit 0
  fi
fi

stage=$(mktemp -d "$state/stage.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
git ls-tree -rz "$revision" > "$stage/manifest"
files=()
while IFS= read -r -d '' entry; do
  file=${entry#*$'\t'}
  case "$file" in
    contact.css) ;;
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

for file in index.html style.css site.js manrope.woff2 contact.css; do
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
if [[ "$contactReady" == true ]]; then
  [[ ! -L "$root/contact" ]] || exit 1
  mkdir -m 755 "$stage/contact"
  git cat-file blob "$revision:contact/index.html" > "$stage/contact/index.html"
  git cat-file blob "$revision:contact.js" > "$stage/contact/form.js"
  git cat-file blob "$revision:deploy/contact.php" > "$stage/contact/send.php"
  if [[ "$branch" == main ]]; then
    sed -i 's/max-image-preview:large/noindex,follow/' "$stage/contact/index.html"
    grep -q 'name="robots" content="noindex,follow"' "$stage/contact/index.html"
  fi
  php -l "$stage/contact/send.php" >/dev/null
  for target in send.php form.js index.html; do
    [[ -s "$stage/contact/$target" && ! -L "$root/contact/$target" ]] || exit 1
    chmod 644 "$stage/contact/$target"
  done
  # Publier le dossier complet en une seule fois lors de la sortie de WordPress.
  if [[ ! -e "$root/contact" ]]; then
    mv -T "$stage/contact" "$root/contact"
  else
    [[ -d "$root/contact" ]] || exit 1
    files=(contact/send.php contact/form.js "${files[@]}" contact/index.html)
  fi
fi
for file in "${files[@]}" index.html; do
  if [[ -f "$root/$file" ]]; then
    cmp -s "$stage/$file" "$root/$file" && continue
    mkdir -p "$backup/$(dirname "$file")"
    cp -pn "$root/$file" "$backup/$file"
  fi
  mv -T "$stage/$file" "$root/$file"
done
printf '%s\n' "$revision" > "$stage/published"
mv -T "$stage/published" "$state/published"

#!/bin/bash
# cPanel : cloner la branche production dans ~/repositories/habitontoit.
# Cron (*/5 * * * *) : /bin/bash "$HOME/repositories/habitontoit/deploy/o2switch.sh" --update
set -euo pipefail
umask 077
export PATH="/usr/local/cpanel/3rdparty/bin:/usr/local/bin:/usr/bin:/bin"
export GIT_TERMINAL_PROMPT=0

cd "$(dirname "$0")/.."
[[ $(git branch --show-current) == production ]] || {
  echo "Publication réservée à la branche production" >&2
  exit 1
}
root="$HOME/public_html"
state="$HOME/.habitontoit"
[[ -d "$root" && -f "$root/index.php" && -d "$root/wp-content" ]] || {
  echo "Racine WordPress introuvable : $root" >&2
  exit 1
}
mkdir -p "$state"
exec 9>"$state/deploy.lock"
flock -n 9 || { status=$?; [[ $status == 1 ]] && exit 0; exit "$status"; }

# cPanel publie le commit sélectionné. Seule la tâche planifiée interroge GitHub.
if [[ ${1:-} == --update ]]; then
  changes=$(git status --porcelain)
  [[ -z "$changes" ]] || { echo "Dépôt modifié sur le serveur" >&2; exit 1; }
  git pull --quiet --ff-only --no-tags origin production
fi
revision=$(git rev-parse --verify 'HEAD^{commit}')
if [[ -f "$state/published" && $(cat "$state/published") == "$revision" ]]; then
  exit 0
fi

stage=$(mktemp -d "$state/stage.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
git ls-tree -rz "$revision" > "$stage/manifest"
files=()
while IFS= read -r -d '' entry; do
  file=${entry#*$'\t'}
  case "$file" in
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

for file in index.html style.css site.js manrope.woff2; do
  [[ -s "$stage/$file" ]] || { echo "Fichier indispensable absent : $file" >&2; exit 1; }
done
[[ ! -L "$root/images" ]] || { echo "Dossier images lié : publication interrompue" >&2; exit 1; }
if [[ ! -d "$root/images" && -d "$stage/images" ]]; then
  (umask 022; mkdir "$root/images")
fi

# Préserver les fichiers remplacés en dehors de public_html. Publier l'accueil en dernier.
backup="$state/backup-$revision"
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

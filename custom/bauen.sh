#!/bin/bash
# Baut nexterm-custom (offizielles Nexterm + eigene Änderungen) auf einem Docker-Host.
#
# Aufruf:  custom/bauen.sh [TAG]      ohne TAG: neueste Nexterm-Version auf GitHub
#
# Ist TAG neuer als custom/BASIS, werden die eigenen Commits per Git-Rebase auf
# die neue Version übertragen. Gibt es dabei Konflikte, bricht das Skript ab,
# ohne etwas zu bauen oder zu ändern. Danach den Nexterm-Container neu starten.
#
# Einstellungen stehen in custom/bauen.conf (nicht im Repo, Vorlage: bauen.conf.beispiel).
set -euo pipefail
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
[ -f custom/bauen.conf ] || { echo "!! custom/bauen.conf fehlt – Vorlage: custom/bauen.conf.beispiel" >&2; exit 1; }
# shellcheck source=/dev/null
. custom/bauen.conf
HOST="${BUILD_HOST:?BUILD_HOST in custom/bauen.conf setzen}"
# Befehle auf dem Docker-Host ausführen: per SSH oder – bei BUILD_HOST=lokal – auf diesem Rechner
auf_host() {
    if [ "$HOST" = lokal ]; then bash -c "$1"; else auf_host "$1"; fi
}
ZIEL="${BUILD_DIR:-/opt/nexterm-custom}"
GHCR_PUSH="${GHCR_PUSH:-1}"

[ "$(git branch --show-current)" = custom ] || { echo "!! Bitte auf Branch custom wechseln" >&2; exit 1; }
git diff --quiet && git diff --cached --quiet || { echo "!! Ungespeicherte Änderungen – erst committen" >&2; exit 1; }

git fetch -q upstream --tags
BASIS=$(cat custom/BASIS)
TAG="${1:-$(gh api repos/gnmyt/Nexterm/releases/latest --jq .tag_name)}"
DTAG="${TAG#v}"   # Docker-Tags ohne führendes v

if [ "$TAG" != "$BASIS" ]; then
    echo "== Übertrage eigenen Änderungen von $BASIS auf $TAG"
    git branch -f "custom-vor-$TAG" HEAD
    # README.md ist durch die eigene Beschreibung ersetzt: Änderungen des Originals daran werden verworfen,
    # damit sie den Rebase nicht aufhalten. Jeder andere Konflikt bricht ab.
    ok=1
    git rebase -q --onto "$TAG" "$BASIS" custom || ok=0
    while [ $ok = 0 ] && [ -d "$(git rev-parse --git-path rebase-merge)" ]; do
        [ "$(git diff --name-only --diff-filter=U)" = README.md ] || break
        git checkout -q --theirs README.md && git add README.md
        GIT_EDITOR=true git rebase --continue >/dev/null 2>&1 && ok=1
    done
    if [ $ok = 0 ]; then
        git rebase --abort
        echo "!! Konflikte beim Übertragen auf $TAG – nichts gebaut, Stand unverändert." >&2
        echo "   (Sicherung des alten Stands: Branch custom-vor-$TAG)" >&2
        exit 1
    fi
    echo "$TAG" > custom/BASIS
    git commit -q -m "Basis: Nexterm $TAG" custom/BASIS
fi

REV=$(git rev-parse --short HEAD)
CVER=$(cat custom/VERSION)
echo "== Baue nexterm-custom V$CVER ($DTAG-$REV)"
auf_host "mkdir -p $ZIEL/bau-$DTAG-$REV"
git archive --format=tar HEAD Dockerfile.custom client server engine/webview engine/cmake \
        vendor/guacamole-client/guacamole-common-js \
    | auf_host "cd $ZIEL/bau-$DTAG-$REV && tar xf -"

auf_host "cd $ZIEL/bau-$DTAG-$REV && docker pull -q nexterm/aio:$DTAG >/dev/null && \
    ALP=\$(docker run --rm --entrypoint cat nexterm/aio:$DTAG /etc/alpine-release | cut -d. -f1,2) && \
    nice -n 10 docker build -q -f Dockerfile.custom --build-arg BASE_IMAGE=nexterm/aio:$DTAG \
        --build-arg ALPINE_VERSION=\$ALP --build-arg CUSTOM_VERSION=$CVER --build-arg CUSTOM_REV=$REV --build-arg NEXTERM_BASE=$TAG -t nexterm-custom:$DTAG-$REV -t nexterm-custom:latest . \
        > $ZIEL/build-$DTAG-$REV.log 2>&1 || { tail -30 $ZIEL/build-$DTAG-$REV.log; exit 1; }"

# alte Images auf dem Docker-Host aufräumen: nur die neue und die vorherige Version bleiben
# (lokal und als ghcr-Tag), dazu wird der Bau-Zwischenspeicher auf 1,5 GB begrenzt
auf_host "for repo in nexterm-custom \$(docker images --format '{{.Repository}}' | grep '/nexterm-custom\$' | sort -u); do \
      docker images \$repo --format '{{.CreatedAt}}|{{.Repository}}:{{.Tag}}' | grep -v ':latest\$' | sort -r | tail -n +3 | cut -d'|' -f2 | xargs -r docker rmi >/dev/null 2>&1; \
    done; docker image prune -f >/dev/null; docker builder prune -f --keep-storage 1.5GB >/dev/null" || true

# alte Bau-Ordner und Logs auf dem Docker-Host aufräumen (die letzten 3 bleiben)
auf_host "cd $ZIEL && ls -dt bau-* 2>/dev/null | tail -n +4 | xargs -r rm -r; ls -t build-*.log 2>/dev/null | tail -n +4 | xargs -r rm -f"

# Fertiges Image zusätzlich in die GitHub Container Registry laden (abschaltbar mit GHCR_PUSH=0).
# Der Zugangsschlüssel geht nur über die SSH-Verbindung und wird danach wieder entfernt.
GH_USER=$(gh api user --jq .login)
# eigenes Repo ausdrücklich angeben (sonst nimmt gh evtl. das Original "upstream")
REPO_SLUG=$(git remote get-url origin | sed -E 's#^https://github.com/##; s#\.git$##')
IMG="ghcr.io/$GH_USER/nexterm-custom"
[ "$GHCR_PUSH" = 1 ] && gh auth token | auf_host "docker login ghcr.io -u $GH_USER --password-stdin >/dev/null 2>&1 && \
    docker tag nexterm-custom:$DTAG-$REV $IMG:$DTAG-$REV && docker tag nexterm-custom:$DTAG-$REV $IMG:latest && \
    docker push -q $IMG:$DTAG-$REV >/dev/null && docker push -q $IMG:latest >/dev/null; rc=\$?; \
    docker logout ghcr.io >/dev/null 2>&1; exit \$rc" && echo "== hochgeladen: $IMG:$DTAG-$REV und :latest"

# An jedes Push-Ziel von origin einzeln (z. B. GitHub + eigener Spiegel). Überschrieben wird nur ein Stand, der
# dem letzten bekannten GitHub-Stand entspricht oder älter ist – unabhängige Änderungen dort brechen ab.
LEASE=$(git rev-parse -q --verify refs/remotes/origin/custom || true)
for url in $(git remote get-url --push --all origin); do
    cur=$(git ls-remote "$url" refs/heads/custom | cut -f1)
    if [ -n "$cur" ] && [ "$cur" != "$LEASE" ] && ! git merge-base --is-ancestor "$cur" "${LEASE:-HEAD}" 2>/dev/null; then
        echo "!! $url: Branch custom wurde dort unabhängig geändert – nicht überschrieben" >&2; exit 1
    fi
    git push -q --force-with-lease="custom:$cur" "$url" custom
done
# Tag beginnt mit der eigenen Version, damit GitHub die Releases richtig sortiert (neueste oben)
git tag -f "v$CVER-$REV" >/dev/null && git push -q -f origin "v$CVER-$REV"

# GitHub-Release mit Changelog zu diesem Bau anlegen (bzw. aktualisieren)
NOTES=$(mktemp)
{
    echo "**nexterm-custom V$CVER** · Basis: offizielles Nexterm **$TAG** · Stand \`$REV\`"
    echo
    echo '```bash'
    echo "docker pull $IMG:$DTAG-$REV"
    echo '```'
    echo
    echo "In der Compose-Datei: \`image: $IMG:latest\`"
    echo
    tail -n +2 custom/CHANGELOG.md
} > "$NOTES"
if gh release view -R "$REPO_SLUG" "v$CVER-$REV" >/dev/null 2>&1; then
    gh release edit -R "$REPO_SLUG" "v$CVER-$REV" --title "nexterm-custom V$CVER (Nexterm $DTAG, $REV)" --notes-file "$NOTES" --latest >/dev/null
else
    gh release create -R "$REPO_SLUG" "v$CVER-$REV" --verify-tag --title "nexterm-custom V$CVER (Nexterm $DTAG, $REV)" --notes-file "$NOTES" --latest >/dev/null
fi
rm -f "$NOTES"
echo "== Release angelegt: v$CVER-$REV"
echo "== fertig: nexterm-custom:$DTAG-$REV (auch :latest) auf $HOST, Stand auf GitHub gesichert"
echo "   Jetzt den Nexterm-Container neu starten bzw. den Stack neu deployen."

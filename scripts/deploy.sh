#!/usr/bin/env bash
#
# Deploys SkillsMap Studio on a TrueNAS server, first as a test version and then as the public one.
#
#   scripts/deploy.sh test [branch]    get the branch (main) from GitHub, build it and start the test app
#   scripts/deploy.sh public           make the image that the test app runs public, without building again
#   scripts/deploy.sh rollback test    go back to the previous image, for test or public
#   scripts/deploy.sh rollback public
#   scripts/deploy.sh status           show which commit each image and container has
#
# Option: --no-cache with `test` builds everything again.
#
# Images: skillsmapstudio:test and skillsmapstudio:latest, each with a -previous one to go back to.
# Apps:   skillsmap-studio-test and skillsmap-studio. The container needs the same name as the app.

set -euo pipefail

readonly revision_label='org.opencontainers.image.revision'
readonly image_name='skillsmapstudio'
readonly public_app='skillsmap-studio'

log() { printf '\n==> %s\n' "$*"; }
warn() { printf '\n!!  %s\n' "$*" >&2; }
fail() {
  printf '\ndeploy: %s\n' "$*" >&2
  exit 1
}

# Commit messages are shown in the terminal, so control characters must not reach it.
printable() { LC_ALL=C tr -d '\000-\010\013-\037\177'; }

# The comment at the top is the help text.
print_usage() { awk 'NR > 2 && /^#/ { sub(/^# ?/, ""); print; next } NR > 2 { exit }' "$0"; }

tag_of() { if [ "$1" = public ]; then echo "$image_name:latest"; else echo "$image_name:test"; fi; }
app_of() { if [ "$1" = public ]; then echo "$public_app"; else echo "$public_app-test"; fi; }

image_id() { docker image inspect --format '{{.Id}}' "$1" 2>/dev/null || true; }
container_image() { docker container inspect --format '{{.Image}}' "$1" 2>/dev/null || true; }

describe_image() {
  local revision
  revision=$(docker image inspect --format "{{index .Config.Labels \"$revision_label\"}}" "$1" 2>/dev/null || true)
  if [ -z "$revision" ]; then
    echo 'unknown version'
  else
    { git log -1 --format='%h %s' "$revision" 2>/dev/null || echo "$revision"; } | printable
  fi
}

container_health() { docker container inspect --format '{{.State.Health.Status}}' "$1" 2>/dev/null || true; }

# An old container answers just as well, so look at the image it runs and not only at its health.
runs_well() {
  local app tag
  app=$(app_of "$1")
  tag=$(tag_of "$1")
  [ -n "$(image_id "$tag")" ] && [ "$(container_image "$app")" = "$(image_id "$tag")" ] &&
    [ "$(container_health "$app")" = healthy ]
}

# Points the tag of test or public to an image. The old image is only worth going back to when it
# runs well now; after a bad version, -previous keeps the last good one.
move_tag() {
  local target=$1 new=$2 tag
  tag=$(tag_of "$target")
  [ "$(image_id "$tag")" != "$new" ] || return 0
  if runs_well "$target"; then docker tag "$tag" "$tag-previous"; fi
  docker tag "$new" "$tag"
}

# Only main reaches the folder of this script, which often runs as root. Another branch is only built,
# so testing it does not give it control over the server. Fast-forward never discards local work.
update_checkout() {
  local branch=$1
  log "Getting $branch from GitHub"
  git fetch --prune --quiet origin
  git rev-parse --verify --quiet "refs/remotes/origin/$branch" >/dev/null ||
    fail "GitHub has no branch $branch"
  git merge --ff-only --quiet refs/remotes/origin/main ||
    fail "$PWD has local changes or commits that are not on GitHub. Remove them first; nothing was changed."
  git log -1 --format='%h %s (%cr)' "refs/remotes/origin/$branch" | printable
}

app_exists() {
  python3 -I -c '
import json, sys
sys.exit(sys.argv[1] not in [app["name"] for app in json.load(sys.stdin)])' "$1" <<<"$apps"
}

# `docker restart` would keep the old image. This is the call behind the button in TrueNAS, and it
# makes a new container. -j waits until it is done.
restart_app() {
  local target=$1 app tag
  app=$(app_of "$target")
  tag=$(tag_of "$target")

  if ! app_exists "$app"; then
    warn "The image $tag is ready, but TrueNAS has no app $app yet. Create it, see docs/installatie.md."
    return 0
  fi

  log "Starting $app again"
  midclt call -j app.redeploy "$app" >/dev/null ||
    fail "TrueNAS could not start $app. Look at the app in TrueNAS, or go back with: $0 rollback $target"

  for _ in $(seq 1 30); do
    if runs_well "$target"; then
      log "$app runs $(describe_image "$tag")"
      if [ "$target" = test ]; then log "Is the test version good? Make it public with: $0 public"; fi
      return 0
    fi
    sleep 2
  done
  [ -n "$(container_image "$app")" ] ||
    fail "there is no container $app. Its container_name in TrueNAS must be the same as the name of the app."
  [ "$(container_image "$app")" = "$(image_id "$tag")" ] || fail "$app still runs another image than $tag"
  fail "$app is $(container_health "$app"). Look at: docker logs $app
Go back with: $0 rollback $target"
}

source_directory=''
# shellcheck disable=SC2329 # the trap in deploy_test calls it
remove_source() {
  git worktree remove --force "$source_directory/source" 2>/dev/null || true
  rm -rf "$source_directory"
  git worktree prune
}

deploy_test() {
  local branch=$1 no_cache=$2 tag build revision
  tag=$(tag_of test)
  build="$image_name:build"
  update_checkout "$branch"
  revision=$(git rev-parse "refs/remotes/origin/$branch")

  # A separate copy of exactly this commit, so nothing that only exists here gets into the image.
  source_directory=$(mktemp -d)
  trap remove_source EXIT
  git worktree add --quiet --detach "$source_directory/source" "$revision"

  docker buildx version >/dev/null 2>&1 || fail 'Docker needs the buildx plugin to build this image'
  # Under a tag of its own, so that a failed build changes nothing. The attestations hold the time of
  # the build, which would make every image look new.
  log "Building $tag"
  # shellcheck disable=SC2086 # empty or one option
  BUILDX_NO_DEFAULT_ATTESTATIONS=1 docker build $no_cache --label "$revision_label=$revision" --tag "$build" "$source_directory/source"
  move_tag test "$(image_id "$build")"
  docker image rm "$build" >/dev/null

  restart_app test
}

deploy_public() {
  runs_well test ||
    fail "$(app_of test) does not run $(tag_of test), or is not healthy. Only a test version that works can become public."
  log "Making public: $(describe_image "$(tag_of test)")"
  move_tag public "$(image_id "$(tag_of test)")"
  restart_app public
}

roll_back() {
  local target=$1 tag previous
  tag=$(tag_of "$target")
  previous=$(image_id "$tag-previous")
  [ -n "$previous" ] || fail "there is no previous image of $target"
  log "Going back to: $(describe_image "$tag-previous")"
  move_tag "$target" "$previous"
  restart_app "$target"
}

show_status() {
  local target tag app running
  for target in test public; do
    tag=$(tag_of "$target")
    app=$(app_of "$target")
    running=$(container_image "$app")
    log "$target"
    if [ -n "$(image_id "$tag")" ]; then echo "image:     $(describe_image "$tag")"; else echo 'image:     none'; fi
    if [ -n "$running" ]; then echo "container: $(describe_image "$running")"; else echo 'container: none'; fi
    if [ -n "$(image_id "$tag-previous")" ]; then echo "previous:  $(describe_image "$tag-previous")"; fi
  done
}

main() {
  local command=${1:-} target branch='' no_cache=''
  [ $# -eq 0 ] || shift

  case $command in
    '' | help | -h | --help)
      print_usage
      return 0
      ;;
    test)
      while [ $# -gt 0 ]; do
        case $1 in
          --no-cache) no_cache=--no-cache ;;
          -*) fail "unknown option $1" ;;
          *)
            [ -z "$branch" ] || fail 'give one branch'
            branch=$1
            ;;
        esac
        shift
      done
      ;;
    public | status) [ $# -eq 0 ] || fail "$command takes no other words" ;;
    rollback)
      target=${1:-}
      case $target in test | public) ;; *) fail 'use rollback test or rollback public' ;; esac
      [ $# -eq 1 ] || fail 'use rollback test or rollback public'
      ;;
    *) fail "unknown command $command. See: $0 --help" ;;
  esac

  # The name of the script stays valid in messages, but git and docker need the checkout.
  cd "$(dirname "$0")/.."
  git rev-parse --git-dir >/dev/null || fail "git cannot use $PWD. Run this as the owner of the folder."
  docker info >/dev/null 2>&1 || fail 'no access to Docker. Is it running, and did you use sudo?'
  # Before anything changes: without this list it is unknown whether an app must start again.
  apps=$(midclt call app.query) || fail 'no answer from TrueNAS. This script needs midclt, on the server itself.'

  case $command in
    test) deploy_test "${branch:-main}" "$no_cache" ;;
    public) deploy_public ;;
    rollback) roll_back "$target" ;;
    status) show_status ;;
  esac
}

# Getting a new version also replaces this file. Bash reads a script bit by bit, so everything is in
# functions and the exit on this line keeps it from reading the new file halfway.
main "$@"; exit

#!/bin/bash
# The Book of Landor for a home server. Run as root on a Proxmox box:   bash landor-home.sh
# The first run makes a small container and starts the game. Run a newer copy on the same box to update it; saved games stay.
# To change a choice, put it in front:   BRIDGE=vmbr1 STORAGE=local-zfs bash landor-home.sh
set -euo pipefail
NAME=${NAME:-landor}; BRIDGE=${BRIDGE:-vmbr0}; STORAGE=${STORAGE:-}; IP=${IP:-dhcp}   # or IP=192.168.1.50/24,gw=192.168.1.1
VERSION=@VERSION@
say() { printf '%s\n' "$*"; }
stop() { say "Stopped: $*" >&2; exit 1; }
main() {
  [ "$(id -u)" = 0 ] || stop "run this as root on the Proxmox box."
  command -v pct >/dev/null || stop "this is not a Proxmox box (there is no pct command here)."
  work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
  sed '1,/^__GAME__$/d' "$0" | base64 -d > "$work/landor.tgz" || stop "this file is damaged. Download it again."
  tar -tzf "$work/landor.tgz" >/dev/null || stop "this file is damaged. Download it again."

  # The game's own container carries the tag landor-game, so one that merely shares the name is never touched.
  id=""
  for c in $(pct list | awk 'NR > 1 { print $1 }'); do
    if pct config "$c" | grep -Eq '^tags:.*landor-game'; then id=$c; break; fi
  done

  if [ -z "$id" ]; then
    id=$(pvesh get /cluster/nextid)
    [ -n "$STORAGE" ] || STORAGE=$(pvesm status --content rootdir | awk 'NR > 1 && $3 == "active" { print $6, $1 }' | sort -rn | awk 'NR == 1 { print $2 }')
    [ -n "$STORAGE" ] || stop "found no storage that can hold a container. Name one with STORAGE=..."
    shelf=$(pvesm status --content vztmpl | awk 'NR > 1 && $3 == "active" { print $1; exit }')
    [ -n "$shelf" ] || stop "found no storage for container templates. Allow them on one under Datacenter, Storage."
    say "Getting the Debian 12 template..."
    pveam update >/dev/null || true
    template=$(pveam available --section system | awk '$2 ~ /^debian-12-standard/ { print $2 }' | sort -V | tail -n 1)
    [ -n "$template" ] || stop "Proxmox offers no Debian 12 template. Check that this box can reach the internet."
    pveam list "$shelf" | grep -q "$template" || pveam download "$shelf" "$template" >/dev/null
    say "Making container $id ($NAME) on $STORAGE..."
    pct create "$id" "$shelf:vztmpl/$template" --hostname "$NAME" --tags landor-game --unprivileged 1 --features nesting=1 \
      --cores 1 --memory 256 --swap 256 --rootfs "$STORAGE:2" --net0 "name=eth0,bridge=$BRIDGE,ip=$IP" --onboot 1 \
      --description "The Book of Landor. Update it by running a newer landor-home.sh on this box." >/dev/null
  else
    say "Updating container $id..."
  fi

  pct status "$id" | grep -q running || pct start "$id"
  address=""
  for _ in $(seq 30); do
    address=$(pct exec "$id" -- hostname -I 2>/dev/null | awk '{ print $1 }') || true
    [ -n "$address" ] && break
    sleep 2
  done
  [ -n "$address" ] || stop "container $id got no network address. Check BRIDGE (now $BRIDGE), or give a fixed one with IP=..."

  say "Putting the game in place..."
  pct exec "$id" -- rm -rf /root/landor
  pct exec "$id" -- mkdir -p /root/landor
  pct push "$id" "$work/landor.tgz" /root/landor/landor.tgz
  pct exec "$id" -- tar -xzf /root/landor/landor.tgz -C /root/landor
  pct exec "$id" -- sh /root/landor/inside.sh || stop "the setup inside container $id failed; the lines above say why. It is safe to run this again."
  pct exec "$id" -- rm -rf /root/landor
  say ""
  say "The Book of Landor ($VERSION) is ready:  http://$address"
  say "If a controller is not noticed, use  https://$address  (accept the warning once)"
}
main "$@"
exit 0
__GAME__

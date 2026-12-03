# The Recurring kind is gone: a pin keeps an agent at the top now. This pins the top-level
# agents of each tab you had set to Recurring. A leftover "loop" kind reads as Auto.
emulate -L zsh
APP=${HERDR_APP_HOME:-~/.config/herdr-app}
tabs=($(jq -r '."sidebar.kind" // {} | to_entries[] | select(.value == "loop") | .key' $APP/shared.json 2>/dev/null))
(( $#tabs )) || exit 0
hc ls --json >/dev/null 2>&1 || exit 1 # Herdr is not running: try again later
for tab in $tabs; do
  for address in $(hc ls --json --label herdr.tab=$tab | jq -r '.terminals[] | select(.status) | .address'); do
    [[ $(hc get $address --json | jq -r '.parent // empty') ]] && continue
    herdr-app do terminal.pin "{\"terminal\":\"$address\",\"pinned\":true}" >/dev/null || exit 1
  done
done
exit 0

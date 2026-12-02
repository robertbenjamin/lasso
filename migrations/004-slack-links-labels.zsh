# An agent's links are terminal labels now (bin/herdr-link), not slack-links.json: this moves
# each live agent's Slack link (or its unlink) onto its label, then deletes the file and the
# old herdr-slack-link command.
emulate -L zsh
APP=${HERDR_APP_HOME:-~/.config/herdr-app}
FILE=$APP/slack-links.json
if [[ -e $FILE ]]; then
  hc ls --json >/dev/null 2>&1 || exit 1 # Herdr is not running: try again later
  jq -r 'to_entries[] | "\(.key) \(.value.created) \(.value.url // "none")"' $FILE |
    while read -r address created url; do
      [[ $(hc get $address --json 2>/dev/null | jq -r .created_ms) == $created ]] || continue
      hc label $address link.slack=$url >/dev/null || exit 1
    done || exit 1
  rm $FILE
fi
[[ -L ~/.local/bin/herdr-slack-link && ! -e ~/.local/bin/herdr-slack-link ]] &&
  rm ~/.local/bin/herdr-slack-link
exit 0

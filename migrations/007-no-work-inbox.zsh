# The Work row and the Work inbox are gone, with their mod (inbox) and their shortcut. The pull
# brought lasso's own layout; this takes them out of your own layouts (copies of lasso.json)
# and out of your keys.json, and removes what the pull left of mods/inbox (the files git ignores).
emulate -L zsh
setopt null_glob
APP=${HERDR_APP_HOME:-~/.config/herdr-app}
for file in $APP/layouts/*.json; do
  grep -q '"mod": *"inbox"' $file || continue
  moved=$(jq 'walk(if type == "object" and (.children | type) == "array" then .children |= map(
      if .id == "work-stack" then (.children[]? | select(.id == "work")) // . else . end
      | select(.content.mod != "inbox")) else . end)' $file) || exit 1
  [[ $moved == $(jq . $file) ]] || print -r -- $moved > $file
done
if [[ -f $APP/keys.json ]] && grep -q '"inbox.board"' $APP/keys.json; then
  kept=$(jq 'map_values(if type == "object" then with_entries(select(.value != "inbox.board")) else . end)' $APP/keys.json) || exit 1
  print -r -- $kept > $APP/keys.json
fi
[[ -e $APP/mods/inbox/mod.json ]] || rm -rf $APP/mods/inbox

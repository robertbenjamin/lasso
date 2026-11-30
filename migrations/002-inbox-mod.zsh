# The Work row and the Work inbox moved from the tasks mod to the inbox mod. The pull brought
# lasso's own layout; this points your own layouts (copies of lasso.json) at the inbox mod too.
emulate -L zsh
setopt null_glob
APP=${HERDR_APP_HOME:-~/.config/herdr-app}
for file in $APP/layouts/*.json; do
  grep -q '"mod": *"tasks"' $file || continue
  moved=$(jq 'walk(if type == "object" and .mod == "tasks"
      and (.props.nav or .props.board or .props.boardBar) then .mod = "inbox" else . end)' $file) || exit 1
  [[ $moved == $(jq . $file) ]] || print -r -- $moved > $file
done

# The Spaces list and the Agents list are one mod now: tasks, a clone of Herdr's sheet-side. Its
# `part` prop says which list a block shows, and the tasks-spaces mod is gone. The pull brought
# lasso's own layout; this points your own layouts (copies of lasso.json) at the parts too, and
# removes what the pull left of mods/tasks-spaces (the files git ignores).
emulate -L zsh
setopt null_glob
APP=${HERDR_APP_HOME:-~/.config/herdr-app}
for file in $APP/layouts/*.json; do
  grep -qE '"mod": *"tasks(-spaces)?"' $file || continue
  moved=$(jq 'walk(if type == "object" and .mod == "tasks-spaces" then .mod = "tasks" | .props.part = "spaces"
      elif type == "object" and .mod == "tasks" and (.props.part | not) then .props.part = "agents"
      else . end)' $file) || exit 1
  [[ $moved == $(jq . $file) ]] || print -r -- $moved > $file
done
[[ -e $APP/mods/tasks-spaces/mod.json ]] || rm -rf $APP/mods/tasks-spaces

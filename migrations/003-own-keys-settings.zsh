# keys.json and settings.json are yours now: lasso stopped shipping them and adds its shortcuts
# with lasso-keys instead. A pull that stopped tracking them deleted the ones you had not
# edited: this puts back the version you had.
emulate -L zsh
APP=${HERDR_APP_HOME:-~/.config/herdr-app}
for f in keys.json settings.json; do
  [[ -e $APP/$f ]] && continue
  gone=$(git -C $APP log -1 --format=%H --diff-filter=D -- $f) || exit 1
  [[ -z $gone ]] || git -C $APP show $gone^:$f > $APP/$f || exit 1
done

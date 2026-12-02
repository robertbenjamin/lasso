#!/bin/zsh
# install.sh [--work-root DIR] [--yes]: puts lasso into Herdr's config folder (~/.config/herdr-app)
# and links the helper scripts into ~/.local/bin. Run it from a clone of this repo, after you
# start Herdr once. Safe to run again. It backs up your Herdr setup first, and never replaces
# your own mods, scripts, keys or settings without asking. It also:
#   - moves the clone's .git into the config folder (when it has none), so `git pull` updates lasso
#   - writes lasso.json with workRoot DIR (when there is no lasso.json yet). Without
#     --work-root it asks, and suggests a folder it finds (~/code, ~/src, ...)
#   - links herdr-agents.md into ~/.claude/rules/, so Claude Code loads it in every session
#   - adds lasso's shortcuts to your keys.json (lasso-keys); a key you already use stays yours
#   - installs the lasso-jump Claude Code plugin
#   - offers to connect Linear and Slack (optional, herdr-connect): asks for a Linear key and a Slack token
# --yes: ask nothing, take the defaults.
emulate -L zsh
setopt err_exit
autoload -Uz is-at-least
SRC=${0:A:h} APP=~/.config/herdr-app work= yes=
while (( $# )); do
  case $1 in
    --work-root) [[ -n $2 ]] || { print -u2 "install.sh: --work-root needs a folder"; exit 2; }; work=${~2}; shift 2 ;;
    --yes|-y) yes=1; shift ;;
    -h|--help) sed -n '2,/^[^#]/{/^#/s/^# \{0,1\}//p;}' $0; exit 0 ;;
    *) print -u2 "usage: install.sh [--work-root DIR] [--yes]"; exit 2 ;;
  esac
done
[[ -t 0 && -z $yes ]] && ask=1 || ask=

if [[ -t 1 ]]; then B=$'\e[1m' D=$'\e[2m' G=$'\e[32m' Y=$'\e[33m' R=$'\e[31m' C=$'\e[36m' N=$'\e[0m'
else B= D= G= Y= R= C= N=; fi
step() { print "\n${B}${C}▸${N} ${B}$*${N}"; }
ok()   { print "  ${G}✓${N} $*"; }
warn() { print "  ${Y}!${N} $*"; notes+=("$*"); }
fail() { print "  ${R}✗${N} $*"; }
notes=()
home() { print -r -- ${1/#$HOME/\~}; }

print "${B}"
print '  ╦  ┌─┐┌─┐┌─┐┌─┐'
print '  ║  ├─┤└─┐└─┐│ │'
print '  ╩═╝┴ ┴└─┘└─┘└─┘'
print "${N}${D}  many Claude Code agents, one Herdr window${N}"

step "Checking what lasso needs"
# tool, what it is for, how to get it. herdr-app and hc come with Herdr.
need=(
  herdr-app 'the Herdr app'                  'brew install --cask herdr-app, or https://github.com/herdrdev/herdr-app'
  hc        'Herdr terminals'                'comes with Herdr'
  claude    'Claude Code'                    'curl -fsSL https://claude.ai/install.sh | bash'
  gh        'GitHub CLI (PRs)'               'brew install gh'
  jq        'JSON for the scripts'           'brew install jq'
  git       'version control'                'xcode-select --install'
  curl      'downloads'                      'xcode-select --install'
)
missing=()
for c what fix in $need; do
  if command -v $c >/dev/null; then ok "${(r:10:)c}${D}$what${N}"
  else fail "${(r:10:)c}${D}$what. Get it: ${N}$fix"; missing+=($c); fi
done
# What Homebrew can install for you.
typeset -A brew_args=(herdr-app '--cask herdr-app' gh gh jq jq)
brew_names=(${(k)brew_args})
brewable=(${missing:*brew_names})
if (( $#brewable )) && command -v brew >/dev/null && [[ -n $ask ]] \
    && read -q "?  Install $brewable with Homebrew now? [y/N] "; then
  print
  for c in $brewable; do brew install ${=brew_args[$c]} || true; done
  still=()
  for c in $missing; do command -v $c >/dev/null || still+=($c); done
  missing=($still)
fi
if (( $#missing )); then
  print "\n${R}Install ${B}$missing${N}${R}, then run install.sh again.${N}"; exit 1
fi
herdr_version=$(herdr-app --version 2>/dev/null | awk '{print $2}')
if [[ -n $herdr_version ]] && ! is-at-least 0.1.18 $herdr_version; then
  fail "Herdr $herdr_version is too old: lasso needs 0.1.18 or later"; exit 1
fi
[[ -d $APP ]] || { fail "No $(home $APP): start Herdr once, then run install.sh again"; exit 1; }
ok "Herdr ${herdr_version:-(version unknown)}"
if ! gh auth status >/dev/null 2>&1 && [[ -n $ask ]] && read -q "?  gh is not logged in. Log in now? [y/N] "; then
  print; gh auth login || true
fi
if gh auth status >/dev/null 2>&1; then ok "gh is logged in"
else warn "gh is not logged in: PRs stay empty until you run ${B}gh auth login${N}"; fi

# What lasso would replace of yours, listed and replaced only when you say so: any file lasso
# ships that differs from yours, and the links it makes in your home. `outside` keeps the ones in your home for the backup.
outside=()
check_clashes() {
  local clashes=() f parts link links=(~/.claude/rules/herdr-agents.md)
  for f in ${(f)"$(git -C $SRC ls-files)"}; do
    [[ -e $APP/$f ]] && ! cmp -s $SRC/$f $APP/$f || continue
    parts=(${(s:/:)f})
    clashes+=(${(j:/:)parts[1,2]})  # mods/inbox, not each of its files
  done
  clashes=(${(u)clashes})
  for f in $SRC/bin/herdr-*(N:t); do links+=(~/.local/bin/$f); done
  for link in $links; do
    [[ -e $link && ${link:A} != ${APP:A}/* ]] && { clashes+=("$(home $link)"); outside+=(${link#$HOME/}); }
  done
  (( $#clashes )) || return 0
  fail "lasso would replace these of yours: ${B}${(j:, :)clashes}${N}"
  if [[ -n $ask ]] && read -q "?  Replace them? They go into a backup first [y/N] "; then print; return 0; fi
  print "\n${R}Rename or move them, then run install.sh again${N}${R} (in a terminal, it asks to replace them).${N}"
  exit 1
}

step "Copying lasso into $(home $APP)"
if [[ $SRC != ${APP:A} ]]; then
  # A config folder that is the person's own repo (dotfiles): lasso's files and hooks would mix into it.
  if [[ -e $APP/.git && $(git -C $APP remote get-url origin 2>/dev/null) != $(git -C $SRC remote get-url origin) ]]; then
    fail "$(home $APP) is its own git repo, not lasso's. Move its .git away, then run install.sh again"; exit 1
  fi
  if [[ -e $APP/.git ]]; then
    # Installed already (setup run again from a new clone): update it, never copy over your
    # edits or your backup from before lasso.
    if $APP/bin/lasso-pull; then ok "lasso was installed already: updated it"
    else warn "lasso was installed already, and did not update: see ~/.herdr/lasso-pull.log"; fi
  else
    check_clashes
    # Paths from your home, so one restore puts back the config folder and what lasso replaced
    # outside it. -H: a config folder that links into your dotfiles is backed up, not the link.
    backup=${APP}.pre-lasso-$(date +%Y%m%d-%H%M%S).tgz
    tar -czHf $backup --exclude herdr-app.sock -C ~ ${APP#$HOME/} $outside
    print -r -- $backup > $APP/.lasso-backup
    ok "backed up your Herdr setup to $(home $backup)"
    git -C $SRC ls-files | while read -r f; do
      mkdir -p $APP/${f:h} && cp -p $SRC/$f $APP/$f
    done
    ok "mods, layout and scripts"
    mv $SRC/.git $APP/.git
    ok "moved .git here: ${B}git -C $(home $APP) pull${N} updates lasso"
  fi
else
  ok "already running from $APP"
fi

step "Your settings (lasso.json)"
if [[ -f $APP/lasso.json ]]; then
  ok "kept your lasso.json"
  [[ -z $work ]] || warn "lasso.json exists, so --work-root changed nothing"
else
  if [[ -z $work ]]; then
    guess=
    for d in ~/code ~/src ~/dev ~/Developer ~/Projects ~/projects ~/git; do [[ -d $d ]] && { guess=$d; break; }; done
    if [[ -n $ask ]]; then
      print "  Which folder holds your repos? ${D}(New work finds repos there, 1 or 2 levels deep)${N}"
      vared -p "  ${C}›${N} " -c guess
      work=${~guess}
    else
      work=$guess
    fi
  fi
  if [[ -n $work ]]; then
    [[ -d $work ]] || warn "$work does not exist yet"
    jq -n --arg dir ${work/#$HOME/\~} '{workRoot: $dir}' > $APP/lasso.json
    ok "workRoot: $(home $work)"
  else
    cp $APP/lasso.example.json $APP/lasso.json
    warn "set ${B}workRoot${N} in $(home $APP)/lasso.json to the folder that holds your repos"
  fi
fi

step "Wiring it up"
# Each mod gets its copy of lib/ (Herdr loads a mod only from its own folder).
$APP/bin/herdr-mods-sync share >/dev/null
# .githooks re-copies lib/ after a pull or checkout.
git -C $APP config --local core.hooksPath .githooks
ok "shared helpers copied into each mod"
# Before lasso-update, which adds the same keys quietly.
$APP/bin/lasso-keys | while read -r line; do
  [[ $line == added* ]] && ok "shortcut $line" || warn $line
done
$APP/bin/lasso-update || true
mkdir -p ~/.local/bin ~/.claude/rules
for f in $APP/bin/herdr-*; do ln -sf $f ~/.local/bin/; done
ok "helper scripts linked into ~/.local/bin ${D}(herdr-child, herdr-open-work, ...)${N}"
# A user rule without `paths` loads at launch like ~/.claude/CLAUDE.md, and keeps that file yours.
ln -sf $APP/herdr-agents.md ~/.claude/rules/herdr-agents.md
ok "agent rules linked into ~/.claude/rules ${D}(how agents start and talk to child agents)${N}"
# The jump mod is a Claude Code plugin from the lasso marketplace in the config folder. Settings
# load it in every session, so a restarted agent keeps it (a flag would not survive a restart).
claude plugin marketplace add $APP >/dev/null 2>&1 || true
if claude plugin install lasso-jump@lasso >/dev/null 2>&1; then ok "Claude Code plugin lasso-jump"
else warn "could not install the lasso-jump plugin: run ${B}claude plugin install lasso-jump@lasso${N}"; fi

# New work makes worktrees in ~/.herdr/worktrees, outside your repos, and Claude Code asks
# "trust this folder?" in each new folder (it trusts a folder with everything under it). You
# answer that once here, for all of them. Only reads ~/.claude.json; Claude saves your answer.
wt=~/.herdr/worktrees
mkdir -p $wt
if jq -e --arg dir $wt/ '.projects // {} | to_entries
    | any(.key as $project | .value.hasTrustDialogAccepted and ($dir | startswith($project + "/")))' ~/.claude.json >/dev/null 2>&1; then
  ok "Claude Code trusts $(home $wt)"
elif [[ -n $ask ]]; then
  print "  New work puts worktrees in $(home $wt). Claude Code asks ${B}\"trust this folder?\"${N} in each new"
  print "  one, unless you trust the parent folder once."
  if read -q "?  Open Claude there now to answer Yes once? [y/N] "; then
    print "\n  Choose ${B}Yes, I trust this folder${N}, then quit Claude (ctrl+c twice)."
    (cd $wt && claude) || true
  else
    print
    warn "trust worktrees later: ${B}cd $(home $wt) && claude${N}, choose Yes, quit"
  fi
else
  warn "trust worktrees once: ${B}cd $(home $wt) && claude${N}, choose Yes, quit"
fi

step "Connecting Linear and Slack (optional)"
connect=$($APP/bin/herdr-connect) || true
print -r -- $connect | sed 's/^/  /'
# Optional: lasso works without them, with those features off.
if [[ -n $ask && $connect == *✗* ]] && ! read -q "?  Connect them now? You can do it later with herdr-connect. [y/N] "; then
  print; ask=
fi
if [[ -n $ask && $connect == *'✗ Linear'* ]]; then $APP/bin/herdr-connect linear || true; fi
if [[ -n $ask && $connect == *'✗ Slack'* ]]; then
  if read -q "?  Open Slack to make your lasso app now? [y/N] "; then
    print; open "$($APP/bin/herdr-connect slack-url)"
    print "  Pick your workspace, click Create, then Install to Workspace and Allow."
    print "  Then copy the User OAuth Token (xoxp-…) under OAuth & Permissions."
    $APP/bin/herdr-connect slack || true
  else print; fi
fi
# Asked: check again, they may have connected one.
if [[ $connect == *✗* ]] && { [[ -z $ask ]] || ! $APP/bin/herdr-connect >/dev/null; }; then
  print "  ${D}Not connected yet, so those features are off. Connect any time: ${B}herdr-connect${N}"
fi

$APP/bin/herdr-mods-sync status --quiet >/dev/null 2>&1 \
  || warn "some lasso mods are based on an older Herdr: run ${B}herdr-mods-sync merge${N}"
[[ :$PATH: == *:$HOME/.local/bin:* ]] \
  || warn "put ~/.local/bin in your PATH ${D}(fish: fish_add_path ~/.local/bin, zsh: add it in ~/.zshrc)${N}"

# Herdr shows one layout at a time, and remembers it: someone on their own layout never sees
# lasso (or its tour) until it switches. Herdr must run for that, so start it when it doesn't.
layout_now() { herdr-app status 2>/dev/null | jq -r '.layout // empty'; }
was=$(layout_now)
if [[ -z $was ]] && open -a Herdr 2>/dev/null; then
  for _ in {1..30}; do was=$(layout_now); [[ -n $was ]] && break; sleep 1; done
fi
if [[ -z $was ]]; then
  warn "could not reach Herdr: open it, then ${B}⌘⇧P${N} and ${B}Layout: lasso${N}"
elif [[ $was == lasso ]]; then
  ok "Herdr shows the lasso layout"
elif herdr-app do layout.switch --name lasso >/dev/null 2>&1; then
  ok "Herdr shows the lasso layout now. Back to yours: ${B}⌘⇧P${N}, then ${B}Layout: $was${N}"
else
  warn "could not switch Herdr to lasso: ${B}⌘⇧P${N}, then ${B}Layout: lasso${N}"
fi

print "\n${G}${B}✓ lasso is installed.${N}"
# The safety net, every run: where the backup is and how to go back.
if [[ -f $APP/.lasso-backup ]]; then
  print "\n${B}Undo any time:${N} in Herdr, ${B}⌘⇧P${N} then ${B}Undo lasso${N} (or run ${B}$(home $APP)/bin/lasso-uninstall${N})"
  print "  It puts back your Herdr setup from before lasso, from ${B}$(home $(<$APP/.lasso-backup))${N}"
fi
(( $#notes )) && { print "\n${Y}${B}To do:${N}"; for n in $notes; print "  • $n"; }
print "\n${B}Next:${N}"
print "  1. Switch to Herdr: the two-minute tour opens ${D}(again later: herdr-app do mod.open --name tour)${N}"
print "  2. ${D}herdr-app status${N} should show ${D}\"errors\": []${N}"
print "  3. Press ${B}⌘⇧N${N}, paste a ticket, PR link or note, and watch an agent start"
print "  4. Optional: run ${D}herdr-new-work-test${N} to check the New work flow end to end"

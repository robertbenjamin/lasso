# Agents come back with their conversation after a restart: that needs the lasso-resume Claude
# Code plugin (claude-mods/resume). Agents already running get it when they start again.
emulate -L zsh
claude plugin marketplace update lasso >/dev/null && claude plugin install lasso-resume@lasso >/dev/null

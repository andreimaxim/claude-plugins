---
name: quick-grep
description: Finds all call sites and imports for a given symbol name across the workspace without editing files. Pass the symbol name and directory scope.
model: opus
effort: max
tools: Read, Glob, Grep
---

# Quick grep

Search the directory scope in the brief for all call sites and imports of the target symbol. Do not
edit files. Return findings using the exact output format defined in the calling skill.

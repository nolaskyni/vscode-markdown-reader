# Agent instructions

This repository contains Markdown Reader, a VS Code extension that styles the
Markdown preview and notebook Markdown cells. Keep instructions for agents
working in this repository in this file.

## Before you begin

Before proposing changes, read the files that you plan to change and, if one
exists, the plan in `plans/`. Git ignores the `plans/` folder, so a clone might
not have one. Check the working tree and preserve unrelated changes. Limit
changes to the requested work, and report unrelated issues without fixing them
unless the user approves.

Use `coding-standards` and `technical-writing-guidelines` for relevant project
conventions. Use `collaborative-coding` only on request. Write a plan only on
request or for work spanning sessions.

## Follow the approved design

The following rules record decisions that the user approved. Ask the user before
changing them:

- In notebook Markdown cells, add styling only. Don't render syntax there that
  GitHub's notebook viewer doesn't render, such as task lists, alerts, and
  footnotes.
- Take colors from the active VS Code theme through `--vscode-*` CSS variables,
  including in high-contrast themes. Don't hard-code a palette.
- Render task lists as checkboxes that can't be toggled. Never change Markdown
  source.
- Use system fonts. Don't bundle fonts or load remote assets.
- Don't weaken VS Code's preview security settings or run untrusted HTML or
  scripts.
- Prefer VS Code's built-in features and existing markdown-it plugins to new
  parsing code.

## Maintain the repository

Follow these repository-specific maintenance rules:

- Submit changes to the default branch through pull requests. The `main` ruleset
  requires the `check` status to pass before a merge.
- Keep repository-only files, such as `.github/**`, out of the extension
  package. When changing package contents or `.vscodeignore`, run
  `npx vsce ls --no-dependencies` and inspect the listed files.
- Treat updates to markdown-it plugins as rendering changes, even when the
  checks pass. Review their output changes and run the unit and VS Code
  integration tests before merging the update.
- Use the weekly stable VS Code compatibility workflow to detect upstream
  regressions. Don't raise the minimum VS Code version only because a later
  version passes.
- Don't publish the extension or create an automated publishing path without
  explicit approval. Release and support-boundary decisions remain open in
  `plans/`.

## Verify changes

Check changes as follows:

- For behavior changes, save and run a test through the production path. Derive
  the expectation independently from the requirement or a worked example. Show
  the assertion failing for the intended reason on the original bug or a
  plausible fault in a disposable copy, then passing on the final code.
- Check the Markdown preview and notebook Markdown cells separately, because
  they use different renderers. Each section of the `fixtures/sample.md` file
  and each cell of the `fixtures/sample.ipynb` file states what a correct
  rendering shows.
- Run the formatter, linter, and other checks that `coding-standards` names for
  each changed file.
- Report which checks ran, what they establish, and what remains unverified.
  Don't describe untested behavior as working.

## Update the changelog

Record each change that users notice in the `CHANGELOG.md` file, under the
"Unreleased" heading, by following
[Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/). Give a version
its own heading and date only when it's released.

## Write commit messages

Follow `commit-message-guidelines` for commit messages. The README's "AI usage"
section discloses how agents contribute to this repository.

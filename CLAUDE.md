# Iron & Ounces: notes for Claude

## The live app

- The only live app is this repo on GitHub Pages. The owner uses it on their phone.
- `index.html` is the whole app. Edit it here. Pushing to `main` deploys it through GitHub's built-in Pages deployment.
- **Don't publish to the Claude artifact** ("Iron & Ounces" on claude.ai). The owner retired it in December 2026. It's an old copy with its own separate data, and it's no longer kept up to date.

## Before you change anything

- Start from the latest `main`. Other sessions work on this repo in parallel through pull requests. Never replace `index.html` with an older local copy, or you'll undo their work.
- Old saved data must keep loading. Saved keys are `profile`, `foods`, `d-YYYY-MM-DD` (food day), `w-DATE-DAY` (workout), `h-DATE` (check-in) and `c-DATE` (cardio). Only add optional fields, and give every new profile field a default in `DEFAULT`.

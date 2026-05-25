# Second Opinion

A mod tool that lets moderators flag borderline posts for peer review. When at least 1 other mod votes to approve or remove, the vote triggers automatic action.

## Tech Stack

- [Devvit](https://developers.reddit.com/): Reddit's developer platform
- [Hono](https://hono.dev/): Server routing
- [React](https://react.dev/): Queue dashboard UI
- [Tailwind](https://tailwindcss.com/): Styles
- [Redis](https://developers.reddit.com/docs/redis): Queue state storage

## Installation

Visit [developers.reddit.com/apps/second-op-bot](https://developers.reddit.com/apps/second-op-bot) and click "Add to community". A queue post is automatically created on install. If needed, recreate it via Mod Tools → "Create second opinion queue".

## Usage

1. Open any post's mod menu (shield icon) → **"Flag for second opinion"**
2. Add an optional reason and submit
3. Open the **Second Opinion — Mod Queue** post in your subreddit
4. Vote Approve, Remove, or Skip — first confirming vote triggers automatic action

## Commands

- `npm run dev`: Start playtest server (live development on Reddit)
- `npm run build`: Build client and server
- `npm run deploy`: Upload a new version
- `npm run launch`: Publish app for review
- `npm run login`: Log CLI into Reddit
- `npm run type-check`: Type check
- `npm run lint`: Lint

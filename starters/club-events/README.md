# Club events starter

A small LYNX app for a local club's events page. New to LYNX? [docs/first-15-minutes.md](../../docs/first-15-minutes.md) walks you through it. It's the shared starter for the guide, Studio, the CLI and editor support, and the real-browser test (`npm run test:browser`) runs against it.

It shows:

- `state`, `computed` and an `action`
- two components: `EventCard`, which has a slot, and `SpotsBadge`, which takes a prop
- a search field with `bind value`, a filtered `each` list, and RSVP buttons with `on click`

Build it with:

```sh
node bin/lynx-cli.js build starters/club-events/club-events.lynx
```

That writes `club-events.html` next to the source. Open it in a browser.

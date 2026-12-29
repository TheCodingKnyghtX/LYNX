# Your first 15 minutes with LYNX

In about 15 minutes you will open LYNX, run a small club events page, add a button that does something, fix a mistake with the compiler's help, and get a single HTML file you can share. You don't need to know HTML or JavaScript first.

You can follow along in **LYNX Studio** (nothing to install) or on the **command line** (needs Node.js). Each step shows both. Studio is the easier start.

This guide is written for LYNX 0.4.0 and also works with 0.3.2. A test (`test/first-15-minutes.js`) makes the same edits shown here, so if the guide and LYNX ever disagree, the test fails.

## 1. Open LYNX (about 1 minute)

**Studio:** open <https://thecodingknyghtx.github.io/LYNX/> in Chrome, Edge or Firefox. It works on a phone too. To read this guide next to your code, press **Start here** in Studio's top bar.

**Command line:** you need Node.js 22 or newer and a copy of the LYNX repository:

```sh
git clone https://github.com/TheCodingKnyghtX/LYNX.git
cd LYNX
node bin/lynx-cli.js --version
```

The last line prints the LYNX version. There is no `npm install` step for building pages.

## 2. Run your first page (about 3 minutes)

The page you'll work on is the **club events starter**: a list of events with a search box and RSVP buttons.

**Studio:** open the **Load example** menu and choose **Club Events (starter)**. Press **Run** (or Ctrl+Enter, Cmd+Enter on a Mac). The **Preview** tab shows three events.

**Command line:**

```sh
node bin/lynx-cli.js build starters/club-events/club-events.lynx -o club-events.html
```

It prints `Compiled ... -> club-events.html`. Open `club-events.html` in your browser.

Try the page: type `quiz` in the search box, then press **RSVP** on an event. The line at the top changes to "You are going to 1 event". The River walk is full, so its button is greyed out.

Now look at the source. A LYNX file is a list of named sections, and indentation shows what belongs inside what:

- `page` and `lang` set the browser tab title and the page language.
- `state` holds values that can change, like `search` (what's typed in the box) and `going` (the events you picked).
- `computed` works a value out from state. `shown` is the events whose name matches the search.
- `action rsvp(id):` is a named piece of behavior that buttons can call.
- `component EventCard` and `component SpotsBadge` are reusable pieces of page, like custom tags.
- `styles:` is CSS written in the same indented style.
- `view:` is what appears on the page.

Make a first change: in `view:`, change `title: "Riverside Club Events"` to your own club's name. Run it again (Studio) or rebuild (command line) and the heading changes.

## 3. Add something interactive (about 4 minutes)

Add a button that clears the search box. Find the search field in `view:` and add the three `button#clear` lines under it, at the same indentation as `field#search`:

```lynx walkthrough=clear-button
    field#search:
      @aria-label: "Search events"
      @placeholder: "Search events"
      bind value: search
    button#clear: "Clear search"
      on click:
        search = ""
```

What the new lines mean:

- `button#clear: "Clear search"` makes a button with the id `clear` and that label.
- `on click:` runs the lines indented under it when someone clicks the button.
- `search = ""` sets the `search` state back to empty.

Run it, type something in the search box, and press **Clear search**. The box empties and all three events come back. You didn't write any code to redraw the list: when state changes, LYNX updates everything that uses it, including the box itself, because of `bind value: search`.

## 4. Hit an error and fix it (about 4 minutes)

Everyone makes typos, so let's make one on purpose. In the search field, change `bind value: search` to:

```lynx walkthrough=typo
      bind value: serch
```

**Studio:** press **Run**. Studio opens the **Diagnostics** tab and shows:

> **LNX512** Cannot bind to unknown or read-only value "serch". Did you mean "search"?

Under it are two buttons. **Fix: change "serch" to "search"** corrects the typo for you. **How to fix LNX512** opens the error's page in the Docs tab, with a broken example and a fixed one.

**Command line:** `check` looks for mistakes without writing a file:

```sh
node bin/lynx-cli.js check starters/club-events/club-events.lynx
```

It prints the file and line, the error, a hint and a link to the error's page:

```text
club-events.lynx:51:1 - LNX512 Cannot bind to unknown or read-only value “serch”.
  hint: Did you mean “search”? Bindings must target a declared state variable.
  help: https://github.com/TheCodingKnyghtX/LYNX/blob/main/docs/diagnostics.md#lnx512
```

Change it back to `search` and run `check` again. It says the file is valid.

Every LYNX error has a code like `LNX512`. You can search for any code in Studio's Docs tab, or read them all in the [error code reference](https://github.com/TheCodingKnyghtX/LYNX/blob/main/docs/diagnostics.md).

**Good to know:** the compiler checks LYNX's own structure, but the parts inside `{ }` and under `on click:` are JavaScript, and it doesn't check names there yet. If you write `{sumary}` instead of `{summary}`, the page shows "LYNX runtime error: sumary is not defined" when it runs. In Studio, the **Runtime** tab lists those errors. On the command line, open the browser's developer console (F12). Check the spelling of the name it mentions.

## 5. Share your page (about 2 minutes)

A LYNX page builds into one standalone HTML file. It has no server and no outside downloads, and it opens in any browser, even offline.

**Studio:** press **Download HTML**. Also press **Save .lynx** to keep your source, so you can open and change it later with **Open**.

**Command line:** the `club-events.html` you built in step 2 is the file to share. Rebuild it after each change.

To share it you can:

- send the file to someone, or put it on a USB stick
- upload it to any static web host, such as GitHub Pages or Netlify, so it gets a link

Anyone who opens the file can read its source with "View source", so don't put passwords or private data in a page.

## Where to go next

- The [Language Guide](https://github.com/TheCodingKnyghtX/LYNX/blob/main/LANGUAGE-GUIDE.md) covers every feature with examples. In Studio it's under **Docs**.
- The [Code Help Guide](https://github.com/TheCodingKnyghtX/LYNX/blob/main/CODE-HELP-GUIDE.md) is a short reference to keep open while you write.
- Studio's other examples (Counter, Todo, Chess and more) show bigger programs.
- Ideas to try on the starter: add a fourth event to the `events` list, or show a message when the search matches nothing (see "Conditional rendering" in the Language Guide).

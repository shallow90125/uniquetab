# UniqueTab

English | [日本語](./README.ja.md)

A Chrome extension that keeps your pinned tabs unique. When you open a new tab pointing to a URL you already have pinned, UniqueTab closes the duplicate and switches you to the existing pinned tab instead.

[Get it from the Chrome Web Store](https://chromewebstore.google.com/detail/mloplhmjabnnokdablgbnjcaoioclehe)

## Why

Pinned tabs are usually the apps you keep open all day — mail, calendar, chat, your dashboards. It's easy to click a link or open a bookmark and end up with a second copy of something already pinned. UniqueTab quietly prevents that, so each pinned site stays in exactly one place.

## How it works

- **Detects duplicates of pinned tabs.** Whenever a tab opens or navigates, UniqueTab checks it against the URLs of your currently pinned tabs.
- **Closes the duplicate, focuses the original.** If a match is found, the new tab is closed and the matching pinned tab is brought into focus (switching windows if needed).
- **Configurable URL matching.** You choose how much of the URL must match: up to the origin, the path, the query string or the fragment. Pinned tabs match up to the query string by default. Before comparing, URLs are normalized:
  - `http://` and `https://` are treated as equivalent
  - a leading `www.` is ignored
  - a trailing slash is ignored
- **Leaves system pages alone.** Browser-internal pages (`chrome://`, `about:`, extension pages, the new tab page, etc.) are never touched.

## Features

- **Merge into pinned tabs (on by default).** Close tabs whose URL duplicates a pinned tab.
- **Close old duplicate tabs (off by default).** Close older tabs whose URL duplicates the one you opened. This matches up to the query string by default, and pinned tabs are never closed.
- **Advanced settings.** Each option has its own URL matching level in the popup.
- **English and Japanese.** The UI follows your browser's language by default, and you can switch it from the popup.

## Usage

1. Install the extension from the [Chrome Web Store](https://chromewebstore.google.com/detail/mloplhmjabnnokdablgbnjcaoioclehe).
2. Pin the tabs you want to keep unique.
3. That's it — open links as usual. Any new tab that matches a pinned URL is automatically merged into the existing one.

Open the toolbar popup to turn each option on or off, adjust URL matching, or change the language.

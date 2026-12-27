# zach7036.github.io

The user site for [github.com/zach7036](https://github.com/zach7036) — a small landing page at
the root of the domain.

It also holds [Wrennie's website](https://zach7036.github.io/wrennie/), in the folder `wrennie/`,
with the script that installs Wrennie (`wrennie/get.sh`). They are here, and not in Wrennie's own
repository, so that their address stays the same whatever that repository is called. **Never move or
rename `wrennie/get.sh`:** the install line people were given points at it.

The rest exists mostly for three technical reasons, all of which only work from the **host root** and
so cannot be served from a project site:

1. **`favicon.ico`** — search engines associate favicons with the host, not the path, so this is
   what puts an icon next to `zach7036.github.io/...` results, including
   [BirdNET-Pi Enhanced](https://zach7036.github.io/BirdNET-Pi-Enhanced-Version/).
2. **`robots.txt`** — only honored at the host root. It points crawlers at all three sitemaps.
3. **`404.html`** — replaces GitHub's generic "Site not found" page for unmatched paths.

Plain static HTML, no build step; `.nojekyll` tells Pages to serve the files as-is. The front
page's styles are inlined because it's one page.

Publishes from `main` at root.

# Blood Browser

A whole browser in one file, built for scraping, automation and AI agents. Written from scratch in
[Blood](https://blood-lang.org) by [Context.dev](https://link.context.dev/blood). No Chromium inside.

```sh
npx -y @context-dot-dev/blood-browser html example.com
npx -y @context-dot-dev/blood-browser screenshot example.com -o page.png
npx -y @context-dot-dev/blood-browser serve --cdp        # for Playwright and Puppeteer
```

As an MCP server for Claude Code, Codex or Cursor:

```sh
claude mcp add blood-browser -- npx -y @context-dot-dev/blood-browser mcp
```

Or install the command once: `npm install -g @context-dot-dev/blood-browser`, then `blood-browser --help`.

## Pi Roam (npm launcher on Linux and macOS)

Use a persistent npm installation on the machine where the session works.
For an SSH session, run these on the remote host as the session user.
A temporary npx cache is not a stable path for Pi.

```sh
blood-browser mcp install pi-roam --dry-run
blood-browser mcp install pi-roam
blood-browser mcp doctor pi-roam
```

This writes a machine entry to `~/.config/pi/mcp.json`. It runs the packaged
binary over stdio with only `tabs` and `tree`. To also allow navigation and
extraction, run `blood-browser mcp install pi-roam --browse`. Run install
again without `--browse` to return to the two discovery tools. Doctor checks
the local MCP handshake and tool list. In Pi, check the machine file switch
under Settings → mcp.json and ask for `api("mcp__blood_browser")` to confirm
session discovery. Other plugins and browsers remain available.

Run `blood-browser mcp uninstall pi-roam` before moving or removing the
package. Only matching managed entries can be changed. Both install and
uninstall support `--dry-run`. Close other config editors first. Existing
JSON is backed up beside the file before replacement. The backup can contain
private data from other servers. Keep it private and remove it when no longer
needed. Review conflicts manually, including an entry pointing to an older
package location.

## Systems

- Linux on x86-64 (with AVX2) and Arm64 (Armv8.2 with dot product), glibc 2.28 or later:
  Ubuntu 20.04, Debian 10, RHEL 8, Amazon Linux 2023 or newer.
- macOS 15 or later on Apple silicon.

The experimental Windows x64 CLI requires an x86-64-v3 CPU and a release that includes `@context-dot-dev/blood-browser-win32-x64`.
If your release has no Windows program, use WSL or Docker. Intel Macs and musl (Alpine)
can use the Docker image `ghcr.io/context-dot-dev/blood-browser`.

npm installs the program for your system as an optional package, for example
`@context-dot-dev/blood-browser-linux-x64`. Nothing is downloaded when it runs and there are no install scripts.
If optional packages are turned off (`--omit=optional`), the command says so.

[Docs](https://bloodbrowser.context.dev) · [Source](https://github.com/context-dot-dev/blood-browser) ·
MIT licence; fonts and other third-party parts keep their own terms (NOTICES.txt).

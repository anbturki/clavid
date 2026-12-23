# Clavid Editor

**Video your AI agent can edit.**

A video editor for a folder on your computer. Watch a video, open any layer, change its words, colours,
sizes and timing by hand, and export it. Your AI agent can work on the same video at the same time: its
changes show up as it makes them, and you can undo them like your own. No account and no upload.

![A person changes a headline in the editor, then an agent's new headline appears and is undone and redone](https://raw.githubusercontent.com/anbturki/clavid/main/packages/editor/docs/demo.webp)

> Early release (0.x): the editor and its file formats may still change.

| | |
|---|---|
| ![The editor in dark mode: layers, preview, details and timeline](https://raw.githubusercontent.com/anbturki/clavid/main/packages/editor/docs/editor.webp) | ![The editor in light mode with a fantasy battle video](https://raw.githubusercontent.com/anbturki/clavid/main/packages/editor/docs/light.webp) |
| Every layer, with its settings | Light mode |
| ![The export window with presets, format, size, quality and range](https://raw.githubusercontent.com/anbturki/clavid/main/packages/editor/docs/export.webp) | |
| Export to MP4, WebM or GIF | |

Pictures show [Clavid Examples](https://github.com/anbturki/clavid/tree/main/examples).

## Requirements

- [Bun](https://bun.sh) 1.4 or later. Node.js is not supported yet.
- `ffmpeg` and `ffprobe` on your `PATH`
- Chromium for Playwright, used for exports: `bunx playwright-core@1.63.0 install chromium`

## Start

```bash
bunx clavid-editor /path/to/my-videos
```

Then open http://127.0.0.1:3940. Use `--port` to pick another port.

No videos yet? [Clavid Examples](https://github.com/anbturki/clavid/tree/main/examples) has some: copy a video's `.json`
file into `timelines/` and its pictures into `media/`.

## Use it with your agent

Connect your agent to the same folder with [Clavid MCP](https://github.com/anbturki/clavid/tree/main/packages/mcp). Then:

1. Ask for a video, and watch it appear in the editor.
2. Click a clip or a layer and press **Copy for your agent**.
3. Paste that into your agent and say what to change.

Changes take turns and share one undo history. If you both change the same setting, the last change wins, and
undo brings the other one back.

## What you can change by hand

| Where | What |
|---|---|
| A clip | Start, length, opacity, volume, its words or its colour |
| A layer | Start, length, position, size, words, colours, and its other settings |
| The video | Undo and redo, for your changes and your agent's |

Settings that move over time, lists and gradients are shown but not editable by hand yet. Ask your agent to
change those. Adding, splitting and dragging clips is not in the editor yet either.

## The folder

| Folder | What is in it |
|---|---|
| `media/` | Your pictures, clips, sound and caption files. Put them here |
| `timelines/` | One readable JSON file per video |
| `renders/` | Finished exports |
| `.clavid/` | Undo history, 50 steps per video |

## Safety

- The editor listens on this computer only and refuses requests from other websites.
- Only files inside `media/` can be shown or used.
- Videos reach Google Fonts only. Add `--allow-remote-media` to let a video use web addresses.
- Media files are decoded by `ffmpeg` and Chromium, so only add files you trust.

## Development

```bash
git clone https://github.com/anbturki/clavid.git
cd clavid/packages/editor
bun install
bun run build
bun run start /path/to/my-videos

bun run dev        # rebuilds the pages when a file changes; reload to see it
bun run typecheck
bun run test
```

`CLAVID_FFMPEG`, `CLAVID_FFPROBE` and `CLAVID_CHROMIUM` override the binaries used.

The pages are in `src/`, the local server in `server/`. Drawing and exporting come from
[Clavid Engine](https://github.com/anbturki/clavid/tree/main/packages/engine), and the folder, history and exports from Clavid MCP.

## Licence

Apache-2.0

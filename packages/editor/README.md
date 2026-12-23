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

No videos yet? Press **New video** and start blank or from one of eight finished examples. There are more in
[Clavid Examples](https://github.com/anbturki/clavid/tree/main/examples): copy a video's `.json` file into `timelines/` and its pictures into `media/`.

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
| The list of videos | Make, rename, copy and delete videos. A deleted video can be brought back with Undo |
| The Add panel | Titles, text, shapes, backgrounds, captions and your own files. You can also drop files anywhere in the editor |
| The Library panel | Save a scene and use it again in any video with new words, pictures and colours. Change the video's colours and fonts, save them as a look and use it in other videos. Give a layer a ready-made animation or text effect |
| The timeline | Drag a clip to move it, also to another track; drag its edges to trim it; split, duplicate and delete. Hide, lock, add and delete tracks |
| The picture | Click something to pick it, drag it to move it, drag its handles to resize it |
| A clip | Start, length, opacity, volume, its words, captions or colour |
| A layer | Start, length, position, size, words, colours, gradients, shadows and its other settings |
| Anything that moves | Make a setting move, add, change, move and delete its keyframes, and pick how it moves between them |
| The video | Undo and redo, for your changes and your agent's |

Drawn outlines are shown but not editable by hand yet. Ask your agent to change those.

Press `?` in the editor to see every shortcut. The ones you will use most:

| Key | What it does |
|---|---|
| Space | Play or pause |
| S | Split the selected clip at the playhead, or every clip there when none is selected |
| Ctrl or Cmd+C, V, D | Copy, paste at the playhead, duplicate |
| Delete | Delete; with Shift, close the gap too |
| Arrow keys | Move the playhead by a frame; after a click on the picture, move what you picked by a pixel |
| Alt while dragging | Don't snap |
| Escape while dragging | Put it back |

## The folder

| Folder | What is in it |
|---|---|
| `media/` | Your pictures, clips, sound and caption files. Files you add in the editor are copied here |
| `timelines/` | One readable JSON file per video |
| `templates/` | Scenes saved to use again |
| `styles/` | Looks saved to use again |
| `renders/` | Finished exports |
| `.clavid/` | Undo history, 50 steps per video, and what you deleted |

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

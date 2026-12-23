# Clavid

**Video your AI agent can edit.** Ask your agent for a video, watch it appear in the editor, and change it by hand.
It all runs on your computer, and there is no account.

![Clavid Editor with a video open](https://raw.githubusercontent.com/anbturki/clavid/main/docs/pictures/editor.webp)

## Start

You need [Bun](https://bun.sh) 1.4 or later and [ffmpeg](https://ffmpeg.org/download.html). Then:

```bash
bunx clavid
```

The first start downloads the browser that draws the videos (about 200 MB). Then the editor opens with an example
video. Your videos are kept in a `Clavid` folder in your home folder; to use another one, name it:

```bash
bunx clavid /path/to/my-videos
```

On a new Linux system, also run `bunx playwright-core@1.63.0 install-deps chromium` once: it installs the system files
the browser needs.

## Connect your AI agent

Clavid prints these settings when it starts. Add them to your agent's MCP settings:

```json
{
  "mcpServers": {
    "clavid": {
      "command": "bunx",
      "args": ["clavid", "mcp"]
    }
  }
}
```

Then ask for something: "Make a 10 second opening title for my channel." Or start from a finished video: "Start from the
logo reveal example, for my bakery." The video shows up in the editor, and you and your agent share one undo history. If you use another folder, add its path after `"mcp"`.

In chat apps that support [MCP Apps](https://github.com/modelcontextprotocol/ext-apps), your agent can also play the
video inside the chat, and it follows every change. Ask: "Show me the video."

## Pictures

| | |
|---|---|
| ![Captions, line by line](https://raw.githubusercontent.com/anbturki/clavid/main/docs/pictures/captions.webp) | ![Every setting that moves over time](https://raw.githubusercontent.com/anbturki/clavid/main/docs/pictures/keyframes.webp) |
| Captions, line by line | Every setting that moves over time |
| ![Add titles, shapes, captions and your own files](https://raw.githubusercontent.com/anbturki/clavid/main/docs/pictures/add.webp) | ![Export to MP4, WebM or GIF](https://raw.githubusercontent.com/anbturki/clavid/main/docs/pictures/export.webp) |
| Add titles, shapes, captions and your own files | Export to MP4, WebM or GIF |
| ![Tall videos for phones](https://raw.githubusercontent.com/anbturki/clavid/main/docs/pictures/tall-video.webp) | ![Light mode](https://raw.githubusercontent.com/anbturki/clavid/main/docs/pictures/light.webp) |
| Tall videos for phones | Light mode |

## The folder

| Folder | What is in it |
|---|---|
| `media/` | Your pictures, clips, sound and caption files. Put them here |
| `timelines/` | One readable JSON file per video |
| `templates/`, `styles/` | Scenes and looks you saved to use again |
| `renders/` | Finished exports |
| `.clavid/` | Undo history, 50 steps per video |

## The parts

You can also use one part by itself:

- [`clavid-engine`](https://github.com/anbturki/clavid/tree/main/packages/engine): turns a video's JSON file into an MP4
- [`clavid-mcp`](https://github.com/anbturki/clavid/tree/main/packages/mcp): the tools your agent uses
- [`clavid-editor`](https://github.com/anbturki/clavid/tree/main/packages/editor): the editor
- [Examples](https://github.com/anbturki/clavid/tree/main/examples): videos to open, change and learn from

What comes next is in the [plan](https://github.com/anbturki/clavid/blob/main/docs/plan.md).

## Safety

- The editor listens on this computer only and refuses requests from other websites.
- Videos load fonts from Google Fonts and nothing else from the web. `--allow-remote-media` lets a video use
  pictures, clips and sound from web addresses.
- Media files are decoded by ffmpeg and Chromium, so only add files you trust.

## Licence

[Apache-2.0](https://github.com/anbturki/clavid/blob/main/LICENSE)

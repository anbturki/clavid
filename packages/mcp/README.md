# Clavid MCP

**Let your AI agent make and edit videos in a folder on your computer.**

An MCP server for [Clavid Engine](https://github.com/anbturki/clavid/tree/main/packages/engine). Your agent builds a video
from titles, shapes, pictures, clips, sound and captions, looks at its own frames, fixes what is wrong and
exports an MP4, WebM or GIF. No account and no upload.

![Short cuts from five videos: a product film, a space battle, a chart, a fantasy battle and a racing trailer](https://raw.githubusercontent.com/anbturki/clavid/main/packages/engine/docs/demo.webp)

Cuts from [Clavid Examples](https://github.com/anbturki/clavid/tree/main/examples). Picture credits are listed there.

> Early release (0.x): tools and file formats may still change.

## Requirements

- [Bun](https://bun.sh) 1.4 or later. Node.js is not supported yet.
- `ffmpeg` and `ffprobe` on your `PATH`
- Chromium for Playwright: `bunx playwright-core@1.63.0 install chromium`

## Connect your agent

Add this to your agent's MCP settings, with a folder of your choice for the videos:

```json
{
  "mcpServers": {
    "clavid": {
      "command": "bunx",
      "args": ["clavid-mcp", "/path/to/my-videos"]
    }
  }
}
```

Then ask for something: "Make a 10 second opening title for my channel."

## The folder

| Folder | What is in it |
|---|---|
| `media/` | Your pictures, clips, sound and caption files. Put them here |
| `timelines/` | One readable JSON file per video. You can edit these too; name new ones with letters, digits, `-` and `_` |
| `templates/` | Scenes saved to use again, one JSON file each |
| `styles/` | Looks saved to use again: colours and fonts, animations and text effects |
| `renders/` | Finished exports |
| `.clavid/` | Undo history, 50 steps per video |

If you change a video by hand, the agent sees that it changed before it edits, and your change can be undone
like any other. To watch and change videos by hand while your agent works, open the same folder in
[Clavid Editor](https://github.com/anbturki/clavid/tree/main/packages/editor): changes take turns and share one undo history.

## Tools

| Job | Tools |
|---|---|
| Learn | `video_guide`, `list_media` |
| Read | `list_videos`, `summarize_video`, `read_video`, `check_video` |
| Change | `start_from_example`, `save_video`, `edit_video`, `undo`, `redo`, `list_history` |
| Reuse | `list_templates`, `read_template`, `save_as_template`, `save_template`, `delete_template`, `list_styles`, `read_style`, `save_style`, `delete_style` |
| Show in the chat | `show_video` |
| See and export | `render_frame`, `start_render`, `get_render`, `cancel_render` |

## The video in the chat

`show_video` plays a video inside the chat, in apps that support
[MCP Apps](https://github.com/modelcontextprotocol/ext-apps). The player follows every change, whether your agent or you
made it. When you pause, your agent learns where, so you can say "change this".

- The files travel through the chat app itself; nothing is served on your network. Fonts come from Google Fonts.
- A file over 24 MB, or one from a web address, does not play in the chat. The editor and exports are not limited.
- In other apps the agent says so, and you can watch in the editor.

## Safety

- Video names cannot contain a path, and media must be inside `media/`.
- Rendering reaches Google Fonts only. Add `--allow-remote-media` to let a video use web addresses.
- Media files are decoded by `ffmpeg` and Chromium, so only add files you trust.

## Development

```bash
bun run typecheck
bun run lint
bun test
```

`CLAVID_FFMPEG`, `CLAVID_FFPROBE` and `CLAVID_CHROMIUM` override the binaries used.

## Licence

Apache-2.0

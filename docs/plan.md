# Plan

One project, one command, no account: a video editor on your own computer that your AI agent can use too.
Each phase is useful by itself and is released before the next one starts.

| Phase | What people get | Done when |
|---|---|---|
| 1. One command | `bunx clavid` sets up the folder and the browser, opens the editor and shows how to connect an agent | A new computer goes from nothing to an exported video with the README alone |
| 2. Edit by hand | Drag, trim, split and add clips; add files by dropping them in; edit settings that move over time | The starter video can be changed and exported without an agent |
| 3. Templates and styles | A library in the folder: save a scene as a template, reuse looks, start from an example | An agent and a person can both save, find and use a template |
| 4. Video in the chat | The agent shows the playing video inside the chat, in apps that support it | A video plays in the chat and follows edits |
| 5. Easier install | An app to download, with nothing else to install | Someone who has never used a terminal can make a video |

## What is left in each phase

**1. One command.** Works on macOS, and the tests also pass on Linux.

- [ ] Try it from nothing on a new Mac, on Linux and on Windows, with only the README

**2. Edit by hand.** You can already change text, colours, sizes, position, timing and sound level, move, trim, split and copy clips, undo,
and export.

- [x] Drag clips along the timeline and to another track, with snapping
- [x] Drag a clip's edges to trim it, split it at the playhead, copy it, delete it, close the gap
- [x] Add titles, shapes, pictures, clips, sound and captions, and add or remove tracks
- [x] Add files by dropping them in, and see everything in `media/`
- [x] Move and resize things directly on the picture
- [x] Edit settings that move over time, lists and gradients
- [x] Keyboard shortcuts for all of these
- [x] Make, rename, copy and delete videos from the list of videos

**3. Templates and styles**

- [x] A library in the folder, in the editor and in the agent's tools
- [x] Save a scene as a template, and fill in its words, pictures and colours when it is used
- [x] Save a look (colours and fonts) and reuse it
- [x] Start a new video from an example

**4. Video in the chat**

- [x] The agent shows the playing video in the chat, and it follows edits
- [ ] Try it in the chat apps people use

**5. Easier install**

- [ ] An app to download for Mac and Windows, with everything inside

## Rules for every phase

- Everything stays in the folder: no account, no database, no server of ours.
- The agent and the editor can do the same things to the same video, with one shared undo.
- Files written by an older version still open.
- Code from any private project is read line by line before it is added here.

## Parts

| Folder | npm package | What it is |
|---|---|---|
| `packages/clavid` | `clavid` | The command that starts everything |
| `packages/engine` | `clavid-engine` | Turns a video's JSON file into an MP4 |
| `packages/mcp` | `clavid-mcp` | The tools an AI agent uses |
| `packages/editor` | `clavid-editor` | The editor in the browser |
| `examples` | not published | Videos to open, change and learn from |

# Clavid Examples

Example videos for [Clavid Engine](https://github.com/anbturki/clavid/tree/main/packages/engine). Each one is a single JSON file: open it, change a word or a colour, and render it again. You can also open them in [Clavid Editor](https://github.com/anbturki/clavid/tree/main/packages/editor) and change them by hand.

| | | |
|---|---|---|
| <a href="videos/blade-of-ash.json"><img src="covers/blade-of-ash.jpg" height="150" alt="Samurai duel in a burning grove"></a><br>**blade-of-ash**<br>Samurai duel in a burning grove<br>1920x1080, 15 s | <a href="videos/blockfall.json"><img src="covers/blockfall.jpg" height="150" alt="Trailer for a falling-block puzzle game"></a><br>**blockfall**<br>Trailer for a falling-block puzzle game<br>1080x1920, 12 s | <a href="videos/chart-race.json"><img src="covers/chart-race.jpg" height="150" alt="Bars racing month by month"></a><br>**chart-race**<br>Bars racing month by month<br>1920x1080, 15 s |
| <a href="videos/crystal-turn.json"><img src="covers/crystal-turn.jpg" height="150" alt="Fantasy crystal guardian"></a><br>**crystal-turn**<br>Fantasy crystal guardian<br>1920x1080, 16 s | <a href="videos/history-timeline.json"><img src="covers/history-timeline.jpg" height="150" alt="The story of the bicycle"></a><br>**history-timeline**<br>The story of the bicycle<br>1920x1080, 30 s | <a href="videos/kinetic-quote.json"><img src="covers/kinetic-quote.jpg" height="150" alt="A quote set in moving type"></a><br>**kinetic-quote**<br>A quote set in moving type<br>1080x1920, 8 s |
| <a href="videos/last-circle.json"><img src="covers/last-circle.jpg" height="150" alt="Trailer for a last-one-standing game"></a><br>**last-circle**<br>Trailer for a last-one-standing game<br>1080x1920, 12 s | <a href="videos/level-up.json"><img src="covers/level-up.jpg" height="150" alt="Pixel-art platform game"></a><br>**level-up**<br>Pixel-art platform game<br>1920x1080, 15 s | <a href="videos/logo-reveal.json"><img src="covers/logo-reveal.jpg" height="150" alt="Logo reveal for a bakery"></a><br>**logo-reveal**<br>Logo reveal for a bakery<br>1080x1080, 5 s |
| <a href="videos/meet-the-team.json"><img src="covers/meet-the-team.jpg" height="150" alt="Team introductions"></a><br>**meet-the-team**<br>Team introductions<br>1080x1080, 13 s | <a href="videos/neon-kart.json"><img src="covers/neon-kart.jpg" height="150" alt="Neon night racing trailer"></a><br>**neon-kart**<br>Neon night racing trailer<br>1920x1080, 15 s | <a href="videos/pocket-wilds.json"><img src="covers/pocket-wilds.jpg" height="150" alt="Creature-collecting game"></a><br>**pocket-wilds**<br>Creature-collecting game<br>1080x1080, 15 s |
| <a href="videos/product-launch.json"><img src="covers/product-launch.jpg" height="150" alt="Launch film for a notes app"></a><br>**product-launch**<br>Launch film for a notes app<br>1920x1080, 30 s | <a href="videos/ramen-60.json"><img src="covers/ramen-60.jpg" height="150" alt="A recipe in short cuts"></a><br>**ramen-60**<br>A recipe in short cuts<br>1080x1920, 12 s | <a href="videos/rival.json"><img src="covers/rival.jpg" height="150" alt="Anime-style rooftop fight"></a><br>**rival**<br>Anime-style rooftop fight<br>1080x1920, 13 s |
| <a href="videos/starfall.json"><img src="covers/starfall.jpg" height="150" alt="Space battle trailer"></a><br>**starfall**<br>Space battle trailer<br>1920x1080, 16 s | <a href="videos/update.json"><img src="covers/update.jpg" height="150" alt="What's new in an app release"></a><br>**update**<br>What's new in an app release<br>1080x1080, 20 s |  |

The names, brands, people and figures in them are made up, apart from the bicycle history.

## Render one

You need [Bun](https://bun.sh) and [ffmpeg](https://ffmpeg.org).

```bash
git clone https://github.com/anbturki/clavid.git
cd clavid/examples
bun install
bunx playwright-core@1.63.0 install chromium
mkdir -p out
bunx clavid-engine render videos/logo-reveal.json out/logo-reveal.mp4
```

For one frame as a picture:

```bash
bunx clavid-engine still videos/logo-reveal.json out/logo-reveal.png --frame 90
```

The videos have no sound. Fonts load from Google Fonts, so rendering needs a connection.

## Small parts

`components/` holds short clips that each show one thing: `camera`, `counter`, `shapes`, `text` and `transitions`. They are a good place to start reading.

## Let your AI agent edit them

Copy a file from `videos/`, with any pictures it uses, into the `timelines/` and `media/` folders of [Clavid MCP](https://github.com/anbturki/clavid/tree/main/packages/mcp) and ask your agent for a change.

## Licence

The videos are [Apache-2.0](LICENSE). The pictures keep their own terms, listed in [CREDITS.md](CREDITS.md).

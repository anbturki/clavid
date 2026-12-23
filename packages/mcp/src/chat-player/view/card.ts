import type { App } from "@modelcontextprotocol/ext-apps";
import { type EmbeddedPlayerState, mountEmbeddedPlayer } from "clavid-engine/embed";
import type { Timeline } from "clavid-engine/timeline";
import type { Shown } from "../protocol";
import { COPY } from "./copy";
import { el, formatTime, iconButton } from "./dom";
import { createSource, type LoadedVideo } from "./source";

const CHECK_MS = 2_000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export type Screen = {
  canFill: () => boolean;
  isFull: () => boolean;
  toggle: () => Promise<void>;
};

const labelsAt = (timeline: Timeline, frame: number) =>
  timeline.tracks
    .filter((track) => !track.hidden)
    .flatMap((track) => track.clips)
    .filter((clip) => frame >= clip.start && frame < clip.start + clip.duration)
    .map((clip) => `"${clip.label ?? clip.id}"`);

/** One video in the chat: it plays, and shows each new revision while the card is on screen. */
export const showCard = (root: HTMLElement, app: App, shown: Shown, screen: Screen) => {
  const source = createSource(app, shown.name);
  const box = el("div", "box");
  box.style.setProperty("--aspect", String(shown.width / shown.height));
  const stage = el("div", "stage");
  box.append(stage);
  const status = el("div", "status", COPY.loading);
  status.setAttribute("role", "status");

  const player = mountEmbeddedPlayer(stage);
  let state: EmbeddedPlayerState | undefined;
  let current: LoadedVideo | undefined;

  const tellAgent = async () => {
    if (!state || !current || !app.getHostCapabilities()?.updateModelContext) return;
    const text = COPY.pausedAt(shown.name, state.frame, labelsAt(current.timeline, state.frame));
    await app.updateModelContext({ content: [{ type: "text", text }] });
  };

  const play = iconButton(() => {
    if (!state?.playing) return player.play();
    player.pause();
    void tellAgent().catch(() => undefined);
  });
  const sound = iconButton(() => player.setMuted(!state?.muted));
  const position = el("input", "position");
  position.type = "range";
  position.min = "0";
  position.setAttribute("aria-label", COPY.position);
  position.addEventListener("input", () => player.seek(Number(position.value)));
  const time = el("span", "time");
  const full = iconButton(() => void screen.toggle().then(drawFull, () => undefined));
  const drawFull = () => {
    if (screen.isFull()) full.set("exitFullscreen", COPY.exitFullscreen);
    else full.set("fullscreen", COPY.fullscreen);
  };
  drawFull();
  full.button.hidden = !screen.canFill();
  const controls = el("div", "controls");
  controls.append(play.button, position, time, sound.button, full.button);
  root.replaceChildren(box, controls, status);

  const say = (text: string) => {
    status.textContent = text;
  };
  const problemWith = ({ files }: LoadedVideo) => {
    const tooBig = files.filter((file) => file.tooBig).map((file) => file.name);
    if (tooBig.length > 0) return COPY.tooBig(tooBig);
    return state?.blockedAssets.length ? COPY.webFiles : "";
  };

  player.onState((next) => {
    state = next;
    if (next.playing) play.set("pause", COPY.pause);
    else play.set("play", COPY.play);
    if (next.muted) sound.set("soundOff", COPY.soundOn);
    else sound.set("soundOn", COPY.soundOff);
    position.max = String(next.durationInFrames - 1);
    position.value = String(next.frame);
    const played = next.frame / Math.max(1, next.durationInFrames - 1);
    position.style.setProperty("--played", `${played * 100}%`);
    time.textContent = `${formatTime(next.frame, next.fps)} / ${formatTime(next.durationInFrames, next.fps)}`;
  });

  const showNewest = async () => {
    const next = await source.video(current?.revision);
    if (!next) return;
    const sources = await source.files(next.files, (percent) => say(COPY.loadingFiles(percent)));
    const isFirst = current === undefined;
    current = next;
    box.style.setProperty("--aspect", String(next.timeline.width / next.timeline.height));
    player.load({
      timeline: next.timeline,
      sources,
      frame: isFirst ? (shown.frame ?? 0) : undefined,
      autoplay: isFirst ? !window.matchMedia(REDUCED_MOTION).matches : undefined,
    });
    root.dataset.revision = String(next.revision);
    say(problemWith(next) || (isFirst ? "" : COPY.updated));
  };

  let onScreen = true;
  const observer = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
  });
  observer.observe(root);

  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const follow = async () => {
    if (onScreen && !document.hidden)
      await showNewest().catch(() => say(current ? COPY.cannotUpdate : COPY.cannotLoad));
    if (!stopped) timer = setTimeout(follow, CHECK_MS);
  };
  void follow();

  return () => {
    stopped = true;
    clearTimeout(timer);
    observer.disconnect();
    player.destroy();
  };
};

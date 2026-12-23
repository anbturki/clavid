import path from "node:path";
import {
  CLIP_KIND,
  type Element,
  freeId,
  layoutOf,
  type OpCall,
  type OpContext,
  PLATFORM_STYLE_ASSETS,
  STYLE_ASSET_KIND,
  type StyleAsset,
  styleAssetProblems,
  styleAssetSchema,
  type TemplateSnapshot,
  type Timeline,
  templateInputSchema,
  templateProblems,
} from "clavid-engine";
import { z } from "zod";
import type { Folder } from "./folder";
import { createShelf, NotUsable } from "./shelf";

const NAMED_BY_OP = { insert_template: "templateId", apply_style_asset: "styleAssetId" } as const;
const FIRST_VERSION = 1;

const assetsSchema = z.record(z.string().min(1), z.strictObject({ src: z.string().min(1) }));

/** A saved scene, with the files its pictures and clips come from. */
export const savedTemplateSchema = templateInputSchema.extend({
  assets: assetsSchema
    .default({})
    .describe("The media files its elements use, by asset id, like a video's own assets"),
});
export type SavedTemplate = z.infer<typeof savedTemplateSchema>;

/** A saved look: a theme (colours and fonts for a whole video), an animation, a text effect, an icon or a font. */
export const savedStyleSchema = z.strictObject({
  kind: z.enum(STYLE_ASSET_KIND),
  name: z.string().trim().min(1).max(120),
  data: z.record(z.string(), z.unknown()),
});
export type SavedStyle = z.infer<typeof savedStyleSchema>;

const parsed = <T>(schema: z.ZodType<T>, input: unknown): T => {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new NotUsable(
    result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
  );
};

const eachElement = (elements: readonly Element[], change: (element: Element) => Element) =>
  elements.map((element): Element => {
    const next = change(element);
    if (!next.children) return next;
    return { ...next, children: eachElement(next.children, change) };
  });

const assetOf = (props: Readonly<Record<string, unknown>>) =>
  typeof props.asset === "string" ? props.asset : undefined;

const usedAssets = (template: Pick<SavedTemplate, "elements" | "variations">) => {
  const used = new Set<string>();
  const note = (props: Readonly<Record<string, unknown>>) => {
    const asset = assetOf(props);
    if (asset !== undefined) used.add(asset);
  };
  eachElement(template.elements, (element) => {
    note(element.props);
    return element;
  });
  for (const { props } of template.variations) Object.values(props).forEach(note);
  return used;
};

const checkedTemplate = (input: unknown): SavedTemplate => {
  const { assets, ...content } = parsed(savedTemplateSchema, input);
  const { errors } = templateProblems(content);
  const missing = [...usedAssets(content)]
    .filter((id) => assets[id] === undefined)
    .map((id) => ({ path: `assets.${id}`, message: "name the media file this asset is" }));
  const problems = [...errors, ...missing];
  if (problems.length > 0) throw new NotUsable(problems);
  return { ...content, assets };
};

const checkedStyle = (input: unknown): SavedStyle => {
  const style = parsed(savedStyleSchema, input);
  const problems = styleAssetProblems({ ...style, id: style.name });
  if (problems.length > 0) throw new NotUsable(problems);
  return style;
};

const renamed = (template: SavedTemplate, names: ReadonlyMap<string, string>): SavedTemplate => {
  const swap = <P extends Record<string, unknown>>(props: P): P => {
    const next = names.get(assetOf(props) ?? "");
    return next === undefined ? props : { ...props, asset: next };
  };
  return {
    ...template,
    elements: eachElement(template.elements, (e) => ({ ...e, props: swap(e.props) })),
    variations: template.variations.map((variation) => ({
      ...variation,
      props: Object.fromEntries(
        Object.entries(variation.props).map(([id, props]) => [id, swap(props)]),
      ),
    })),
  };
};

const namedIn = (calls: readonly OpCall[], op: keyof typeof NAMED_BY_OP) => {
  const wanted = z.looseObject({ [NAMED_BY_OP[op]]: z.string() });
  const ids = calls.flatMap((call) => {
    if (call.op !== op) return [];
    const input = wanted.safeParse(call.input);
    return input.success ? [String(input.data[NAMED_BY_OP[op]])] : [];
  });
  return [...new Set(ids)];
};

const assetIdsSetBy = (calls: readonly OpCall[]) =>
  calls.flatMap(({ op, input }) => {
    if (op !== "set_asset") return [];
    const named = z.looseObject({ assetId: z.string() }).safeParse(input);
    return named.success ? [named.data.assetId] : [];
  });

/** The saved scenes and looks of a folder, one file each in `templates/` and `styles/`. */
export const createLibrary = (folder: Folder) => {
  const templates = createShelf<SavedTemplate>({
    dir: folder.templates,
    deleted: folder.deleted,
    lock: path.join(folder.history, "library.lock"),
    what: "template",
    check: checkedTemplate,
  });
  const styles = createShelf<SavedStyle>({
    dir: folder.styles,
    deleted: folder.deleted,
    lock: path.join(folder.history, "library.lock"),
    what: "style",
    check: checkedStyle,
  });

  const styleById = (id: string): StyleAsset | undefined => {
    const builtIn = PLATFORM_STYLE_ASSETS.find((asset) => asset.id === id);
    if (builtIn) return builtIn;
    const own = styles.find(id);
    return own && styleAssetSchema.parse({ ...own, id });
  };

  /**
   * What edits that use the library need: the scenes and looks they name, and the video with the scenes' files added.
   * A file the video already has is shared; an asset id it uses for another file is renamed in the scene.
   */
  const forEdits = (timeline: Timeline, calls: readonly OpCall[]) => {
    const assets = { ...timeline.assets };
    const taken = new Set([...Object.keys(assets), ...assetIdsSetBy(calls)]);
    const bring = (template: SavedTemplate) => {
      const names = new Map<string, string>();
      for (const id of usedAssets(template)) {
        const file = template.assets[id];
        if (!file) continue;
        const [known] = Object.entries(assets).find(([, { src }]) => src === file.src) ?? [];
        const name = known ?? freeId(taken, id);
        taken.add(name);
        assets[name] = assets[name] ?? { src: file.src };
        names.set(id, name);
      }
      return renamed(template, names);
    };

    const found = namedIn(calls, "insert_template").flatMap((id) => {
      const saved = templates.find(id);
      if (!saved) return [];
      const { assets: _files, description: _d, tags: _t, ...content } = bring(saved);
      const snapshot: TemplateSnapshot = { ...content, id, version: FIRST_VERSION };
      return [[id, snapshot] as const];
    });
    const looks = namedIn(calls, "apply_style_asset").flatMap((id) => {
      const style = styleById(id);
      return style ? [[id, style] as const] : [];
    });
    const context: OpContext = { templates: new Map(found), styleAssets: new Map(looks) };
    return { timeline: { ...timeline, assets }, context };
  };

  /** A template made from one scene of a video; `rest` names it and says what changes on each use. */
  const fromScene = (
    timeline: Timeline,
    clipId: string,
    rest: Pick<SavedTemplate, "name"> & Partial<SavedTemplate>,
  ) => {
    const clip = timeline.tracks.flatMap((t) => t.clips).find((c) => c.id === clipId);
    if (clip?.kind !== CLIP_KIND.composition)
      throw new NotUsable([{ path: "clipId", message: `"${clipId}" is not a composition clip` }]);
    const used = usedAssets({ elements: clip.elements, variations: rest.variations ?? [] });
    const assets = Object.fromEntries(
      Object.entries(timeline.assets)
        .filter(([id]) => used.has(id))
        .map(([id, { src }]) => [id, { src }]),
    );
    return templates.save({
      sizes: [layoutOf(timeline.width, timeline.height).aspect],
      ...rest,
      elements: clip.elements,
      vars: clip.vars ?? {},
      duration: clip.duration,
      assets,
    });
  };

  return {
    templates: { ...templates, fromScene },
    styles,
    builtInStyles: PLATFORM_STYLE_ASSETS,
    styleById,
    forEdits,
  };
};
export type Library = ReturnType<typeof createLibrary>;

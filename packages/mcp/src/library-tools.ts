import type { McpServer } from "@modelcontextprotocol/server";
import { ASPECTS } from "clavid-engine";
import { z } from "zod";
import { nameSchema } from "./folder";
import { type Library, savedStyleSchema, savedTemplateSchema } from "./library";
import type { Timelines } from "./timelines";
import { CHANGES, READ_ONLY, REMOVES, type Result } from "./tool-kit";

const SLOTS =
  'Slots name what should change on each use: { name, label, element, property }, for example { "name": "headline", "label": "Headline", "element": "title", "property": "text" }. Labels are plain words anyone understands.';
const STYLE_DATA = `The data depends on the kind. theme: { "tokens": { "accent": "#F5A524", "background": "#07090D", "fontHeading": "Bricolage Grotesque" } }, the same names as a video's theme. font: { "family": "DM Mono" }. icon: { "path": "<SVG path>", "width", "height" }. text_effect: { "layers": [], "props": {} }. animation_preset: { "unit": "element", "phase": "in", "duration", "keyframes": { "<setting>": [{ "at": 0 to 1, "value" }] } }. Read a built-in one with read_style for a full example.`;

const templateId = z.string().min(1).describe("The template's id from list_templates");
const styleId = z.string().min(1).describe("The style's id from list_styles");
const replaces = z
  .string()
  .min(1)
  .optional()
  .describe("The id of the one to replace; left out, a new one is saved");

type ToolParts = {
  timelines: Timelines;
  library: Library;
  answer: (run: () => unknown) => Promise<Result>;
};

/** The scenes and looks saved in the folder, which the person sees in the editor too. */
export const registerLibraryTools = (server: McpServer, parts: ToolParts) => {
  const { timelines, library, answer } = parts;
  const { templates, styles } = library;

  server.registerTool(
    "list_templates",
    {
      title: "List saved scenes",
      description:
        "Scenes saved to use again: id, name, length in frames, the video shapes they fit, and the slots to fill. Place one with the insert_template edit.",
      annotations: READ_ONLY,
    },
    async () =>
      answer(() => {
        const { items, unreadable } = templates.list();
        return {
          templates: items.map(({ id, name, description, tags, duration, sizes, ...rest }) => ({
            id,
            name,
            description,
            tags,
            duration,
            sizes,
            slots: rest.slots,
            variations: rest.variations.map((variation) => variation.name),
          })),
          unreadable,
        };
      }),
  );

  server.registerTool(
    "read_template",
    {
      title: "Read a saved scene",
      description: "A whole template: its elements, variables, slots, variations and media files.",
      inputSchema: z.object({ id: templateId }),
      annotations: READ_ONLY,
    },
    async ({ id }) => answer(() => templates.read(id)),
  );

  server.registerTool(
    "save_as_template",
    {
      title: "Save a scene of a video as a template",
      description: `Copies a composition clip, with the media files it uses, into a new template. The video does not change. ${SLOTS}`,
      inputSchema: z.object({
        video: nameSchema.describe("The video's name"),
        clipId: z.string().min(1).describe("The composition clip to copy"),
        ...savedTemplateSchema.pick({
          name: true,
          description: true,
          tags: true,
          slots: true,
          variations: true,
        }).shape,
        sizes: z
          .array(z.enum(ASPECTS))
          .optional()
          .describe("The video shapes it fits; the video's own shape when left out"),
      }),
      annotations: CHANGES,
    },
    async ({ video, clipId, sizes, ...rest }) =>
      answer(() => {
        const { timeline } = timelines.read(video);
        const fits = sizes ? { ...rest, sizes } : rest;
        return templates.fromScene(timeline, clipId, fits);
      }),
  );

  server.registerTool(
    "save_template",
    {
      title: "Save a template",
      description: `Saves a scene written from scratch, or replaces a saved one completely; videos that already use it keep their own copy. ${SLOTS}`,
      inputSchema: z.object({ id: replaces, template: savedTemplateSchema }),
      annotations: CHANGES,
    },
    async ({ id, template }) => answer(() => templates.save(template, id)),
  );

  server.registerTool(
    "delete_template",
    {
      title: "Delete a template",
      description:
        "Moves a template to the folder's deleted files. Videos that used it keep their copy.",
      inputSchema: z.object({ id: templateId }),
      annotations: REMOVES,
    },
    async ({ id }) => answer(() => templates.remove(id)),
  );

  server.registerTool(
    "list_styles",
    {
      title: "List saved looks",
      description:
        "Looks to use again, the person's own and the built-in ones: themes (colours and fonts for a whole video), animations, text effects, easings, icons and fonts. Use one with the apply_style_asset edit.",
      inputSchema: z.object({ kind: savedStyleSchema.shape.kind.optional() }),
      annotations: READ_ONLY,
    },
    async ({ kind }) =>
      answer(() => {
        const { items, unreadable } = styles.list();
        const all = [
          ...items.map((style) => ({ ...style, builtIn: false })),
          ...library.builtInStyles.map((style) => ({ ...style, builtIn: true })),
        ];
        return {
          styles: all
            .filter((style) => kind === undefined || style.kind === kind)
            .map(({ id, name, kind: styleKind, builtIn }) => ({
              id,
              name,
              kind: styleKind,
              builtIn,
            })),
          unreadable,
        };
      }),
  );

  server.registerTool(
    "read_style",
    {
      title: "Read a saved look",
      description: "A whole look: its kind, name and data.",
      inputSchema: z.object({ id: styleId }),
      annotations: READ_ONLY,
    },
    async ({ id }) => answer(() => library.styleById(id) ?? styles.read(id)),
  );

  server.registerTool(
    "save_style",
    {
      title: "Save a look",
      description: `Saves a look, or replaces a saved one; what it was used on keeps its copy. ${STYLE_DATA}`,
      inputSchema: z.object({ id: replaces, style: savedStyleSchema }),
      annotations: CHANGES,
    },
    async ({ id, style }) => answer(() => styles.save(style, id)),
  );

  server.registerTool(
    "delete_style",
    {
      title: "Delete a look",
      description:
        "Moves a look to the folder's deleted files. What it was used on keeps its copy.",
      inputSchema: z.object({ id: styleId }),
      annotations: REMOVES,
    },
    async ({ id }) => answer(() => styles.remove(id)),
  );
};

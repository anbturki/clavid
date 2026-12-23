import { COLOR_TOKENS, FONT_TOKENS } from "clavid-engine/timeline";
import { FONTS, LOOK_COLOURS, LOOK_FONTS, lookColour, lookFont, lookOp, useLook } from "@/lib/look";
import type { EditVideo } from "@/lib/use-videos";
import { DETAIL_LIST_CLASS, DetailRow } from "../workspace/detail-row";
import { ChoiceField } from "../workspace/fields/choice-field";
import { ColourField } from "../workspace/fields/colour-field";

const fontChoices = (now: string) =>
  [...new Set([...FONTS, now])].map((font) => ({ value: font, label: font }));

/** The video's own colours and fonts; every layer that uses one follows a change. */
export const VideoLook: React.FC<{ onEdit: EditVideo }> = ({ onEdit }) => {
  const look = useLook();
  const change = (token: string, label: string, value: string) =>
    onEdit({ label: `Changed the ${label.toLowerCase()}`, ops: [lookOp(token, value)] });
  return (
    <dl className={DETAIL_LIST_CLASS}>
      {COLOR_TOKENS.map((token) => (
        <DetailRow key={token} label={LOOK_COLOURS[token]}>
          <ColourField
            label={LOOK_COLOURS[token]}
            value={lookColour(look, token)}
            onCommit={(colour) => change(token, LOOK_COLOURS[token], colour)}
          />
        </DetailRow>
      ))}
      {FONT_TOKENS.map((token) => (
        <DetailRow key={token} label={LOOK_FONTS[token]}>
          <ChoiceField
            label={LOOK_FONTS[token]}
            value={lookFont(look, token)}
            choices={fontChoices(lookFont(look, token))}
            onCommit={(font) => change(token, LOOK_FONTS[token], font)}
          />
        </DetailRow>
      ))}
    </dl>
  );
};

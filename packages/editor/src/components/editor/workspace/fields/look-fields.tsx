import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Tooltip,
} from "@anbase/components";
import { COLOR_TOKENS, FONT_TOKENS } from "clavid-engine/timeline";
import { Palette } from "lucide-react";
import { FONTS, LOOK_COLOURS, LOOK_FONTS, lookColour, lookFont, useLook } from "@/lib/look";
import type { LookValue } from "@/lib/setting-field";
import type { Save } from "@/lib/use-draft";
import { ChoiceField } from "./choice-field";

const FROM_LOOK = "look:";
const OWN = "own";
const HINT = "Use a colour of this video's look";

const Swatch: React.FC<{ colour: string }> = ({ colour }) => (
  <span
    aria-hidden
    className="size-3.5 shrink-0 rounded-sm ring-1 ring-border"
    style={{ background: colour }}
  />
);

/** Swaps a colour for one of the look's, so it follows when the look changes. */
export const LookColourMenu: React.FC<{ label: string; onPick: Save<LookValue> }> = ({
  label,
  onPick,
}) => {
  const look = useLook();
  return (
    <DropdownMenu>
      <Tooltip content={HINT}>
        <DropdownMenuTrigger asChild>
          <Button size="icon-xs" variant="ghost" aria-label={`${HINT} for ${label.toLowerCase()}`}>
            <Palette />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="end">
        {COLOR_TOKENS.map((token) => (
          <DropdownMenuItem key={token} onSelect={() => void onPick({ token })}>
            <Swatch colour={lookColour(look, token)} />
            {LOOK_COLOURS[token]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/** A colour that follows the look: pick another of its colours, or let go and keep the colour as it is now. */
export const LookColourField: React.FC<{
  label: string;
  value: LookValue;
  onCommit: Save<LookValue | string>;
}> = ({ label, value, onCommit }) => {
  const look = useLook();
  const colour = lookColour(look, value.token);
  const known = COLOR_TOKENS.some((token) => token === value.token);
  const choices = [
    ...(known ? [] : [{ value: value.token, label: value.token }]),
    ...COLOR_TOKENS.map((token) => ({ value: token as string, label: LOOK_COLOURS[token] })),
    { value: OWN, label: "Its own colour" },
  ];
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Swatch colour={colour} />
      <ChoiceField
        label={label}
        value={value.token}
        choices={choices}
        onCommit={(picked) => onCommit(picked === OWN ? colour : { token: picked })}
      />
    </span>
  );
};

/** One of the look's two fonts, or a font of its own. */
export const FontField: React.FC<{
  label: string;
  value: LookValue | string;
  onCommit: Save<LookValue | string>;
}> = ({ label, value, onCommit }) => {
  const look = useLook();
  const now = typeof value === "string" ? value : `${FROM_LOOK}${value.token}`;
  const fromLook = FONT_TOKENS.map((token) => ({
    value: `${FROM_LOOK}${token}`,
    label: `${LOOK_FONTS[token]} (${lookFont(look, token)})`,
  }));
  const families = FONTS.map((font) => ({ value: font as string, label: font as string }));
  const choices = [...fromLook, ...families];
  if (!choices.some((choice) => choice.value === now)) choices.push({ value: now, label: now });
  return (
    <ChoiceField
      label={label}
      value={now}
      choices={choices}
      onCommit={(picked) =>
        onCommit(picked.startsWith(FROM_LOOK) ? { token: picked.slice(FROM_LOOK.length) } : picked)
      }
    />
  );
};

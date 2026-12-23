import type { SummaryItem } from "@/components/editor/workspace/settings-summary";
import { humanize } from "./glossary";

type Variable = { value: unknown; label?: string };

/** A composition's values as label and value pairs, each named by its label or in words. */
export const variableItems = (vars: Readonly<Record<string, Variable>> = {}): SummaryItem[] =>
  Object.entries(vars).map(([name, variable]) => ({
    key: name,
    label: variable.label ?? humanize(name),
    value: variable.value,
  }));

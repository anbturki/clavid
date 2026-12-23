const HEX_COLOUR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const Value: React.FC<{ value: unknown }> = ({ value }) => {
  if (typeof value === "string" && HEX_COLOUR.test(value)) {
    return (
      <span className="flex items-center gap-1.5">
        <span
          className="size-3.5 shrink-0 rounded-sm ring-1 ring-border"
          style={{ background: value }}
        />
        {value}
      </span>
    );
  }
  if (typeof value === "string")
    return <span className="line-clamp-2 break-words">{value === "" ? "Empty" : value}</span>;
  if (typeof value === "number") return <span className="tabular-nums">{value}</span>;
  if (typeof value === "boolean") return <span>{value ? "On" : "Off"}</span>;
  if (Array.isArray(value)) return <span>{count(value.length, "item", "items")}</span>;
  if (isRecord(value))
    return <span>{count(Object.keys(value).length, "setting", "settings")}</span>;
  return <span className="text-muted-foreground">Not set</span>;
};

export type SummaryItem = { key: string; label: string; value: unknown };

/** Label and value pairs; nothing here can be changed. */
export const SettingsSummary: React.FC<{ items: readonly SummaryItem[] }> = ({ items }) => {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">No values.</p>;
  return (
    <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-2 text-sm">
      {items.map((item) => (
        <div key={item.key} className="contents">
          <dt className="truncate text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0">
            <Value value={item.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
};

import { ACTOR_KIND, type ActorKind } from "clavid-engine/constants";
import { Bot, FileText, type LucideIcon, Settings, User } from "lucide-react";
import type { VideoHistory } from "@/lib/api";
import { timeAgo } from "@/lib/time-ago";

const ACTORS: Record<ActorKind, { name: string; icon: LucideIcon }> = {
  [ACTOR_KIND.user]: { name: "You", icon: User },
  [ACTOR_KIND.agent]: { name: "Agent", icon: Bot },
  [ACTOR_KIND.system]: { name: "Clavid", icon: Settings },
  [ACTOR_KIND.file]: { name: "Another app", icon: FileText },
};

const EMPTY = "No changes yet.";

/** Steps newest first: who made each one, what it did and when. */
export const HistoryList: React.FC<{ steps: VideoHistory["steps"] }> = ({ steps }) => {
  if (steps.length === 0)
    return (
      <p className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
        {EMPTY}
      </p>
    );
  const numbered = steps.map((step, index) => ({ ...step, number: steps.length - index }));
  return (
    <ol className="flex flex-col">
      {numbered.map((step) => {
        const actor = ACTORS[step.by];
        return (
          <li
            key={step.number}
            className="flex items-start gap-3 border-b px-3 py-2.5 text-sm last:border-b-0"
          >
            <actor.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate first-letter:uppercase">{step.label}</span>
              <span className="text-xs text-muted-foreground">
                {actor.name}, {timeAgo(Date.parse(step.at))}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
};

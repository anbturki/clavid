import { Button, Input } from "@anbase/components";
import { useId, useState } from "react";
import { videoName } from "@/lib/use-video-files";
import { userMessage } from "@/lib/user-message";

const UNUSABLE = "Use at least one English letter or number, so it can be a file name.";

/** Asks for a video's name, with what else the dialog needs under it. */
export const NameForm: React.FC<{
  start: string;
  action: string;
  error: unknown;
  busy: boolean;
  children?: React.ReactNode;
  onSubmit: (name: string) => void;
}> = ({ start, action, error, busy, children, onSubmit }) => {
  const [typed, setTyped] = useState(start);
  const id = useId();
  const name = videoName(typed);
  const unusable = typed.trim() !== "" && name === "" ? UNUSABLE : undefined;
  const problem = unusable ?? (error ? userMessage(error) : undefined);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (name !== "" && !busy) onSubmit(name);
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          Name
        </label>
        <Input
          id={id}
          autoFocus
          value={typed}
          aria-invalid={problem !== undefined}
          aria-describedby={`${id}-problem`}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setTyped(event.target.value)}
        />
        <p id={`${id}-problem`} role="alert" className="text-xs text-destructive empty:hidden">
          {problem}
        </p>
      </div>
      {children}
      <Button type="submit" disabled={name === "" || busy} className="self-end">
        {action}
      </Button>
    </form>
  );
};

import { Button, Input } from "@anbase/components";
import { useId, useState } from "react";
import { userMessage } from "@/lib/user-message";

const LONGEST_NAME = 120;

/** Names something for the library, with what else the dialog asks under the name. */
export const SaveForm: React.FC<{
  start: string;
  error: unknown;
  busy: boolean;
  children?: React.ReactNode;
  onSave: (name: string) => void;
}> = ({ start, error, busy, children, onSave }) => {
  const [typed, setTyped] = useState(start);
  const id = useId();
  const name = typed.trim();
  return (
    <form
      className="flex min-h-0 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (name !== "" && !busy) onSave(name);
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          Name
        </label>
        <Input
          id={id}
          autoFocus
          maxLength={LONGEST_NAME}
          value={typed}
          aria-describedby={`${id}-problem`}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setTyped(event.target.value)}
        />
        <p id={`${id}-problem`} role="alert" className="text-xs text-destructive empty:hidden">
          {error ? userMessage(error) : undefined}
        </p>
      </div>
      {children}
      <Button type="submit" disabled={name === "" || busy} className="self-end">
        Save
      </Button>
    </form>
  );
};

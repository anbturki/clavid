import { useRef, useState } from "react";

export type Save<T> = (value: T) => Promise<void>;

/**
 * What a person is typing or dragging, until it is saved. The draft wins over changes arriving from an agent, is sent
 * once, and gives way to the saved value when the save settles, so a refused change never stays on screen.
 */
export const useDraft = <T extends string | number | object>(saved: T, save: Save<T>) => {
  const [draft, setDraft] = useState<T>();
  const sending = useRef<T>(undefined);

  const commit = async (value = draft) => {
    if (value === undefined || value === sending.current) return;
    if (value === saved) {
      setDraft(undefined);
      return;
    }
    sending.current = value;
    setDraft(value);
    await save(value);
    if (sending.current === value) sending.current = undefined;
    setDraft((now) => (now === value ? undefined : now));
  };

  return { value: draft ?? saved, change: setDraft, commit, reset: () => setDraft(undefined) };
};

import { toast } from "@anbase/components/toast";
import type { Timeline } from "clavid-engine/timeline";
import { useState } from "react";
import { api } from "@/lib/api";
import { stillFileName } from "@/lib/still";
import { userMessage } from "@/lib/user-message";

const download = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

/** Renders one frame at the video's own size, the same way the export does, and saves it as a JPEG. */
export const useSaveStill = (name: string, timeline: Timeline) => {
  const [saving, setSaving] = useState(false);
  const save = async (frame: number) => {
    setSaving(true);
    try {
      download(await api.still(name, frame), stillFileName(name, frame, timeline.fps));
      toast.success("Frame saved to your downloads.");
    } catch (error) {
      toast.error(`Couldn't save this frame. ${userMessage(error)}`);
    } finally {
      setSaving(false);
    }
  };
  return { saving, save };
};

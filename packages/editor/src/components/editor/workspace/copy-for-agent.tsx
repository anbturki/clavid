import { Button } from "@anbase/components";
import { toast } from "@anbase/components/toast";
import { Copy } from "lucide-react";

export const COPY_FOR_AGENT = "Copy for your agent";

export const copyForAgent = async (text: string, agent: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`Copied. Paste it into ${agent}.`);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it yourself.");
  }
};

export const CopyForAgentButton: React.FC<{ text: string; agent: string }> = ({ text, agent }) => (
  <div className="border-t p-3">
    <Button
      variant="outline"
      size="sm"
      className="w-full"
      onClick={() => copyForAgent(text, agent)}
    >
      <Copy aria-hidden />
      {COPY_FOR_AGENT}
    </Button>
  </div>
);

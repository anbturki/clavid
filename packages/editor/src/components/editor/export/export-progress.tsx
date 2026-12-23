import { Button, Progress } from "@anbase/components";
import { toast } from "@anbase/components/toast";
import { cn } from "@anbase/ui";
import type { RenderStatus } from "clavid-mcp/workspace";
import { CircleAlert, CircleCheck, Download, LoaderCircle, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, api, type RenderState } from "@/lib/api";
import { EXPORT_STATUS } from "@/lib/export-status";
import { userMessage } from "@/lib/user-message";

const POLL_MS = 1000;

const finished = (job: RenderState) =>
  job.status === EXPORT_STATUS.done ||
  job.status === EXPORT_STATUS.failed ||
  job.status === EXPORT_STATUS.cancelled;

const WORKING = { icon: LoaderCircle, className: "animate-spin text-primary" };
const STOPPED = { icon: CircleAlert, className: "text-destructive" };

const STATUS_LOOK: { readonly [K in RenderStatus]: { icon: LucideIcon; className: string } } = {
  queued: WORKING,
  running: WORKING,
  done: { icon: CircleCheck, className: "text-emerald-500" },
  failed: STOPPED,
  cancelled: STOPPED,
};

/** The server forgets exports when it restarts; any other failed check is tried again. */
const afterFailedCheck = (job: RenderState, error: unknown): RenderState => {
  if (error instanceof ApiError) return { ...job, status: EXPORT_STATUS.failed };
  return { ...job };
};

const showProblem = (error: unknown) => toast.error(userMessage(error));

const percentOf = (job: RenderState) =>
  job.total > 0 ? Math.round((job.done / job.total) * 100) : 0;

const statusLine = (job: RenderState) => {
  switch (job.status) {
    case EXPORT_STATUS.queued:
      return "Waiting to start…";
    case EXPORT_STATUS.running:
      return `Rendering frame ${job.done} of ${job.total}`;
    case EXPORT_STATUS.done:
      return "Your export is ready. It is also in the renders folder.";
    case EXPORT_STATUS.failed:
      return "The export stopped. Try again.";
    case EXPORT_STATUS.cancelled:
      return "Export cancelled.";
  }
};

/** Follows one export until it finishes; it keeps going into the renders folder if the dialog closes. */
export const ExportProgress: React.FC<{
  job: RenderState;
  fileName: string;
  onAgain: () => void;
}> = ({ job: started, fileName, onAgain }) => {
  const [job, setJob] = useState(started);

  useEffect(() => {
    if (finished(job)) return;
    const timer = setTimeout(() => {
      api.export(job.id).then(setJob, (error) => setJob(afterFailedCheck(job, error)));
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [job]);

  const done = job.status === EXPORT_STATUS.done;
  const stopped = job.status === EXPORT_STATUS.failed || job.status === EXPORT_STATUS.cancelled;
  const look = STATUS_LOOK[job.status];
  return (
    <div className="flex flex-col gap-4 px-5 py-6">
      <div className="flex items-center gap-3">
        <look.icon className={cn("size-5 shrink-0", look.className)} aria-hidden />
        <p className="text-sm font-medium" aria-live="polite">
          {statusLine(job)}
        </p>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">
          {percentOf(job)}%
        </span>
      </div>
      <Progress value={percentOf(job)} aria-label="Export progress" />
      <div className="flex items-center justify-end gap-2">
        {stopped && (
          <Button size="sm" variant="outline" onClick={onAgain}>
            Change settings
          </Button>
        )}
        {!finished(job) && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => api.cancelExport(job.id).then(setJob, showProblem)}
          >
            Cancel export
          </Button>
        )}
        {done && (
          <Button asChild size="sm">
            <a href={api.exportFileUrl(job.id)} download={fileName}>
              <Download />
              Download
            </a>
          </Button>
        )}
      </div>
    </div>
  );
};

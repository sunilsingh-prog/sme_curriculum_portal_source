import { trpc } from "@/lib/trpc";
import { AlertTriangle, CalendarClock, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";

function getTimeRemaining(deadline: Date) {
  const total = deadline.getTime() - Date.now();
  if (total <= 0) return null;
  const days = Math.floor(total / (1000 * 60 * 60 * 24));
  const hours = Math.floor((total % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((total % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((total % (1000 * 60)) / 1000);
  return { days, hours, minutes, seconds, total };
}

function CountdownUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <span
        className="text-xl font-bold tabular-nums leading-none"
        style={{ color: "oklch(0.28 0.08 258)" }}
      >
        {String(value).padStart(2, "0")}
      </span>
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground mt-0.5">{label}</span>
    </div>
  );
}

export default function DeadlineBanner() {
  const { data } = trpc.deadline.useQuery();
  const [remaining, setRemaining] = useState<ReturnType<typeof getTimeRemaining>>(null);

  useEffect(() => {
    if (!data) return;
    const deadline = new Date(data.deadline);
    const update = () => setRemaining(getTimeRemaining(deadline));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [data]);

  if (!data) return null;

  // Force-open override — show a green "Extended / Reopened" notice
  if (data.isOpenOverride === true) {
    return (
      <div
        className="rounded-xl px-5 py-4 flex items-center gap-3 mb-6 border"
        style={{
          background: "oklch(0.95 0.08 145 / 0.12)",
          borderColor: "oklch(0.55 0.18 145 / 0.3)",
        }}
      >
        <CheckCircle2 size={18} style={{ color: "oklch(0.45 0.18 145)", flexShrink: 0 }} />
        <div>
          <p className="text-sm font-semibold" style={{ color: "oklch(0.35 0.15 145)" }}>
            Submission Window Reopened
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            The Curriculum Innovation Committee has extended the submission window. Original deadline was{" "}
            <strong>{data.label}</strong>.
          </p>
        </div>
      </div>
    );
  }

  // Deadline has passed
  if (data.isPast) {
    return (
      <div
        className="rounded-xl px-5 py-4 flex items-center gap-3 mb-6 border"
        style={{
          background: "oklch(0.95 0.07 25 / 0.12)",
          borderColor: "oklch(0.55 0.22 25 / 0.3)",
        }}
      >
        <AlertTriangle size={18} style={{ color: "oklch(0.55 0.22 25)", flexShrink: 0 }} />
        <div>
          <p className="text-sm font-semibold" style={{ color: "oklch(0.40 0.18 25)" }}>
            Submission Window Closed
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            The deadline for submissions to the Curriculum Innovation Committee was{" "}
            <strong>{data.label}</strong>. No new submissions are being accepted.
          </p>
        </div>
      </div>
    );
  }

  // Deadline is approaching (≤ 7 days) — amber warning
  const isUrgent = remaining && remaining.days <= 7;

  return (
    <div
      className="rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-4 mb-6 border"
      style={
        isUrgent
          ? { background: "oklch(0.97 0.06 76 / 0.15)", borderColor: "oklch(0.73 0.15 76 / 0.4)" }
          : { background: "oklch(0.28 0.08 258 / 0.05)", borderColor: "oklch(0.28 0.08 258 / 0.2)" }
      }
    >
      <div className="flex items-center gap-3 flex-1">
        <CalendarClock
          size={18}
          style={{ color: isUrgent ? "oklch(0.60 0.13 76)" : "oklch(0.28 0.08 258)", flexShrink: 0 }}
        />
        <div>
          <p
            className="text-sm font-semibold"
            style={{ color: isUrgent ? "oklch(0.45 0.13 76)" : "oklch(0.28 0.08 258)" }}
          >
            {isUrgent ? "Deadline Approaching" : "Submission Deadline"}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Submissions to the Curriculum Innovation Committee close on{" "}
            <strong>{data.label}</strong>.
          </p>
        </div>
      </div>

      {/* Countdown */}
      {remaining && (
        <div className="flex items-center gap-3 shrink-0">
          <CountdownUnit value={remaining.days} label="days" />
          <span className="text-muted-foreground font-bold text-lg mb-3">:</span>
          <CountdownUnit value={remaining.hours} label="hrs" />
          <span className="text-muted-foreground font-bold text-lg mb-3">:</span>
          <CountdownUnit value={remaining.minutes} label="min" />
          <span className="text-muted-foreground font-bold text-lg mb-3">:</span>
          <CountdownUnit value={remaining.seconds} label="sec" />
        </div>
      )}
    </div>
  );
}

import PortalLayout from "@/components/PortalLayout";
import DeadlineBanner from "@/components/DeadlineBanner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BookOpen, Clock, Eye, CheckCircle2, XCircle, Plus, FileEdit, Trash2, Layers, RefreshCw } from "lucide-react";
import { useLocation } from "wouter";
import { useState } from "react";
import { toast } from "sonner";

const STATUS_CONFIG = {
  draft: { label: "Draft", icon: <FileEdit size={13} />, className: "bg-slate-50 text-slate-600 border-slate-200" },
  pending: { label: "Pending", icon: <Clock size={13} />, className: "bg-amber-50 text-amber-700 border-amber-200" },
  under_review: { label: "Under Review", icon: <Eye size={13} />, className: "bg-blue-50 text-blue-700 border-blue-200" },
  approved: { label: "Approved", icon: <CheckCircle2 size={13} />, className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  rejected: { label: "Rejected", icon: <XCircle size={13} />, className: "bg-red-50 text-red-700 border-red-200" },
  revision_requested: { label: "Revision Requested", icon: <RefreshCw size={13} />, className: "bg-purple-50 text-purple-700 border-purple-200" },
} as const;

type Status = keyof typeof STATUS_CONFIG;

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as Status] ?? STATUS_CONFIG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.className}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

export default function Submissions() {
  const [, navigate] = useLocation();
  const [withdrawTarget, setWithdrawTarget] = useState<{ id: number; title: string } | null>(null);
  const utils = trpc.useUtils();
  const { data: submissions, isLoading } = trpc.submissions.mySubmissions.useQuery();
  const { data: deadlineData } = trpc.deadline.useQuery();
  const isDeadlinePast = deadlineData?.isPast ?? false;

  const withdrawMutation = trpc.submissions.withdraw.useMutation({
    onSuccess: () => {
      toast.success("Submission withdrawn successfully.");
      utils.submissions.mySubmissions.invalidate();
      utils.submissions.getDraft.invalidate();
      setWithdrawTarget(null);
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to withdraw submission.");
      setWithdrawTarget(null);
    },
  });

  return (
    <PortalLayout title="Course Submissions">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Playfair Display', serif" }}>
            Course Submissions
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            All your submissions to the Curriculum Innovation Committee.
          </p>
        </div>
        <Button
          onClick={() => navigate("/submissions/new")}
          disabled={isDeadlinePast}
          className="gap-2"
          style={isDeadlinePast ? {} : { background: "oklch(0.28 0.08 258)", color: "white" }}
          title={isDeadlinePast ? "The submission window has closed" : undefined}
        >
          <Plus size={15} />
          New Submission
        </Button>
      </div>

      <DeadlineBanner />

      {isLoading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">Loading…</div>
      ) : !submissions || submissions.length === 0 ? (
        <Card className="border-border shadow-sm">
          <CardContent className="p-16 text-center">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
              style={{ background: "oklch(0.28 0.08 258 / 0.08)" }}
            >
              <BookOpen size={28} style={{ color: "oklch(0.28 0.08 258)" }} />
            </div>
            <p className="text-lg font-semibold text-foreground mb-2">No submissions yet</p>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
              Submit your first course proposal to the Curriculum Innovation Committee.
            </p>
            <Button
              onClick={() => navigate("/submissions/new")}
              style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
            >
              Create First Submission
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {submissions.map((s) => (
            <Card
              key={s.id}
              className="border-border shadow-sm hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => navigate(`/submissions/${s.id}`)}
            >
              <CardContent className="p-5 flex items-center gap-4">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: "oklch(0.28 0.08 258 / 0.08)" }}
                >
                  <BookOpen size={18} style={{ color: "oklch(0.28 0.08 258)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-foreground">{s.courseTitle}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {s.courseCode} · {s.department} · {s.semester}
                      </p>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="flex items-center gap-3 mt-2 flex-wrap">
                    <p className="text-xs text-muted-foreground">
                      {s.status === "draft"
                        ? `Draft — Step ${s.currentStep ?? 1} of 5`
                        : `Submitted ${new Date(s.submittedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`}
                    </p>
                    {(s.componentCount ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                        <Layers size={11} />
                        {s.componentCount} {s.componentCount === 1 ? "component" : "components"}
                      </span>
                    )}
                  </div>
                </div>
                {/* Action buttons — stop propagation so card click doesn't fire */}
                <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {s.status === "draft" && (
                    <Button
                      size="sm"
                      onClick={() => navigate(`/submissions/${s.id}/resume`)}
                      className="gap-1.5 text-xs"
                      style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
                    >
                      <FileEdit size={13} /> Resume
                    </Button>
                  )}
                  {(s.status === "pending" || s.status === "draft") && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setWithdrawTarget({ id: s.id, title: s.courseTitle ?? "this submission" })}
                      className="gap-1.5 text-xs text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 size={13} /> Withdraw
                    </Button>
                  )}
                  {s.status === "revision_requested" && (
                    <Button
                      size="sm"
                      onClick={() => navigate(`/submissions/${s.id}`)}
                      className="gap-1.5 text-xs"
                      style={{ background: "oklch(0.55 0.18 295)", color: "white" }}
                    >
                      <RefreshCw size={13} /> View & Revise
                    </Button>
                  )}
                  {s.status !== "draft" && s.status !== "pending" && s.status !== "revision_requested" && (
                    <Eye size={16} className="text-muted-foreground" />
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Withdraw Confirmation Dialog */}
      <AlertDialog open={!!withdrawTarget} onOpenChange={(open) => { if (!open) setWithdrawTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw this submission?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{withdrawTarget?.title}</strong> from the Curriculum Innovation Committee portal.
              This action cannot be undone. You may re-submit before the deadline if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => withdrawTarget && withdrawMutation.mutate({ submissionId: withdrawTarget.id })}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {withdrawMutation.isPending ? "Withdrawing…" : "Yes, Withdraw"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PortalLayout>
  );
}

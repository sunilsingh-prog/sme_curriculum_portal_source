import PortalLayout from "@/components/PortalLayout";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { ArrowLeft, BookOpen, Clock, Eye, CheckCircle2, XCircle, GraduationCap, Wallet, FileText, ShieldCheck, Trash2, Pencil, RefreshCw, MessageSquare } from "lucide-react";
import { useLocation } from "wouter";
import { useState } from "react";
import { toast } from "sonner";

const CRITERIA_ITEMS = [
  { key: "criteriaWrittenExamBelow50" as const, label: "Written exam comprises less than 50% (mid plus end term exam)" },
  { key: "criteriaMinThreeEvalParams" as const, label: "At least 3 evaluation parameters in the assessment structure" },
  { key: "criteriaExperientialComponent" as const, label: "At least one experiential component — minimum 20%, maximum 50%" },
  { key: "criteriaContactHours" as const, label: "Class contact hours maintained as per credit norms" },
];

const STATUS_CONFIG = {
  pending: { label: "Pending", icon: <Clock size={14} />, className: "bg-amber-50 text-amber-700 border-amber-200" },
  under_review: { label: "Under Review", icon: <Eye size={14} />, className: "bg-blue-50 text-blue-700 border-blue-200" },
  approved: { label: "Approved", icon: <CheckCircle2 size={14} />, className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  rejected: { label: "Rejected", icon: <XCircle size={14} />, className: "bg-red-50 text-red-700 border-red-200" },
  revision_requested: { label: "Revision Requested", icon: <RefreshCw size={14} />, className: "bg-purple-50 text-purple-700 border-purple-200" },
} as const;

type Status = keyof typeof STATUS_CONFIG;

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as Status] ?? STATUS_CONFIG.pending;
  return (
    <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium border ${cfg.className}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

interface Props { id: number }

export default function SubmissionDetail({ id }: Props) {
  const [, navigate] = useLocation();
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const utils = trpc.useUtils();
  const [showResubmitDialog, setShowResubmitDialog] = useState(false);
  const { data, isLoading, error, refetch } = trpc.submissions.detail.useQuery({ id });
  const resubmitMutation = trpc.submissions.resubmit.useMutation({
    onSuccess: () => {
      toast.success("Re-submitted successfully. The committee will be notified.");
      setShowResubmitDialog(false);
      refetch();
      utils.submissions.mySubmissions.invalidate();
    },
    onError: (err) => toast.error(err.message ?? "Failed to re-submit."),
  });
  const withdrawMutation = trpc.submissions.withdraw.useMutation({
    onSuccess: () => {
      toast.success("Submission withdrawn successfully.");
      utils.submissions.mySubmissions.invalidate();
      navigate("/submissions");
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to withdraw submission.");
    },
  });

  if (isLoading) {
    return (
      <PortalLayout title="Submission Detail">
        <div className="p-12 text-center text-muted-foreground text-sm">Loading…</div>
      </PortalLayout>
    );
  }

  if (error || !data) {
    return (
      <PortalLayout title="Submission Detail">
        <div className="p-12 text-center">
          <p className="text-muted-foreground">Submission not found.</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate("/submissions")}>Back to Submissions</Button>
        </div>
      </PortalLayout>
    );
  }

  const { submission: s, components, budget, comments } = data;
  const commentsByComponent = Object.fromEntries(comments.map((c) => [c.componentId, c.comment]));

  return (
    <PortalLayout title="Submission Detail">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <button
              onClick={() => navigate("/submissions")}
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
            >
              <ArrowLeft size={15} /> Back to Submissions
            </button>
            <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Playfair Display', serif" }}>
              {s.courseTitle}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {s.courseCode} · {s.department} · {s.semester}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={s.status} />
{(s.status === "pending" || s.status === "revision_requested") && (
              <Button
                size="sm"
                onClick={() => navigate(`/submissions/${id}/edit`)}
                className="gap-1.5"
                style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
              >
                <Pencil size={13} />
                Edit Submission
              </Button>
            )}
            {s.status === "revision_requested" && (
              <Button
                size="sm"
                onClick={() => setShowResubmitDialog(true)}
                className="gap-1.5"
                style={{ background: "oklch(0.55 0.18 295)", color: "white" }}
              >
                <RefreshCw size={13} />
                Re-submit
              </Button>
            )}
            {(s.status === "pending" || s.status === "draft") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowWithdrawDialog(true)}
                className="gap-1.5 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 size={13} />
                Withdraw
              </Button>
            )}
          </div>
        </div>

        {/* Withdraw Confirmation Dialog */}
        <AlertDialog open={showWithdrawDialog} onOpenChange={setShowWithdrawDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Withdraw this submission?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently remove <strong>{s.courseTitle}</strong> from the Curriculum Innovation Committee portal.
                This action cannot be undone. You may re-submit before the deadline if needed.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => withdrawMutation.mutate({ submissionId: id })}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {withdrawMutation.isPending ? "Withdrawing…" : "Yes, Withdraw"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Re-submit confirmation dialog */}
        <AlertDialog open={showResubmitDialog} onOpenChange={setShowResubmitDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Re-submit this proposal?</AlertDialogTitle>
              <AlertDialogDescription>
                This will notify the Curriculum Innovation Committee that you have addressed their revision requests and are re-submitting <strong>{s.courseTitle}</strong> for review.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => resubmitMutation.mutate({ submissionId: id })}
                style={{ background: "oklch(0.55 0.18 295)", color: "white" }}
              >
                {resubmitMutation.isPending ? "Submitting…" : "Yes, Re-submit"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Revision Requested banner */}
        {s.status === "revision_requested" && (
          <div
            className="mb-5 rounded-xl p-4 border text-sm"
            style={{ background: "oklch(0.55 0.18 295 / 0.06)", borderColor: "oklch(0.55 0.18 295 / 0.3)" }}
          >
            <p className="font-semibold mb-1 flex items-center gap-2" style={{ color: "oklch(0.45 0.18 295)" }}>
              <RefreshCw size={14} /> Revision Requested
            </p>
            <p className="text-foreground text-sm">
              The Curriculum Innovation Committee has reviewed your proposal and is requesting revisions.
              Please review the committee's comments on each component below, make the necessary changes via
              <strong> Edit Submission</strong>, then click <strong>Re-submit</strong> when ready.
            </p>
          </div>
        )}

        {/* Admin notes */}
        {s.adminNotes && (
          <div
            className="mb-5 rounded-xl p-4 border text-sm"
            style={{ background: "oklch(0.28 0.08 258 / 0.05)", borderColor: "oklch(0.28 0.08 258 / 0.2)" }}
          >
            <p className="font-semibold mb-1" style={{ color: "oklch(0.28 0.08 258)" }}>
              Committee Notes
            </p>
            <p className="text-foreground">{s.adminNotes}</p>
          </div>
        )}

        {/* Course Details */}
        <Card className="shadow-sm border-border mb-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen size={16} style={{ color: "oklch(0.28 0.08 258)" }} />
              Course Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                ["Course Code", s.courseCode],
                ["Course Title", s.courseTitle],
                ["Department", s.department],
                ["Semester", s.semester],
                ["Expected Enrollment", String(s.enrollmentCount)],
                ["Submitted", new Date(s.submittedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })],
              ].map(([label, value]) => (
                <div key={label} className="p-3 rounded-lg bg-muted/30">
                  <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
                  <p className="font-medium text-foreground">{value}</p>
                </div>
              ))}
            </div>
            {s.outlineFileName && (
              <div className="mt-3 flex items-center gap-2 p-3 rounded-lg bg-muted/30">
                <FileText size={15} style={{ color: "oklch(0.28 0.08 258)" }} />
                <span className="text-sm text-foreground">{s.outlineFileName}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Experiential Components */}
        <Card className="shadow-sm border-border mb-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <GraduationCap size={16} style={{ color: "oklch(0.28 0.08 258)" }} />
              Experiential Learning Components
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {components.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">No components recorded.</p>
            ) : (
              components.map((c, i) => {
                const reviewerComment = commentsByComponent[c.id];
                return (
                  <div key={c.id} className="p-4 rounded-xl border border-border bg-white space-y-3">
                    <div className="mb-2">
                      <span
                        className="text-xs font-semibold uppercase tracking-wide"
                        style={{ color: "oklch(0.73 0.15 76)" }}
                      >
                        {c.componentType}
                      </span>
                    </div>
                    <p className="text-sm text-foreground">{c.description}</p>
                    <div className="text-xs text-muted-foreground">
                      <strong className="text-foreground">Learning Objectives:</strong>
                      <ul className="mt-1 space-y-0.5 pl-1">
                        {c.learningObjectives
                          .split("\n")
                          .filter((l: string) => l.trim())
                          .map((l: string, li: number) => (
                            <li key={li} className="flex items-start gap-1.5">
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0 mt-1"
                                style={{ background: "oklch(0.73 0.15 76)" }}
                              />
                              <span>{l}</span>
                            </li>
                          ))}
                      </ul>
                    </div>
                    {reviewerComment && (
                      <div
                        className="pt-2 border-t border-border text-xs rounded-lg p-3"
                        style={{ background: "oklch(0.55 0.18 295 / 0.06)", borderColor: "oklch(0.55 0.18 295 / 0.25)" }}
                      >
                        <p className="flex items-center gap-1.5 font-semibold mb-1" style={{ color: "oklch(0.45 0.18 295)" }}>
                          <MessageSquare size={11} /> Committee Comment
                        </p>
                        <p className="text-foreground">{reviewerComment}</p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Budget */}
        <Card className="shadow-sm border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Wallet size={16} style={{ color: "oklch(0.28 0.08 258)" }} />
              Budget & Support Needs
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {!budget || (!budget.travelSupport && !budget.softwareSubscriptions && !budget.otherSupport) ? (
              <p className="text-muted-foreground italic">No budget or support needs specified.</p>
            ) : (
              <>
                {budget.travelSupport && (
                  <div className="p-3 rounded-lg bg-muted/30">
                    <p className="text-xs text-muted-foreground mb-0.5">Travel Support</p>
                    <p className="text-foreground">{budget.travelSupport}</p>
                  </div>
                )}
                {budget.softwareSubscriptions && (
                  <div className="p-3 rounded-lg bg-muted/30">
                    <p className="text-xs text-muted-foreground mb-0.5">Software / Subscriptions</p>
                    <p className="text-foreground">{budget.softwareSubscriptions}</p>
                  </div>
                )}
                {budget.otherSupport && (
                  <div className="p-3 rounded-lg bg-muted/30">
                    <p className="text-xs text-muted-foreground mb-0.5">Other Support</p>
                    <p className="text-foreground">{budget.otherSupport}</p>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Curriculum Criteria */}
        <Card className="shadow-sm border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck size={16} style={{ color: "oklch(0.28 0.08 258)" }} />
              Curriculum Compliance Criteria
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {CRITERIA_ITEMS.map((item) => {
              const checked = !!s[item.key];
              return (
                <div key={item.key} className="flex items-center gap-3 text-sm">
                  <span
                    className="shrink-0 w-5 h-5 rounded flex items-center justify-center"
                    style={{ background: checked ? "oklch(0.28 0.08 258)" : "oklch(0.92 0 0)" }}
                  >
                    {checked
                      ? <CheckCircle2 size={13} color="white" />
                      : <XCircle size={13} color="oklch(0.65 0 0)" />}
                  </span>
                  <span className={checked ? "text-foreground" : "text-muted-foreground"}>{item.label}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}

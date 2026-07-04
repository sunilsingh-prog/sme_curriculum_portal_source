import PortalLayout from "@/components/PortalLayout";
import DeadlineBanner from "@/components/DeadlineBanner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  ArrowLeft, BookOpen, Clock, Eye, CheckCircle2, XCircle,
  GraduationCap, Wallet, FileText, ShieldCheck, Users, ClipboardList, CalendarCog,
  Download, RefreshCw, MessageSquare, Save, UserCog, ShieldPlus, UserMinus, Trash2, AlertTriangle
} from "lucide-react";

const CRITERIA_ITEMS = [
  { key: "criteriaWrittenExamBelow50" as const, label: "Written exam comprises less than 50% (mid plus end term exam)" },
  { key: "criteriaMinThreeEvalParams" as const, label: "At least 3 evaluation parameters in the assessment structure" },
  { key: "criteriaExperientialComponent" as const, label: "At least one experiential component — minimum 20%, maximum 50%" },
  { key: "criteriaContactHours" as const, label: "Class contact hours maintained as per credit norms" },
];

type Status = "pending" | "under_review" | "approved" | "rejected" | "revision_requested";

const STATUS_CONFIG: Record<Status, { label: string; icon: React.ReactNode; className: string }> = {
  pending: { label: "Pending", icon: <Clock size={13} />, className: "bg-amber-50 text-amber-700 border-amber-200" },
  under_review: { label: "Under Review", icon: <Eye size={13} />, className: "bg-blue-50 text-blue-700 border-blue-200" },
  approved: { label: "Approved", icon: <CheckCircle2 size={13} />, className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  rejected: { label: "Rejected", icon: <XCircle size={13} />, className: "bg-red-50 text-red-700 border-red-200" },
  revision_requested: { label: "Revision Requested", icon: <RefreshCw size={13} />, className: "bg-purple-50 text-purple-700 border-purple-200" },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as Status] ?? STATUS_CONFIG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.className}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

// ── Admin Detail View ─────────────────────────────────────────────────────────

// ── Criteria Compliance Badge ────────────────────────────────────────────────
type SubmissionRow = { criteriaWrittenExamBelow50: boolean; criteriaMinThreeEvalParams: boolean; criteriaExperientialComponent: boolean; criteriaContactHours: boolean };
function CriteriaBadge({ submission }: { submission: SubmissionRow }) {
  const count = [
    submission.criteriaWrittenExamBelow50,
    submission.criteriaMinThreeEvalParams,
    submission.criteriaExperientialComponent,
    submission.criteriaContactHours,
  ].filter(Boolean).length;
  const colour =
    count === 4 ? "bg-emerald-50 text-emerald-700 border-emerald-200"
    : count >= 2 ? "bg-amber-50 text-amber-700 border-amber-200"
    : "bg-red-50 text-red-700 border-red-200";
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${colour}`}>
      <ShieldCheck size={11} />
      {count}/4
    </span>
  );
}

// ── Export CSV Button ─────────────────────────────────────────────────────────
function ExportCsvButton() {
  const { data, isLoading, refetch } = trpc.admin.exportCsv.useQuery(undefined, { enabled: false });
  const handleExport = async () => {
    const result = await refetch();
    if (!result.data) return;
    const blob = new Blob([result.data.csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `submissions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${result.data.count} submission${result.data.count !== 1 ? "s" : ""} to CSV.`);
  };
  return (
    <Button variant="outline" size="sm" onClick={handleExport} disabled={isLoading} className="gap-1.5 text-xs">
      <Download size={13} />
      {isLoading ? "Exporting…" : "Export CSV"}
    </Button>
  );
}

// ── Admin Detail View ─────────────────────────────────────────────────────────
function AdminDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const { data, isLoading, refetch } = trpc.admin.submissionDetail.useQuery({ id });
  const [newStatus, setNewStatus] = useState<Status | "">("");
  const [notes, setNotes] = useState("");
  // Per-component comment drafts: keyed by componentId
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const saveCommentMutation = trpc.admin.saveComponentComment.useMutation({
    onSuccess: () => { toast.success("Comment saved."); refetch(); },
    onError: () => toast.error("Failed to save comment."),
  });
  const updateMutation = trpc.admin.updateStatus.useMutation({
    onSuccess: (result) => {
      if (result.notified) {
        toast.success("Status updated. Owner notification sent.");
      } else {
        toast.success("Status updated. (Notification could not be sent.)");
      }
      setNewStatus("");
      refetch();
    },
    onError: () => toast.error("Failed to update status."),
  });

  if (isLoading) return <div className="p-12 text-center text-muted-foreground text-sm">Loading…</div>;
  if (!data) return <div className="p-12 text-center text-muted-foreground text-sm">Submission not found.</div>;

  const { submission: s, components, budget, comments } = data;
  // Build a map from componentId → existing comment text
  const existingComments = Object.fromEntries(comments.map((c) => [c.componentId, c.comment]));

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
          >
            <ArrowLeft size={15} /> Back to All Submissions
          </button>
          <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Playfair Display', serif" }}>
            {s.courseTitle}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {s.courseCode} · {s.department} · {s.semester}
          </p>
        </div>
        <StatusBadge status={s.status} />
      </div>

      {/* Status update panel */}
      <Card className="shadow-sm border-border mb-5"
        style={{ borderLeft: "4px solid oklch(0.73 0.15 76)" }}>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck size={16} style={{ color: "oklch(0.73 0.15 76)" }} />
            Curriculum Innovation Committee — Review Action
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Update Status</Label>
            <Select value={newStatus} onValueChange={(v) => setNewStatus(v as Status)}>
              <SelectTrigger>
                <SelectValue placeholder="Select new status…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="under_review">Under Review</SelectItem>
                <SelectItem value="revision_requested">Revision Requested</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Committee Notes <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Textarea
              rows={3}
              placeholder="Add feedback or notes for the faculty member…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <Button
            disabled={!newStatus || updateMutation.isPending}
            onClick={() => updateMutation.mutate({ id, status: newStatus as Status, adminNotes: notes || undefined })}
            className="gap-2"
            style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
          >
            {updateMutation.isPending ? "Updating…" : "Update Status"}
            <CheckCircle2 size={15} />
          </Button>
        </CardContent>
      </Card>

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
            components.map((c) => {
              const savedComment = existingComments[c.id] ?? "";
              const draft = commentDrafts[c.id] ?? savedComment;
              const isDirty = draft !== savedComment;
              return (
                <div key={c.id} className="p-4 rounded-xl border border-border bg-white space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "oklch(0.73 0.15 76)" }}>
                      {c.componentType}
                    </span>
                  </div>
                  <p className="text-sm text-foreground">{c.description}</p>
                  <div className="text-xs text-muted-foreground">
                    <strong className="text-foreground">Learning Objectives:</strong>
                    <ul className="mt-1 space-y-0.5 pl-1">
                      {c.learningObjectives.split("\n").filter((l: string) => l.trim()).map((l: string, li: number) => (
                        <li key={li} className="flex items-start gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full shrink-0 mt-1" style={{ background: "oklch(0.73 0.15 76)" }} />
                          <span>{l}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {/* Inline reviewer comment */}
                  <div className="space-y-1.5 pt-2 border-t border-border">
                    <Label className="flex items-center gap-1.5 text-xs">
                      <MessageSquare size={12} style={{ color: "oklch(0.28 0.08 258)" }} />
                      Reviewer Comment
                      {savedComment && <span className="text-emerald-600 font-normal">(saved)</span>}
                    </Label>
                    <Textarea
                      rows={2}
                      placeholder="Leave a comment for the faculty member on this component…"
                      value={draft}
                      onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                      className="text-xs"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!draft.trim() || saveCommentMutation.isPending}
                      onClick={() => {
                        saveCommentMutation.mutate({
                          submissionId: id,
                          componentId: c.id,
                          comment: draft,
                        });
                        setCommentDrafts((prev) => ({ ...prev, [c.id]: draft }));
                      }}
                      className={`gap-1.5 text-xs ${
                        isDirty ? "border-blue-300 text-blue-700 hover:bg-blue-50" : ""
                      }`}
                    >
                      <Save size={12} />
                      {saveCommentMutation.isPending ? "Saving…" : isDirty ? "Save Comment" : "Update Comment"}
                    </Button>
                  </div>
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
  );
}
// ── Admin List Vieww ───────────────────────────────────────────────────────────

export default function AdminPanel() {
  const { user: currentUser } = useAuth();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"submissions" | "users">("submissions");
  const { data: submissions, isLoading } = trpc.admin.allSubmissions.useQuery();
  const { data: deadlineData, refetch: refetchDeadline } = trpc.deadline.useQuery();
  const [newDeadlineDate, setNewDeadlineDate] = useState("");
  const updateDeadlineMutation = trpc.deadlineAdmin.update.useMutation({
    onSuccess: () => {
      toast.success("Submission deadline updated.");
      setNewDeadlineDate("");
      refetchDeadline();
    },
    onError: (e) => toast.error(e.message || "Failed to update deadline."),
  });

  // ── Manage Users state ────────────────────────────────────────────────────
  const { data: allUsers, isLoading: usersLoading, refetch: refetchUsers } = trpc.admin.listUsers.useQuery(
    undefined,
    { enabled: activeTab === "users" }
  );
  const updateRoleMutation = trpc.admin.updateUserRole.useMutation({
    onSuccess: (_data, variables) => {
      toast.success(
        variables.role === "admin"
          ? "User promoted to Reviewer (Admin)."
          : "User role changed to Faculty."
      );
      refetchUsers();
    },
    onError: (e) => toast.error(e.message || "Failed to update role."),
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmDeleteName, setConfirmDeleteName] = useState("");
  const deleteUserMutation = trpc.admin.deleteUser.useMutation({
    onSuccess: () => {
      toast.success("User removed successfully.");
      setConfirmDeleteId(null);
      refetchUsers();
    },
    onError: (e) => toast.error(e.message || "Failed to remove user."),
  });

  if (selectedId !== null) {
    return (
      <PortalLayout title="Submission Review">
        <AdminDetail id={selectedId} onBack={() => setSelectedId(null)} />
      </PortalLayout>
    );
  }

  const stats = {
    total: submissions?.length ?? 0,
    pending: submissions?.filter((s) => s.status === "pending").length ?? 0,
    underReview: submissions?.filter((s) => s.status === "under_review").length ?? 0,
    approved: submissions?.filter((s) => s.status === "approved").length ?? 0,
    rejected: submissions?.filter((s) => s.status === "rejected").length ?? 0,
  };

  return (
    <PortalLayout title="Admin Panel">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <ShieldCheck size={22} style={{ color: "oklch(0.73 0.15 76)" }} />
          <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Playfair Display', serif" }}>
            Curriculum Innovation Committee
          </h1>
        </div>
        <p className="text-muted-foreground text-sm ml-9">
          Review and manage all faculty course submissions.
        </p>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-1 p-1 rounded-xl bg-muted/50 border border-border mb-6 w-fit">
        {([
          { id: "submissions", label: "Submissions", icon: <ClipboardList size={14} /> },
          { id: "users", label: "Manage Users", icon: <UserCog size={14} /> },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.id
                ? "bg-white shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "submissions" && (
      <>
      {/* Deadline Management Card */}
      <Card className="border-border shadow-sm mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarCog size={16} style={{ color: "oklch(0.50 0.18 258)" }} />
            Submission Deadline Management
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Current status */}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-muted-foreground">Current deadline:</span>
            <span className="font-semibold text-foreground">{deadlineData?.label ?? "Loading…"}</span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                deadlineData?.isOpenOverride === true
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : deadlineData?.isPast
                  ? "bg-red-50 text-red-700 border-red-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {deadlineData?.isOpenOverride === true
                ? "Force Open"
                : deadlineData?.isOpenOverride === false
                ? "Force Closed"
                : deadlineData?.isPast
                ? "Closed"
                : "Open"}
            </span>
          </div>

          {/* Extend deadline date */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Extend deadline to a new date</Label>
              <Input
                type="date"
                value={newDeadlineDate}
                onChange={(e) => setNewDeadlineDate(e.target.value)}
                min={new Date().toISOString().split("T")[0]}
                className="text-sm"
              />
            </div>
            <Button
              size="sm"
              disabled={!newDeadlineDate || updateDeadlineMutation.isPending}
              onClick={() => updateDeadlineMutation.mutate({ deadlineDate: newDeadlineDate })}
            >
              Update Deadline
            </Button>
          </div>

          {/* Force-open override toggle */}
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">Force-reopen submission window</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Override the deadline and accept submissions regardless of the date.
              </p>
            </div>
            <Switch
              checked={deadlineData?.isOpenOverride === true}
              onCheckedChange={(checked) =>
                updateDeadlineMutation.mutate({ isOpenOverride: checked ? true : null })
              }
              disabled={updateDeadlineMutation.isPending}
            />
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        {[
          { label: "Total", value: stats.total, icon: <ClipboardList size={16} />, color: "oklch(0.28 0.08 258)" },
          { label: "Pending", value: stats.pending, icon: <Clock size={16} />, color: "oklch(0.65 0.14 76)" },
          { label: "Under Review", value: stats.underReview, icon: <Eye size={16} />, color: "oklch(0.50 0.18 258)" },
          { label: "Approved", value: stats.approved, icon: <CheckCircle2 size={16} />, color: "oklch(0.45 0.16 145)" },
          { label: "Rejected", value: stats.rejected, icon: <XCircle size={16} />, color: "oklch(0.50 0.20 25)" },
        ].map((stat) => (
          <Card key={stat.label} className="border-border shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                <div style={{ color: stat.color }}>{stat.icon}</div>
              </div>
              <p className="text-2xl font-bold text-foreground">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Submissions table */}
      <Card className="border-border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Users size={16} style={{ color: "oklch(0.28 0.08 258)" }} />
              All Submissions
            </span>
            <ExportCsvButton />
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Loading submissions…</div>
          ) : !submissions || submissions.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground">No submissions have been received yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Course</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Department</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Semester</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Enrollment</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Criteria</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Submitted</th>
                    <th className="px-6 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {submissions.map((s) => (
                    <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-medium text-foreground">{s.courseTitle}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{s.courseCode}</p>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">{s.department}</td>
                      <td className="px-6 py-4 text-muted-foreground">{s.semester}</td>
                      <td className="px-6 py-4 text-muted-foreground">{s.enrollmentCount}</td>
                      <td className="px-6 py-4">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-6 py-4">
                        <CriteriaBadge submission={s} />
                      </td>
                      <td className="px-6 py-4 text-muted-foreground text-xs">
                        {new Date(s.submittedAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedId(s.id)}
                          className="text-xs gap-1.5"
                        >
                          <Eye size={13} />
                          Review
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      </>
      )}

      {/* ── Manage Users Tab ─────────────────────────────────────────────── */}
      {activeTab === "users" && (
        <Card className="border-border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <UserCog size={16} style={{ color: "oklch(0.28 0.08 258)" }} />
              Registered Users
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {usersLoading ? (
              <div className="p-8 text-center text-muted-foreground text-sm">Loading users…</div>
            ) : !allUsers || allUsers.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground text-sm">No users found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Name</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Email</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Sign-in Method</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Role</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Joined</th>
                      <th className="px-6 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {allUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-6 py-4 font-medium text-foreground">{u.name}</td>
                        <td className="px-6 py-4 text-muted-foreground">{u.email}</td>
                        <td className="px-6 py-4 text-muted-foreground capitalize">{u.loginMethod}</td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                            u.role === "admin"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                              : "bg-muted text-muted-foreground border-border"
                          }`}>
                            {u.role === "admin" ? <ShieldCheck size={11} /> : <Users size={11} />}
                            {u.role === "admin" ? "Reviewer (Admin)" : "Faculty"}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-muted-foreground text-xs">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4">
                          {u.role === "admin" ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-xs gap-1.5 text-red-600 border-red-200 hover:bg-red-50"
                              disabled={updateRoleMutation.isPending}
                              onClick={() => updateRoleMutation.mutate({ userId: u.id, role: "user" })}
                            >
                              <UserMinus size={12} />
                              Remove Reviewer
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-xs gap-1.5 text-indigo-600 border-indigo-200 hover:bg-indigo-50"
                              disabled={updateRoleMutation.isPending}
                              onClick={() => updateRoleMutation.mutate({ userId: u.id, role: "admin" })}
                            >
                              <ShieldPlus size={12} />
                              Make Reviewer
                            </Button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {u.id !== currentUser?.id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-xs gap-1.5 text-red-600 hover:bg-red-50 hover:text-red-700"
                              disabled={deleteUserMutation.isPending}
                              onClick={() => {
                                setConfirmDeleteId(u.id);
                                setConfirmDeleteName(u.name ?? u.email ?? "this user");
                              }}
                            >
                              <Trash2 size={12} />
                              Remove
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Confirm Delete Dialog ── */}
      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle size={20} className="text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Remove User</h3>
                <p className="text-sm text-gray-500">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-sm text-gray-700 mb-6">
              Are you sure you want to permanently remove <span className="font-semibold">{confirmDeleteName}</span>?
              All their submissions and associated data will be deleted.
            </p>
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDeleteId(null)}
                disabled={deleteUserMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={deleteUserMutation.isPending}
                onClick={() => deleteUserMutation.mutate({ userId: confirmDeleteId })}
              >
                {deleteUserMutation.isPending ? "Removing..." : "Yes, Remove User"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}

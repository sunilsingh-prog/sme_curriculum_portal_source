import PortalLayout from "@/components/PortalLayout";
import DeadlineBanner from "@/components/DeadlineBanner";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, ClipboardList, Clock, CheckCircle2, XCircle, Eye, Plus, FileEdit } from "lucide-react";
import { useLocation } from "wouter";

const STATUS_CONFIG = {
  draft: { label: "Draft", icon: <FileEdit size={13} />, className: "bg-slate-50 text-slate-600 border-slate-200" },
  pending: { label: "Pending", icon: <Clock size={13} />, className: "bg-amber-50 text-amber-700 border-amber-200" },
  under_review: { label: "Under Review", icon: <Eye size={13} />, className: "bg-blue-50 text-blue-700 border-blue-200" },
  approved: { label: "Approved", icon: <CheckCircle2 size={13} />, className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  rejected: { label: "Rejected", icon: <XCircle size={13} />, className: "bg-red-50 text-red-700 border-red-200" },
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

export default function Dashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
   const { data: submissions, isLoading } = trpc.submissions.mySubmissions.useQuery();
  const { data: draftData } = trpc.submissions.getDraft.useQuery();
  const { data: deadlineData } = trpc.deadline.useQuery();
  const isDeadlinePast = deadlineData?.isPast ?? false;
  const hasDraft = !!draftData?.submission;
  const draftStep = draftData?.submission?.currentStep ?? 1;
  const draftTitle = draftData?.submission?.courseTitle;
  const draftId = draftData?.submission?.id;
  const stats = {
    total: submissions?.filter((s) => s.status !== "draft").length ?? 0,
    pending: submissions?.filter((s) => s.status === "pending").length ?? 0,
    underReview: submissions?.filter((s) => s.status === "under_review").length ?? 0,
    approved: submissions?.filter((s) => s.status === "approved").length ?? 0,
  };

  return (
    <PortalLayout title="Dashboard">
      {/* Deadline Banner */}
      <DeadlineBanner />

      {/* Draft Resume Banner */}
      {hasDraft && !isDeadlinePast && (
        <div
          className="mb-6 rounded-xl border p-4 flex items-center justify-between gap-4"
          style={{ background: "oklch(0.97 0.03 258 / 0.6)", borderColor: "oklch(0.28 0.08 258 / 0.25)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: "oklch(0.28 0.08 258 / 0.12)" }}
            >
              <FileEdit size={18} style={{ color: "oklch(0.28 0.08 258)" }} />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">You have an unsaved draft</p>
              <p className="text-xs text-muted-foreground">
                {draftTitle ? `"${draftTitle}"` : "Untitled draft"} &mdash; last saved at Step {draftStep} of 5
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => navigate(`/submissions/${draftId}/resume`)}
            className="gap-2 flex-shrink-0"
            style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
          >
            <FileEdit size={14} />
            Resume Draft
          </Button>
        </div>
      )}

      {/* Welcome */}
      <div className="mb-8">
        <h1
          className="text-3xl font-bold text-foreground mb-1"
          style={{ fontFamily: "'Playfair Display', serif" }}
        >
          Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
        </h1>
        <p className="text-muted-foreground">
          Track and manage your course submissions to the Curriculum Innovation Committee.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Total Submissions", value: stats.total, icon: <ClipboardList size={18} />, color: "oklch(0.28 0.08 258)" },
          { label: "Pending", value: stats.pending, icon: <Clock size={18} />, color: "oklch(0.65 0.14 76)" },
          { label: "Under Review", value: stats.underReview, icon: <Eye size={18} />, color: "oklch(0.50 0.18 258)" },
          { label: "Approved", value: stats.approved, icon: <CheckCircle2 size={18} />, color: "oklch(0.45 0.16 145)" },
        ].map((stat) => (
          <Card key={stat.label} className="border-border shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{stat.label}</p>
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: `${stat.color} / 0.1`, color: stat.color }}
                >
                  <div style={{ color: stat.color }}>{stat.icon}</div>
                </div>
              </div>
              <p className="text-3xl font-bold text-foreground">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Submissions table */}
      <Card className="border-border shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <CardTitle className="text-base font-semibold">My Submissions</CardTitle>
          <Button
            size="sm"
            onClick={() => navigate("/submissions/new")}
            disabled={isDeadlinePast}
            className="gap-2"
            style={isDeadlinePast ? {} : { background: "oklch(0.28 0.08 258)", color: "white" }}
            title={isDeadlinePast ? "The submission window has closed" : undefined}
          >
            <Plus size={15} />
            New Submission
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Loading submissions…</div>
          ) : !submissions || submissions.length === 0 ? (
            <div className="p-12 text-center">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
                style={{ background: "oklch(0.28 0.08 258 / 0.08)" }}
              >
                <BookOpen size={24} style={{ color: "oklch(0.28 0.08 258)" }} />
              </div>
              <p className="font-medium text-foreground mb-1">No submissions yet</p>
              <p className="text-sm text-muted-foreground mb-4">
                Start by submitting a course proposal to the Curriculum Innovation Committee.
              </p>
              <Button
                size="sm"
                onClick={() => navigate("/submissions/new")}
                style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
              >
                Create First Submission
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Course</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Department</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Semester</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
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
                      <td className="px-6 py-4">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-6 py-4 text-muted-foreground text-xs">
                        {new Date(s.submittedAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/submissions/${s.id}`)}
                          className="text-xs gap-1.5"
                        >
                          <Eye size={13} />
                          View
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
    </PortalLayout>
  );
}

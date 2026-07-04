import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import PortalLayout from "@/components/PortalLayout";
import BulletListEditor from "@/components/BulletListEditor";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  Wallet,
  ShieldCheck,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

const COMPONENT_TYPES = [
  "Industry Visit",
  "Live Project",
  "Internship",
  "Community Engagement",
  "Research Project",
  "Case Study",
  "Simulation / Role Play",
  "Field Work",
  "Guest Lecture Series",
  "Hackathon / Competition",
  "Other",
];

const SEMESTERS = [
  "Monsoon 2025", "Spring 2026", "Summer 2026",
  "Monsoon 2026", "Spring 2027", "Summer 2027",
];

const CRITERIA_ITEMS = [
  {
    key: "criteriaWrittenExamBelow50" as const,
    label: "Written Exam < 50%",
    description: "Written exam comprises less than 50% of the total assessment (mid-term plus end-term exam combined).",
  },
  {
    key: "criteriaMinThreeEvalParams" as const,
    label: "At Least 3 Evaluation Parameters",
    description: "The course has at least 3 distinct evaluation parameters in its assessment structure.",
  },
  {
    key: "criteriaExperientialComponent" as const,
    label: "Experiential Component 20–50%",
    description: "At least one experiential component is included in the assessment structure, with a weight of minimum 20% and maximum 50%.",
  },
  {
    key: "criteriaContactHours" as const,
    label: "Contact Hours Per Credit Norms",
    description: "Class contact hours must comply with the institution's credit norms. Credit definition: 1 hour per week per credit over the 13-week semester for lectures and tutorials; 2 hours per week per credit over the 13-week semester for practicum; and 3 hours per week per credit over the 13-week semester for experiential learning components.",
  },
];

interface ComponentForm {
  id?: number;
  componentType: string;
  description: string;
  learningObjectives: string;
}

interface Props { id: number }

export default function EditSubmission({ id }: Props) {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const { data, isLoading, error } = trpc.submissions.detail.useQuery({ id });

  // ── Course Details state ────────────────────────────────────────────────────
  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("");
  const [enrollmentCount, setEnrollmentCount] = useState("");

  // ── Components state ────────────────────────────────────────────────────────
  const [components, setComponents] = useState<ComponentForm[]>([]);

  // ── Budget state ────────────────────────────────────────────────────────────
  const [travelSupport, setTravelSupport] = useState("");
  const [softwareSubscriptions, setSoftwareSubscriptions] = useState("");
  const [otherSupport, setOtherSupport] = useState("");

  // ── Criteria state ──────────────────────────────────────────────────────────
  const [criteria, setCriteria] = useState({
    criteriaWrittenExamBelow50: false,
    criteriaMinThreeEvalParams: false,
    criteriaExperientialComponent: false,
    criteriaContactHours: false,
  });

  // ── File upload state ───────────────────────────────────────────────────────
  const [outlineFile, setOutlineFile] = useState<File | null>(null);
  const [uploadingOutline, setUploadingOutline] = useState(false);

  // Pre-populate from loaded data
  useEffect(() => {
    if (!data) return;
    const { submission: s, components: comps, budget } = data;
    setCourseCode(s.courseCode ?? "");
    setCourseTitle(s.courseTitle ?? "");
    setDepartment(s.department ?? "");
    setSemester(s.semester ?? "");
    setEnrollmentCount(String(s.enrollmentCount ?? ""));
    setComponents(
      comps.map((c) => ({
        id: c.id,
        componentType: c.componentType,
        description: c.description,
        learningObjectives: c.learningObjectives,
          hoursInvolved: "0",
      }))
    );
    setTravelSupport(budget?.travelSupport ?? "");
    setSoftwareSubscriptions(budget?.softwareSubscriptions ?? "");
    setOtherSupport(budget?.otherSupport ?? "");
    setCriteria({
      criteriaWrittenExamBelow50: !!s.criteriaWrittenExamBelow50,
      criteriaMinThreeEvalParams: !!s.criteriaMinThreeEvalParams,
      criteriaExperientialComponent: !!s.criteriaExperientialComponent,
      criteriaContactHours: !!s.criteriaContactHours,
    });
  }, [data]);

  // ── Mutations ───────────────────────────────────────────────────────────────
  const updateDetailsMutation = trpc.submissions.updateDetails.useMutation({
    onSuccess: () => {
      toast.success("Course details updated.");
      utils.submissions.detail.invalidate({ id });
    },
    onError: (err) => toast.error(err.message ?? "Failed to update details."),
  });

  const saveComponentsMutation = trpc.submissions.saveComponents.useMutation({
    onSuccess: () => {
      toast.success("Experiential components updated.");
      utils.submissions.detail.invalidate({ id });
    },
    onError: (err) => toast.error(err.message ?? "Failed to update components."),
  });

  const saveBudgetMutation = trpc.submissions.saveBudget.useMutation({
    onSuccess: () => {
      toast.success("Budget & support needs updated.");
      utils.submissions.detail.invalidate({ id });
    },
    onError: (err) => toast.error(err.message ?? "Failed to update budget."),
  });

  const saveCriteriaMutation = trpc.submissions.saveCriteria.useMutation({
    onSuccess: () => {
      toast.success("Curriculum criteria updated.");
      utils.submissions.detail.invalidate({ id });
    },
    onError: (err) => toast.error(err.message ?? "Failed to update criteria."),
  });

  const uploadOutlineMutation = trpc.submissions.uploadOutline.useMutation({
    onSuccess: () => {
      toast.success("Course outline document updated.");
      utils.submissions.detail.invalidate({ id });
      setOutlineFile(null);
    },
    onError: (err) => toast.error(err.message ?? "Failed to upload document."),
  });

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleSaveDetails = () => {
    const count = parseInt(enrollmentCount, 10);
    if (!courseCode || !courseTitle || !department || !semester || isNaN(count) || count < 1) {
      toast.error("Please fill in all required course detail fields.");
      return;
    }
    updateDetailsMutation.mutate({
      submissionId: id,
      courseCode,
      courseTitle,
      department,
      semester,
      enrollmentCount: count,
    });
  };

  const handleSaveComponents = () => {
    for (const c of components) {
      if (!c.componentType || !c.description || !c.learningObjectives) {
        toast.error("Please complete all fields for each experiential component.");
        return;
      }
    }
    saveComponentsMutation.mutate({
      submissionId: id,
      components: components.map((c) => ({
        componentType: c.componentType,
        description: c.description,
        learningObjectives: c.learningObjectives,
          hoursInvolved: 0,
      })),
    });
  };

  const handleSaveBudget = () => {
    saveBudgetMutation.mutate({
      submissionId: id,
      travelSupport: travelSupport || undefined,
      softwareSubscriptions: softwareSubscriptions || undefined,
      otherSupport: otherSupport || undefined,
    });
  };

  const handleSaveCriteria = () => {
    saveCriteriaMutation.mutate({ submissionId: id, ...criteria });
  };

  const handleUploadOutline = async () => {
    if (!outlineFile) return;
    setUploadingOutline(true);
    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64Data = (e.target?.result as string).split(",")[1];
        uploadOutlineMutation.mutate({
          submissionId: id,
          fileName: outlineFile.name,
          mimeType: outlineFile.type,
          base64Data,
        });
        setUploadingOutline(false);
      };
      reader.readAsDataURL(outlineFile);
    } catch {
      setUploadingOutline(false);
      toast.error("Failed to read file.");
    }
  };

  const addComponent = () =>
    setComponents((prev) => [
      ...prev,
      { componentType: "", description: "", learningObjectives: "" },
    ]);

  const removeComponent = (index: number) =>
    setComponents((prev) => prev.filter((_, i) => i !== index));

  const updateComponent = (index: number, field: keyof ComponentForm, value: string) =>
    setComponents((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: value } : c))
    );

  // ── Loading / error states ──────────────────────────────────────────────────
  if (isLoading) {
    return (
      <PortalLayout title="Edit Submission">
        <div className="p-12 text-center text-muted-foreground text-sm">Loading…</div>
      </PortalLayout>
    );
  }

  if (error || !data) {
    return (
      <PortalLayout title="Edit Submission">
        <div className="p-12 text-center">
          <p className="text-muted-foreground">Submission not found.</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate("/submissions")}>
            Back to Submissions
          </Button>
        </div>
      </PortalLayout>
    );
  }

  if (data.submission.status !== "pending" && data.submission.status !== "revision_requested") {
    return (
      <PortalLayout title="Edit Submission">
        <div className="p-12 text-center">
          <p className="text-muted-foreground">
            Only <strong>Pending</strong> or <strong>Revision Requested</strong> submissions can be edited. This submission is currently{" "}
            <strong>{data.submission.status.replace(/_/g, " ")}</strong>.
          </p>
          <Button variant="outline" className="mt-4" onClick={() => navigate(`/submissions/${id}`)}>
            View Submission
          </Button>
        </div>
      </PortalLayout>
    );
  }

  const navyColor = "oklch(0.28 0.08 258)";
  const goldColor = "oklch(0.73 0.15 76)";

  return (
    <PortalLayout title="Edit Submission">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate(`/submissions/${id}`)}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
          >
            <ArrowLeft size={15} /> Back to Submission
          </button>
          <h1
            className="text-2xl font-bold text-foreground"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Edit Submission
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {data.submission.status === "revision_requested"
              ? "Review the committee's comments below and update the relevant sections. Click Re-submit on the detail page when done."
              : "Update any section of your pending submission. Changes are saved per section."
            }
          </p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="details">
          <TabsList className="w-full mb-6 grid grid-cols-4 h-auto">
            <TabsTrigger value="details" className="gap-1.5 py-2.5 text-xs">
              <BookOpen size={13} /> Course Details
            </TabsTrigger>
            <TabsTrigger value="components" className="gap-1.5 py-2.5 text-xs">
              <GraduationCap size={13} /> Components
            </TabsTrigger>
            <TabsTrigger value="budget" className="gap-1.5 py-2.5 text-xs">
              <Wallet size={13} /> Budget
            </TabsTrigger>
            <TabsTrigger value="criteria" className="gap-1.5 py-2.5 text-xs">
              <ShieldCheck size={13} /> Criteria
            </TabsTrigger>
          </TabsList>

          {/* ── Tab 1: Course Details ─────────────────────────────────────────── */}
          <TabsContent value="details">
            <Card className="shadow-sm border-border">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen size={16} style={{ color: navyColor }} />
                  Course Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="courseCode">Course Code *</Label>
                    <Input
                      id="courseCode"
                      value={courseCode}
                      onChange={(e) => setCourseCode(e.target.value)}
                      placeholder="e.g. BBA301"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="semester">Semester *</Label>
                    <Select value={semester} onValueChange={setSemester}>
                      <SelectTrigger id="semester">
                        <SelectValue placeholder="Select semester" />
                      </SelectTrigger>
                      <SelectContent>
                        {SEMESTERS.map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="courseTitle">Course Title *</Label>
                  <Input
                    id="courseTitle"
                    value={courseTitle}
                    onChange={(e) => setCourseTitle(e.target.value)}
                    placeholder="e.g. Strategic Management"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="department">Department *</Label>
                    <Input
                      id="department"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="e.g. Business Administration"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="enrollment">Expected Enrollment *</Label>
                    <Input
                      id="enrollment"
                      type="number"
                      min={1}
                      value={enrollmentCount}
                      onChange={(e) => setEnrollmentCount(e.target.value)}
                      placeholder="e.g. 60"
                    />
                  </div>
                </div>

                {/* Course Outline Upload */}
                <div className="pt-2 border-t border-border">
                  <Label className="mb-2 block">Course Outline Document</Label>
                  {data.submission.outlineFileName && (
                    <p className="text-xs text-muted-foreground mb-2">
                      Current file: <span className="font-medium text-foreground">{data.submission.outlineFileName}</span>
                    </p>
                  )}
                  <div className="flex items-center gap-3">
                    <Input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="text-sm"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file && file.size > 10 * 1024 * 1024) {
                          toast.error("File exceeds 10 MB limit.");
                          e.target.value = "";
                          return;
                        }
                        setOutlineFile(file ?? null);
                      }}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!outlineFile || uploadingOutline || uploadOutlineMutation.isPending}
                      onClick={handleUploadOutline}
                      className="gap-1.5 shrink-0"
                    >
                      <Upload size={13} />
                      {uploadingOutline || uploadOutlineMutation.isPending ? "Uploading…" : "Upload"}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1.5">PDF or Word, max 10 MB.</p>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    onClick={handleSaveDetails}
                    disabled={updateDetailsMutation.isPending}
                    className="gap-2"
                    style={{ background: navyColor, color: "white" }}
                  >
                    <Save size={14} />
                    {updateDetailsMutation.isPending ? "Saving…" : "Save Course Details"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Tab 2: Experiential Components ───────────────────────────────── */}
          <TabsContent value="components">
            <Card className="shadow-sm border-border">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <GraduationCap size={16} style={{ color: navyColor }} />
                  Experiential Learning Components
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {components.length === 0 && (
                  <p className="text-sm text-muted-foreground italic text-center py-4">
                    No components added yet. Click "Add Component" to begin.
                  </p>
                )}
                {components.map((comp, index) => (
                  <div
                    key={index}
                    className="p-4 rounded-xl border border-border bg-muted/20 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="text-xs font-semibold uppercase tracking-wide"
                        style={{ color: goldColor }}
                      >
                        Component {index + 1}
                      </span>
                      <button
                        onClick={() => removeComponent(index)}
                        className="text-red-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Component Type *</Label>
                        <Select
                          value={comp.componentType}
                          onValueChange={(v) => updateComponent(index, "componentType", v)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent>
                            {COMPONENT_TYPES.map((t) => (
                              <SelectItem key={t} value={t}>{t}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                    </div>
                    <div className="space-y-1.5">
                      <Label>Description (3–5 lines) *</Label>
                      <Textarea
                        rows={3}
                        value={comp.description}
                        onChange={(e) => updateComponent(index, "description", e.target.value)}
                        placeholder="Briefly describe this experiential component…"
                      />
                      {(() => {
                        const words = comp.description.trim() === "" ? 0 : comp.description.trim().split(/\s+/).length;
                        const chars = comp.description.length;
                        const tooShort = words > 0 && words < 15;
                        const tooLong = words > 120;
                        return (
                          <p className={`text-xs mt-1 ${
                            tooLong ? "text-red-500" : tooShort ? "text-amber-600" : "text-muted-foreground"
                          }`}>
                            {words} {words === 1 ? "word" : "words"} · {chars} {chars === 1 ? "character" : "characters"}
                            {tooShort && " — aim for at least 15 words"}
                            {tooLong && " — consider trimming to under 120 words"}
                          </p>
                        );
                      })()}
                    </div>
                    <div className="space-y-1.5">
                      <Label>Learning Objectives *</Label>
                      <div className="rounded-lg border border-border bg-background px-3 py-2">
                        <BulletListEditor
                          value={comp.learningObjectives}
                          onChange={(v) => updateComponent(index, "learningObjectives", v)}
                          placeholder="What will students achieve through this component?"
                        />
                      </div>
                    </div>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addComponent}
                  className="gap-1.5 w-full"
                >
                  <Plus size={13} /> Add Component
                </Button>
                <div className="flex justify-end pt-2">
                  <Button
                    onClick={handleSaveComponents}
                    disabled={saveComponentsMutation.isPending}
                    className="gap-2"
                    style={{ background: navyColor, color: "white" }}
                  >
                    <Save size={14} />
                    {saveComponentsMutation.isPending ? "Saving…" : "Save Components"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Tab 3: Budget & Support ───────────────────────────────────────── */}
          <TabsContent value="budget">
            <Card className="shadow-sm border-border">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <Wallet size={16} style={{ color: navyColor }} />
                  Budget & Support Needs
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="travel">Travel Support</Label>
                  <Textarea
                    id="travel"
                    rows={3}
                    value={travelSupport}
                    onChange={(e) => setTravelSupport(e.target.value)}
                    placeholder="Describe any travel support requirements (destination, estimated cost, purpose)…"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="software">Software / Subscriptions</Label>
                  <Textarea
                    id="software"
                    rows={3}
                    value={softwareSubscriptions}
                    onChange={(e) => setSoftwareSubscriptions(e.target.value)}
                    placeholder="List any software tools or subscriptions needed (name, cost, purpose)…"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="other">Other Resource Requirements</Label>
                  <Textarea
                    id="other"
                    rows={3}
                    value={otherSupport}
                    onChange={(e) => setOtherSupport(e.target.value)}
                    placeholder="Any other resources, equipment, or support needed…"
                  />
                </div>
                <div className="flex justify-end pt-2">
                  <Button
                    onClick={handleSaveBudget}
                    disabled={saveBudgetMutation.isPending}
                    className="gap-2"
                    style={{ background: navyColor, color: "white" }}
                  >
                    <Save size={14} />
                    {saveBudgetMutation.isPending ? "Saving…" : "Save Budget & Support"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Tab 4: Curriculum Criteria ────────────────────────────────────── */}
          <TabsContent value="criteria">
            <Card className="shadow-sm border-border">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldCheck size={16} style={{ color: navyColor }} />
                  Curriculum Compliance Criteria
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Read each criterion carefully and confirm your course complies. All four must be confirmed before the submission can be finalised.
                </p>
                {CRITERIA_ITEMS.map((item, idx) => {
                  const confirmed = criteria[item.key];
                  return (
                    <div
                      key={item.key}
                      className="rounded-xl border p-4 transition-all"
                      style={{
                        borderColor: confirmed ? "oklch(0.28 0.08 258 / 0.4)" : "oklch(0.85 0 0)",
                        background: confirmed ? "oklch(0.28 0.08 258 / 0.04)" : "white",
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold mt-0.5"
                          style={{
                            background: confirmed ? navyColor : "oklch(0.93 0 0)",
                            color: confirmed ? "white" : "oklch(0.55 0 0)",
                          }}
                        >
                          {idx + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-semibold text-sm text-foreground mb-1">{item.label}</p>
                          <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>
                        </div>
                        {confirmed ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <CheckCircle2 size={15} style={{ color: navyColor }} />
                            <span className="text-xs font-medium" style={{ color: navyColor }}>Confirmed</span>
                            <button
                              onClick={() => setCriteria((prev) => ({ ...prev, [item.key]: false }))}
                              className="ml-2 text-xs text-muted-foreground underline hover:text-foreground"
                            >
                              Undo
                            </button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => setCriteria((prev) => ({ ...prev, [item.key]: true }))}
                            className="shrink-0 text-xs gap-1.5"
                            style={{ background: navyColor, color: "white" }}
                          >
                            Yes, I Comply
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div className="flex justify-end pt-2">
                  <Button
                    onClick={handleSaveCriteria}
                    disabled={saveCriteriaMutation.isPending}
                    className="gap-2"
                    style={{ background: navyColor, color: "white" }}
                  >
                    <Save size={14} />
                    {saveCriteriaMutation.isPending ? "Saving…" : "Save Criteria"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </PortalLayout>
  );
}

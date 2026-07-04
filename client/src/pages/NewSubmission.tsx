import PortalLayout from "@/components/PortalLayout";
import BulletListEditor from "@/components/BulletListEditor";
import DeadlineBanner from "@/components/DeadlineBanner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import {
  BookOpen, ChevronRight, ChevronLeft, Plus, Trash2,
  Upload, FileText, CheckCircle2, GraduationCap, Wallet, ClipboardList, ShieldCheck, Save
} from "lucide-react";

// ── Constants ─────────────────────────────────────────────────────────────────

const SEMESTERS = [
  "Monsoon 2025", "Spring 2026", "Summer 2026",
  "Monsoon 2026", "Spring 2027", "Summer 2027",
];

const COMPONENT_TYPES = [
  "Industry Immersion / Site Visit",
  "Community-Based Project",
  "Service Learning",
  "Internship / Work-Integrated Learning",
  "Simulation / Role Play",
  "Case Study with Industry Partner",
  "Research Collaboration",
  "Hackathon / Innovation Challenge",
  "Field Trip",
  "Guest Lecture / Expert Panel",
  "Capstone / Applied Project",
  "Other",
];

// ── Types ─────────────────────────────────────────────────────────────────────

interface CourseDetails {
  courseCode: string;
  courseTitle: string;
  department: string;
  semester: string;
  enrollmentCount: string;
}

interface Component {
  componentType: string;
  description: string;
  learningObjectives: string;
}

interface BudgetNeeds {
  travelSupport: string;
  softwareSubscriptions: string;
  otherSupport: string;
}

interface CriteriaState {
  criteriaWrittenExamBelow50: boolean;
  criteriaMinThreeEvalParams: boolean;
  criteriaExperientialComponent: boolean;
  criteriaContactHours: boolean;
}

const CRITERIA_ITEMS = [
  {
    key: "criteriaWrittenExamBelow50" as const,
    number: 1,
    label: "Written exam comprises less than 50%",
    description:
      "The combined weightage of mid-term and end-term written examinations must be less than 50% of the total course assessment. This ensures the course is not over-reliant on traditional exam formats and provides room for diverse evaluation methods.",
  },
  {
    key: "criteriaMinThreeEvalParams" as const,
    number: 2,
    label: "At least 3 evaluation parameters in the assessment structure",
    description:
      "The course assessment structure must include a minimum of three distinct evaluation parameters (e.g., assignments, quizzes, projects, presentations, case studies, viva, etc.). This promotes a comprehensive and multi-dimensional approach to student evaluation.",
  },
  {
    key: "criteriaExperientialComponent" as const,
    number: 3,
    label: "At least one experiential component — minimum 20%, maximum 50%",
    description:
      "The course must incorporate at least one experiential learning component (e.g., industry project, field visit, simulation, live case, community engagement) with a weightage of no less than 20% and no more than 50% of the total assessment. This ensures meaningful hands-on learning is embedded in the curriculum.",
  },
  {
    key: "criteriaContactHours" as const,
    number: 4,
    label: "Class contact hours maintained as per credit norms",
    description:
      "Class contact hours must comply with the institution's credit norms. Credit definition: 1 hour per week per credit over the 13-week semester for lectures and tutorials; 2 hours per week per credit over the 13-week semester for practicum; and 3 hours per week per credit over the 13-week semester for experiential learning components.",
  },
];

// ── Step indicator ────────────────────────────────────────────────────────────

const STEPS = [
  { id: 1, label: "Course Details", icon: <BookOpen size={16} /> },
  { id: 2, label: "Experiential Components", icon: <GraduationCap size={16} /> },
  { id: 3, label: "Budget & Support", icon: <Wallet size={16} /> },
  { id: 4, label: "Curriculum Criteria", icon: <ShieldCheck size={16} /> },
  { id: 5, label: "Review & Submit", icon: <ClipboardList size={16} /> },
];

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-0 mb-8">
      {STEPS.map((step, idx) => (
        <div key={step.id} className="flex items-center flex-1 last:flex-none">
          <div className="flex flex-col items-center gap-1.5">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold transition-all"
              style={
                step.id < current
                  ? { background: "oklch(0.52 0.18 145)", color: "white" }
                  : step.id === current
                  ? { background: "oklch(0.28 0.08 258)", color: "white" }
                  : { background: "oklch(0.94 0.008 240)", color: "oklch(0.50 0.025 255)" }
              }
            >
              {step.id < current ? <CheckCircle2 size={16} /> : step.icon}
            </div>
            <span
              className="text-[11px] font-medium hidden sm:block text-center leading-tight max-w-[80px]"
              style={{ color: step.id === current ? "oklch(0.28 0.08 258)" : "oklch(0.50 0.025 255)" }}
            >
              {step.label}
            </span>
          </div>
          {idx < STEPS.length - 1 && (
            <div
              className="flex-1 h-0.5 mx-2 mb-4"
              style={{ background: step.id < current ? "oklch(0.52 0.18 145)" : "oklch(0.87 0.012 240)" }}
            />
          )}
        </div>
      ))}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function NewSubmission({ resumeDraftId }: { resumeDraftId?: number } = {}) {
    const [, navigate] = useLocation();
  const { data: deadlineData } = trpc.deadline.useQuery();
  const isDeadlinePast = deadlineData?.isPast ?? false;
  const [step, setStep] = useState(1);
  const [submissionId, setSubmissionId] = useState<number | null>(resumeDraftId ?? null);
  // Step 1
  const [courseDetails, setCourseDetails] = useState<CourseDetails>({
    courseCode: "", courseTitle: "", department: "", semester: "", enrollmentCount: "",
  });
  const [outlineFile, setOutlineFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Step 2
  const [components, setComponents] = useState<Component[]>([
    { componentType: "", description: "", learningObjectives: "" },
  ]);
  // Step 3
  // Step 4 — Criteria
  const [criteria, setCriteria] = useState<CriteriaState>({
    criteriaWrittenExamBelow50: false,
    criteriaMinThreeEvalParams: false,
    criteriaExperientialComponent: false,
    criteriaContactHours: false,
  });
  const [budget, setBudget] = useState<BudgetNeeds>({ travelSupport: "", softwareSubscriptions: "", otherSupport: "" });
  // Mutations
  const createMutation = trpc.submissions.create.useMutation();
  const uploadMutation = trpc.submissions.uploadOutline.useMutation();
  const saveComponentsMutation = trpc.submissions.saveComponents.useMutation();
  const saveBudgetMutation = trpc.submissions.saveBudget.useMutation();
  const saveCriteriaMutation = trpc.submissions.saveCriteria.useMutation();
  const finalSubmitMutation = trpc.submissions.finalSubmit.useMutation();
  const saveDraftMutation = trpc.submissions.saveDraft.useMutation();
  const utils = trpc.useUtils();

  // ── Pre-populate from draft when resuming ─────────────────────────────────
  const { data: draftDetailData } = trpc.submissions.detail.useQuery(
    { id: resumeDraftId! },
    { enabled: !!resumeDraftId }
  );
  useEffect(() => {
    if (!draftDetailData) return;
    const { submission, components: draftComponents, budget: draftBudget } = draftDetailData;
    setCourseDetails({
      courseCode: submission.courseCode,
      courseTitle: submission.courseTitle,
      department: submission.department,
      semester: submission.semester,
      enrollmentCount: String(submission.enrollmentCount),
    });
    if (draftComponents && draftComponents.length > 0) {
      setComponents(
        draftComponents.map((c) => ({
          componentType: c.componentType,
          description: c.description,
          learningObjectives: c.learningObjectives,
          hoursInvolved: "0",
        }))
      );
    }
    if (draftBudget) {
      setBudget({
        travelSupport: draftBudget.travelSupport ?? "",
        softwareSubscriptions: draftBudget.softwareSubscriptions ?? "",
        otherSupport: draftBudget.otherSupport ?? "",
      });
    }
    setCriteria({
      criteriaWrittenExamBelow50: submission.criteriaWrittenExamBelow50,
      criteriaMinThreeEvalParams: submission.criteriaMinThreeEvalParams,
      criteriaExperientialComponent: submission.criteriaExperientialComponent,
      criteriaContactHours: submission.criteriaContactHours,
    });
    // Jump to the step they were on
    const savedStep = submission.currentStep ?? 1;
    setStep(Math.min(savedStep, 5));
  }, [draftDetailData]);

  // ── Save as Draft ──────────────────────────────────────────────────────────
  const handleSaveDraft = async () => {
    if (!submissionId) {
      const { courseCode, courseTitle, department, semester, enrollmentCount } = courseDetails;
      if (!courseCode || !courseTitle) {
        toast.error("Please enter at least a Course Code and Title before saving a draft.");
        return;
      }
      try {
        const { id } = await createMutation.mutateAsync({
          courseCode: courseCode || "DRAFT",
          courseTitle: courseTitle || "Untitled Draft",
          department: department || "TBD",
          semester: semester || "TBD",
          enrollmentCount: parseInt(enrollmentCount, 10) || 1,
        });
        setSubmissionId(id);
        await saveDraftMutation.mutateAsync({ submissionId: id, currentStep: step });
        toast.success("Draft saved. You can resume from your dashboard.");
        await utils.submissions.mySubmissions.invalidate();
        await utils.submissions.getDraft.invalidate();
      } catch {
        toast.error("Failed to save draft. Please try again.");
      }
      return;
    }
    try {
      await saveDraftMutation.mutateAsync({
        submissionId,
        currentStep: step,
        courseCode: courseDetails.courseCode || undefined,
        courseTitle: courseDetails.courseTitle || undefined,
        department: courseDetails.department || undefined,
        semester: courseDetails.semester || undefined,
        enrollmentCount: courseDetails.enrollmentCount ? parseInt(courseDetails.enrollmentCount, 10) : undefined,
      });
      toast.success("Draft saved. You can resume from your dashboard.");
      await utils.submissions.mySubmissions.invalidate();
      await utils.submissions.getDraft.invalidate();
    } catch {
      toast.error("Failed to save draft. Please try again.");
    }
  };

  // ── Step 1 submit ──────────────────────────────────────────────────────────

  const handleStep1 = async () => {
    const { courseCode, courseTitle, department, semester, enrollmentCount } = courseDetails;
    if (!courseCode || !courseTitle || !department || !semester || !enrollmentCount) {
      toast.error("Please fill in all required fields.");
      return;
    }
    try {
      const { id } = await createMutation.mutateAsync({
        courseCode, courseTitle, department, semester,
        enrollmentCount: parseInt(enrollmentCount, 10),
      });
      setSubmissionId(id);

      // Upload file if selected — await properly before advancing
      if (outlineFile) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve((e.target?.result as string).split(",")[1]);
          reader.onerror = () => reject(new Error("File read failed"));
          reader.readAsDataURL(outlineFile);
        });
        await uploadMutation.mutateAsync({
          submissionId: id,
          fileName: outlineFile.name,
          mimeType: outlineFile.type,
          base64Data: base64,
        });
      }

      setStep(2);
    } catch {
      toast.error("Failed to save course details. Please try again.");
    }
  };

  // ── Step 2 submit ──────────────────────────────────────────────────────────

  const handleStep2 = async () => {
    for (const c of components) {
      if (!c.componentType || !c.description || !c.learningObjectives) {
        toast.error("Please complete all fields for each experiential component.");
        return;
      }
    }
    try {
      await saveComponentsMutation.mutateAsync({
        submissionId: submissionId!,
        components: components.map((c) => ({
          componentType: c.componentType,
          description: c.description,
          learningObjectives: c.learningObjectives,
          hoursInvolved: 0,
        })),
      });
      setStep(3);
    } catch {
      toast.error("Failed to save components. Please try again.");
    }
  };

  // ── Step 3 submit ──────────────────────────────────────────────────────────

  const handleStep3 = async () => {
    try {
      await saveBudgetMutation.mutateAsync({
        submissionId: submissionId!,
        travelSupport: budget.travelSupport || undefined,
        softwareSubscriptions: budget.softwareSubscriptions || undefined,
        otherSupport: budget.otherSupport || undefined,
      });
      setStep(4);
    } catch {
      toast.error("Failed to save budget needs. Please try again.");
    }
  };

  // ── Step 4 submit (criteria) ─────────────────────────────────────────────────────────────────

  const handleStep4 = async () => {
    try {
      await saveCriteriaMutation.mutateAsync({
        submissionId: submissionId!,
        ...criteria,
      });
      setStep(5);
    } catch {
      toast.error("Failed to save criteria. Please try again.");
    }
  };

  // ── Final submit ───────────────────────────────────────────────────────────

  const handleFinalSubmit = async () => {
    try {
      await finalSubmitMutation.mutateAsync({ submissionId: submissionId! });
      await utils.submissions.mySubmissions.invalidate();
      toast.success("Submission sent to the Curriculum Innovation Committee!");
      navigate("/submissions");
    } catch {
      toast.error("Submission failed. Please try again.");
    }
  };

  // ── File handler ───────────────────────────────────────────────────────────

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast.error("File exceeds the 10 MB limit."); return; }
    const allowed = ["application/pdf", "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (!allowed.includes(file.type)) { toast.error("Only PDF or Word documents are accepted."); return; }
    setOutlineFile(file);
  };

  // ── Component helpers ──────────────────────────────────────────────────────

  const updateComponent = (idx: number, field: keyof Component, value: string) => {
    setComponents((prev) => prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c)));
  };

  const addComponent = () =>
      setComponents((prev) => [...prev, { componentType: "", description: "", learningObjectives: "" }]);

  const removeComponent = (idx: number) =>
    setComponents((prev) => prev.filter((_, i) => i !== idx));

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <PortalLayout title="New Submission">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Playfair Display', serif" }}>
            New Course Submission
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Complete all sections to submit your proposal to the Curriculum Innovation Committee.
          </p>
        </div>

        <DeadlineBanner />

        {/* Deadline gate — block form entirely if window is closed */}
        {isDeadlinePast ? (
          <div
            className="rounded-xl p-8 text-center border"
            style={{ background: "oklch(0.95 0.07 25 / 0.08)", borderColor: "oklch(0.55 0.22 25 / 0.25)" }}
          >
            <p className="text-base font-semibold mb-2" style={{ color: "oklch(0.40 0.18 25)" }}>
              Submission Window Closed
            </p>
            <p className="text-sm text-muted-foreground mb-4">
              The deadline for submitting proposals to the Curriculum Innovation Committee was{" "}
              <strong>{deadlineData?.label}</strong>. New submissions are no longer accepted.
            </p>
            <Button variant="outline" onClick={() => navigate("/submissions")}>View My Submissions</Button>
          </div>
        ) : (
          <>
            <StepIndicator current={step} />

        {/* ── Step 1: Course Details ─────────────────────────────────────── */}
        {step === 1 && (
          <Card className="shadow-sm border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BookOpen size={18} style={{ color: "oklch(0.28 0.08 258)" }} />
                Course Details
              </CardTitle>
              <CardDescription>Enter the basic information about your course.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="courseCode">Course Code <span className="text-destructive">*</span></Label>
                  <Input id="courseCode" placeholder="e.g. BUS 401" value={courseDetails.courseCode}
                    onChange={(e) => setCourseDetails((p) => ({ ...p, courseCode: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="courseTitle">Course Title <span className="text-destructive">*</span></Label>
                  <Input id="courseTitle" placeholder="e.g. Strategic Management" value={courseDetails.courseTitle}
                    onChange={(e) => setCourseDetails((p) => ({ ...p, courseTitle: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="department">Department <span className="text-destructive">*</span></Label>
                  <Input id="department" placeholder="e.g. School of Business" value={courseDetails.department}
                    onChange={(e) => setCourseDetails((p) => ({ ...p, department: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Semester <span className="text-destructive">*</span></Label>
                  <Select value={courseDetails.semester}
                    onValueChange={(v) => setCourseDetails((p) => ({ ...p, semester: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select semester" /></SelectTrigger>
                    <SelectContent>
                      {SEMESTERS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="enrollment">Expected Student Enrollment <span className="text-destructive">*</span></Label>
                <Input id="enrollment" type="number" min={1} placeholder="e.g. 35" value={courseDetails.enrollmentCount}
                  onChange={(e) => setCourseDetails((p) => ({ ...p, enrollmentCount: e.target.value }))} />
              </div>

              {/* File upload */}
              <div className="space-y-1.5">
                <Label>Course Outline Document <span className="text-muted-foreground text-xs">(PDF or Word, max 10 MB)</span></Label>
                <div
                  className="border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-primary transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {outlineFile ? (
                    <div className="flex items-center justify-center gap-3">
                      <FileText size={20} style={{ color: "oklch(0.28 0.08 258)" }} />
                      <span className="text-sm font-medium text-foreground">{outlineFile.name}</span>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setOutlineFile(null); }}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <Upload size={24} className="text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Click to upload or drag and drop
                      </p>
                      <p className="text-xs text-muted-foreground">PDF, DOC, DOCX up to 10 MB</p>
                    </div>
                  )}
                  <input ref={fileInputRef} type="file" className="hidden"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange} />
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <Button
                  variant="outline"
                  onClick={handleSaveDraft}
                  disabled={saveDraftMutation.isPending || createMutation.isPending}
                  className="gap-2 text-muted-foreground"
                >
                  <Save size={15} />
                  {saveDraftMutation.isPending ? "Saving…" : "Save as Draft"}
                </Button>
                <Button
                  onClick={handleStep1}
                  disabled={createMutation.isPending || uploadMutation.isPending}
                  className="gap-2"
                  style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
                >
                  {createMutation.isPending ? "Saving…" : "Continue"}
                  <ChevronRight size={16} />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Step 2: Experiential Components ───────────────────────────── */}
        {step === 2 && (
          <Card className="shadow-sm border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <GraduationCap size={18} style={{ color: "oklch(0.28 0.08 258)" }} />
                Experiential Learning Components
              </CardTitle>
              <CardDescription>
                Describe the experiential components you have added to the syllabus.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {components.map((comp, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-xl border border-border bg-muted/20 space-y-4 relative"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-foreground">Component {idx + 1}</p>
                    {components.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeComponent(idx)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Component Type <span className="text-destructive">*</span></Label>
                    <Select value={comp.componentType} onValueChange={(v) => updateComponent(idx, "componentType", v)}>
                      <SelectTrigger><SelectValue placeholder="Select component type" /></SelectTrigger>
                      <SelectContent>
                        {COMPONENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Description <span className="text-destructive">*</span>
                      <span className="text-muted-foreground font-normal ml-1">(3–5 lines)</span>
                    </Label>
                    <Textarea
                      rows={4}
                      placeholder="Provide a brief description of this experiential component…"
                      value={comp.description}
                      onChange={(e) => updateComponent(idx, "description", e.target.value)}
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
                    <Label>Learning Objectives Addressed <span className="text-destructive">*</span></Label>
                    <div className="rounded-lg border border-border bg-background px-3 py-2">
                      <BulletListEditor
                        value={comp.learningObjectives}
                        onChange={(v) => updateComponent(idx, "learningObjectives", v)}
                        placeholder="Describe a learning objective this component addresses…"
                      />
                    </div>
                  </div>

                </div>
              ))}

              <Button
                variant="outline"
                size="sm"
                onClick={addComponent}
                className="gap-2 w-full border-dashed"
              >
                <Plus size={15} />
                Add Another Component
              </Button>

              <div className="flex justify-between pt-2">
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setStep(1)} className="gap-2">
                    <ChevronLeft size={16} /> Back
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleSaveDraft}
                    disabled={saveDraftMutation.isPending}
                    className="gap-2 text-muted-foreground"
                  >
                    <Save size={15} />
                    {saveDraftMutation.isPending ? "Saving…" : "Save as Draft"}
                  </Button>
                </div>
                <Button
                  onClick={handleStep2}
                  disabled={saveComponentsMutation.isPending}
                  className="gap-2"
                  style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
                >
                  {saveComponentsMutation.isPending ? "Saving…" : "Continue"}
                  <ChevronRight size={16} />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Step 3: Budget & Support ───────────────────────────────────── */}
        {step === 3 && (
          <Card className="shadow-sm border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Wallet size={18} style={{ color: "oklch(0.28 0.08 258)" }} />
                Budget & Support Needs
              </CardTitle>
              <CardDescription>
                Specify any resources required to implement the experiential components.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="travel">Travel Support</Label>
                <Textarea
                  id="travel"
                  rows={3}
                  placeholder="e.g. Transportation for field trip to XYZ facility, estimated $500 for 30 students…"
                  value={budget.travelSupport}
                  onChange={(e) => setBudget((p) => ({ ...p, travelSupport: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">For field trips, industry immersions, or site visits.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="software">Software / Subscriptions</Label>
                <Textarea
                  id="software"
                  rows={3}
                  placeholder="e.g. Tableau license for 35 students, simulation platform subscription…"
                  value={budget.softwareSubscriptions}
                  onChange={(e) => setBudget((p) => ({ ...p, softwareSubscriptions: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">Relevant software tools or digital platform subscriptions.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="other">Other Support</Label>
                <Textarea
                  id="other"
                  rows={3}
                  placeholder="e.g. Guest speaker honorarium, materials for prototyping workshop…"
                  value={budget.otherSupport}
                  onChange={(e) => setBudget((p) => ({ ...p, otherSupport: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">Any other resource requirements not listed above.</p>
              </div>

              <div className="flex justify-between pt-2">
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setStep(2)} className="gap-2">
                    <ChevronLeft size={16} /> Back
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleSaveDraft}
                    disabled={saveDraftMutation.isPending}
                    className="gap-2 text-muted-foreground"
                  >
                    <Save size={15} />
                    {saveDraftMutation.isPending ? "Saving…" : "Save as Draft"}
                  </Button>
                </div>
                <Button
                  onClick={handleStep3}
                  disabled={saveBudgetMutation.isPending}
                  className="gap-2"
                  style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
                >
                  {saveBudgetMutation.isPending ? "Saving…" : "Next: Curriculum Criteria"}
                  <ChevronRight size={16} />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
        {/* ── Step 4: Curriculum Criteria ───────────────────────────────────────── */}
        {step === 4 && (
          <div className="space-y-5">
            {/* Header card */}
            <Card className="shadow-sm border-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ShieldCheck size={18} style={{ color: "oklch(0.28 0.08 258)" }} />
                  Curriculum Compliance Criteria
                </CardTitle>
                <CardDescription>
                  Please read each curriculum standard set by the Curriculum Innovation Committee carefully. You must confirm compliance with <strong>all four criteria</strong> by clicking <strong>"Yes, I Comply"</strong> on each card before proceeding.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Individual criteria cards */}
            {CRITERIA_ITEMS.map((item) => {
              const confirmed = criteria[item.key];
              return (
                <Card
                  key={item.key}
                  className="shadow-sm transition-all duration-200"
                  style={{
                    borderColor: confirmed ? "oklch(0.55 0.15 145 / 0.6)" : "oklch(0.85 0 0)",
                    background: confirmed ? "oklch(0.97 0.03 145)" : "white",
                  }}
                >
                  <CardContent className="pt-5 pb-5">
                    <div className="flex items-start gap-4">
                      {/* Criterion number badge */}
                      <div
                        className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                        style={{
                          background: confirmed ? "oklch(0.55 0.15 145)" : "oklch(0.28 0.08 258)",
                          color: "white",
                        }}
                      >
                        {confirmed ? <CheckCircle2 size={16} /> : item.number}
                      </div>
                      <div className="flex-1 min-w-0">
                        {/* Label */}
                        <h3
                          className="font-semibold text-base mb-2"
                          style={{ color: confirmed ? "oklch(0.35 0.12 145)" : "oklch(0.18 0.05 258)" }}
                        >
                          {item.label}
                        </h3>
                        {/* Full description */}
                        <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                          {item.description}
                        </p>
                        {/* Confirm / Confirmed button */}
                        {confirmed ? (
                          <div className="flex items-center justify-between">
                            <span
                              className="inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-full"
                              style={{ background: "oklch(0.55 0.15 145 / 0.15)", color: "oklch(0.35 0.12 145)" }}
                            >
                              <CheckCircle2 size={15} /> Confirmed — I comply
                            </span>
                            <button
                              onClick={() => setCriteria((prev) => ({ ...prev, [item.key]: false }))}
                              className="text-xs text-muted-foreground underline hover:text-foreground transition-colors"
                            >
                              Undo
                            </button>
                          </div>
                        ) : (
                          <Button
                            onClick={() => setCriteria((prev) => ({ ...prev, [item.key]: true }))}
                            className="gap-2"
                            style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
                          >
                            <CheckCircle2 size={15} /> Yes, I Comply
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            {/* Progress indicator */}
            <div
              className="rounded-xl p-4 border text-sm flex items-center justify-between"
              style={{
                background: CRITERIA_ITEMS.every((i) => criteria[i.key])
                  ? "oklch(0.97 0.03 145)"
                  : "oklch(0.98 0.02 30)",
                borderColor: CRITERIA_ITEMS.every((i) => criteria[i.key])
                  ? "oklch(0.55 0.15 145 / 0.4)"
                  : "oklch(0.75 0.15 30 / 0.4)",
                color: CRITERIA_ITEMS.every((i) => criteria[i.key])
                  ? "oklch(0.35 0.12 145)"
                  : "oklch(0.45 0.12 30)",
              }}
            >
              <span className="font-medium">
                {CRITERIA_ITEMS.filter((i) => criteria[i.key]).length} of {CRITERIA_ITEMS.length} criteria confirmed
              </span>
              {CRITERIA_ITEMS.every((i) => criteria[i.key]) ? (
                <span className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 size={15} /> All criteria confirmed — you may proceed
                </span>
              ) : (
                <span className="text-xs opacity-80">
                  {CRITERIA_ITEMS.filter((i) => !criteria[i.key]).length} remaining
                </span>
              )}
            </div>

            {/* Navigation */}
            <div className="flex justify-between">
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(3)} className="gap-2">
                  <ChevronLeft size={16} /> Back
                </Button>
                <Button
                  variant="outline"
                  onClick={handleSaveDraft}
                  disabled={saveDraftMutation.isPending}
                  className="gap-2 text-muted-foreground"
                >
                  <Save size={15} />
                  {saveDraftMutation.isPending ? "Saving…" : "Save as Draft"}
                </Button>
              </div>
              <Button
                onClick={handleStep4}
                disabled={saveCriteriaMutation.isPending || CRITERIA_ITEMS.some((item) => !criteria[item.key])}
                className="gap-2"
                style={
                  CRITERIA_ITEMS.every((item) => criteria[item.key])
                    ? { background: "oklch(0.28 0.08 258)", color: "white" }
                    : { opacity: 0.5, cursor: "not-allowed" }
                }
              >
                {saveCriteriaMutation.isPending ? "Saving…" : "Review & Submit"}
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 5: Review & Submit ───────────────────────────────────────── */}
        {step === 5 && (   <div className="space-y-5">
            <Card className="shadow-sm border-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ClipboardList size={18} style={{ color: "oklch(0.28 0.08 258)" }} />
                  Review Your Submission
                </CardTitle>
                <CardDescription>
                  Please review all details before submitting to the Curriculum Innovation Committee.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Course Details summary */}
                <section>
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                    <BookOpen size={14} style={{ color: "oklch(0.28 0.08 258)" }} />
                    Course Details
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {[
                      ["Course Code", courseDetails.courseCode],
                      ["Course Title", courseDetails.courseTitle],
                      ["Department", courseDetails.department],
                      ["Semester", courseDetails.semester],
                      ["Expected Enrollment", courseDetails.enrollmentCount],
                      ["Outline Document", outlineFile?.name ?? "Not uploaded"],
                    ].map(([label, value]) => (
                      <div key={label} className="p-3 rounded-lg bg-muted/30">
                        <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
                        <p className="font-medium text-foreground">{value}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <div className="border-t border-border" />

                {/* Components summary */}
                <section>
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                    <GraduationCap size={14} style={{ color: "oklch(0.28 0.08 258)" }} />
                    Experiential Learning Components ({components.length})
                  </h3>
                  <div className="space-y-3">
                    {components.map((c, i) => (
                      <div key={i} className="p-4 rounded-lg border border-border bg-white">
                        <p className="text-xs font-semibold uppercase tracking-wide mb-2"
                          style={{ color: "oklch(0.73 0.15 76)" }}>
                          {c.componentType}
                        </p>
                        <p className="text-sm text-foreground mb-1">{c.description}</p>
                        <div className="text-xs text-muted-foreground">
                          <strong className="text-foreground">Objectives:</strong>
                          <ul className="mt-1 space-y-0.5 pl-1">
                            {c.learningObjectives
                              .split("\n")
                              .filter((l) => l.trim())
                              .map((l, li) => (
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

                      </div>
                    ))}
                  </div>
                </section>

                <div className="border-t border-border" />

                {/* Budget summary */}
                <section>
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                    <Wallet size={14} style={{ color: "oklch(0.28 0.08 258)" }} />
                    Budget & Support Needs
                  </h3>
                  <div className="space-y-2 text-sm">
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
                    {!budget.travelSupport && !budget.softwareSubscriptions && !budget.otherSupport && (
                      <p className="text-muted-foreground text-sm italic">No budget or support needs specified.</p>
                    )}
                  </div>
                </section>
                <div className="border-t border-border" />
                {/* Curriculum Criteria summary */}
                <section>
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                    <ShieldCheck size={14} style={{ color: "oklch(0.28 0.08 258)" }} />
                    Curriculum Compliance Criteria
                  </h3>
                  <div className="space-y-2">
                    {CRITERIA_ITEMS.map((item) => (
                      <div key={item.key} className="flex items-center gap-2.5 text-sm">
                        <span
                          className="shrink-0 w-4 h-4 rounded flex items-center justify-center"
                          style={{
                            background: criteria[item.key] ? "oklch(0.28 0.08 258)" : "oklch(0.92 0 0)",
                            color: "white",
                          }}
                        >
                          {criteria[item.key] ? (
                            <CheckCircle2 size={12} />
                          ) : (
                            <span className="text-[9px] font-bold text-muted-foreground">&#x2013;</span>
                          )}
                        </span>
                        <span className={criteria[item.key] ? "text-foreground" : "text-muted-foreground"}>
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </CardContent>
            </Card>
            {/* Confirmation notice */}
            <div
              className="rounded-xl p-4 border text-sm"
              style={{ background: "oklch(0.28 0.08 258 / 0.06)", borderColor: "oklch(0.28 0.08 258 / 0.2)", color: "oklch(0.28 0.08 258)" }}
            >
              <p className="font-medium mb-1">Ready to submit?</p>
              <p className="opacity-80">
                By clicking <strong>Submit</strong>, your course proposal will be formally submitted to the{" "}
                <strong>Curriculum Innovation Committee</strong> for review.
              </p>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(4)} className="gap-2">
                <ChevronLeft size={16} /> Back
              </Button>
              <Button
                onClick={handleFinalSubmit}
                disabled={finalSubmitMutation.isPending}
                className="gap-2 px-6"
                style={{ background: "oklch(0.28 0.08 258)", color: "white" }}
              >
                {finalSubmitMutation.isPending ? "Submitting…" : "Submit to Curriculum Innovation Committee"}
                <CheckCircle2 size={16} />
              </Button>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </PortalLayout>
  );
}

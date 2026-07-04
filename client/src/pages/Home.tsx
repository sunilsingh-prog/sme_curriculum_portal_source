import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { GraduationCap, ArrowRight, BookOpen, ClipboardCheck, Users } from "lucide-react";
import { useEffect } from "react";
import { useLocation } from "wouter";

export default function Home() {
  const { isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isAuthenticated, loading, navigate]);

  const features = [
    {
      icon: <BookOpen size={22} />,
      title: "Submit Course Proposals",
      desc: "Easily submit experiential learning components for your courses with a guided multi-step form.",
    },
    {
      icon: <ClipboardCheck size={22} />,
      title: "Track Your Submissions",
      desc: "Monitor the status of every submission in real time — from pending review to final decision.",
    },
    {
      icon: <Users size={22} />,
      title: "Committee Review",
      desc: "The Curriculum Innovation Committee reviews and provides feedback directly through the portal.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "oklch(0.975 0.006 240)" }}>
      {/* Header */}
      <header className="px-6 py-5 flex items-center justify-between max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-md"
            style={{ background: "oklch(0.28 0.08 258)" }}
          >
            <GraduationCap size={22} className="text-white" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "oklch(0.73 0.15 76)" }}>
              SME Portal
            </p>
            <p className="text-[11px] text-muted-foreground leading-tight">Curriculum Innovation</p>
          </div>
        </div>
        <a
          href={getLoginUrl()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white shadow-sm transition-all hover:opacity-90 active:scale-95"
          style={{ background: "oklch(0.28 0.08 258)" }}
        >
          Sign In
          <ArrowRight size={15} />
        </a>
      </header>

      {/* Hero */}
      <section className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20">
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-6 uppercase tracking-widest"
          style={{ background: "oklch(0.73 0.15 76 / 0.15)", color: "oklch(0.50 0.13 76)" }}
        >
          Curriculum Innovation Committee
        </div>

        <h1
          className="text-5xl md:text-6xl font-bold leading-tight mb-6 max-w-3xl"
          style={{ fontFamily: "'Playfair Display', serif", color: "oklch(0.16 0.025 255)" }}
        >
          SME Curriculum<br />
          <span style={{ color: "oklch(0.73 0.15 76)" }}>Innovation Portal</span>
        </h1>

        <p className="text-lg text-muted-foreground max-w-xl mb-10 leading-relaxed">
          A dedicated space for faculty to propose, document, and submit experiential learning
          components to the Curriculum Innovation Committee.
        </p>

        <a
          href={getLoginUrl()}
          className="inline-flex items-center gap-3 px-8 py-4 rounded-xl text-base font-semibold text-white shadow-lg transition-all hover:opacity-90 hover:shadow-xl active:scale-95"
          style={{ background: "oklch(0.28 0.08 258)" }}
        >
          <GraduationCap size={20} />
          Sign In to Get Started
          <ArrowRight size={18} />
        </a>

        <p className="mt-4 text-sm text-muted-foreground">
          Sign in with your institutional Google, Microsoft, Facebook, or Apple account.
          <br />Your account is created automatically on first login.
        </p>
      </section>

      {/* Feature cards */}
      <section className="max-w-5xl mx-auto w-full px-6 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {features.map((f) => (
            <div
              key={f.title}
              className="bg-white rounded-2xl p-6 shadow-sm border border-border hover:shadow-md transition-shadow"
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                style={{ background: "oklch(0.28 0.08 258 / 0.08)", color: "oklch(0.28 0.08 258)" }}
              >
                {f.icon}
              </div>
              <h3 className="font-semibold text-foreground mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} SME Curriculum Innovation Portal · Curriculum Innovation Committee
      </footer>
    </div>
  );
}

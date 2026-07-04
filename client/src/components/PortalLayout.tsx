import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { cn } from "@/lib/utils";
import {
  Bell,
  BookOpen,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: <LayoutDashboard size={18} /> },
  { label: "Course Submissions", href: "/submissions", icon: <ClipboardList size={18} /> },
  { label: "New Submission", href: "/submissions/new", icon: <BookOpen size={18} /> },
  { label: "Notifications", href: "/notifications", icon: <Bell size={18} /> },
];

const adminNavItems: NavItem[] = [
  { label: "Admin Panel", href: "/admin", icon: <ShieldCheck size={18} />, adminOnly: true },
];

interface PortalLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export default function PortalLayout({ children, title }: PortalLayoutProps) {
  const { user, isAuthenticated, loading } = useAuth();
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: unreadData } = trpc.notifications.unreadCount.useQuery(undefined, {
    enabled: isAuthenticated && !loading,
    refetchInterval: 30_000,
  });
  const unreadCount = unreadData?.count ?? 0;

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      queryClient.clear();
      window.location.href = "/";
    },
    onError: () => toast.error("Logout failed. Please try again."),
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          <p className="text-muted-foreground text-sm">Loading portal…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    window.location.href = getLoginUrl();
    return null;
  }

  const allNavItems = [
    ...navItems,
    ...(user?.role === "admin" ? adminNavItems : []),
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo / Brand */}
      <div className="px-6 py-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center"
            style={{ background: "oklch(0.73 0.15 76)" }}>
            <GraduationCap size={20} className="text-white" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: "oklch(0.73 0.15 76)" }}>SME Portal</p>
            <p className="text-[11px] leading-tight" style={{ color: "oklch(0.65 0.04 240)" }}>
              Curriculum Innovation
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {allNavItems.map((item) => {
          const isActive = location === item.href || location.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group",
                isActive
                  ? "text-white"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
              )}
              style={isActive ? { background: "oklch(0.73 0.15 76 / 0.25)", color: "oklch(0.73 0.15 76)" } : {}}
            >
              <span className={cn("shrink-0 transition-colors", isActive ? "" : "opacity-70 group-hover:opacity-100")}>
                {item.icon}
              </span>
              <span className="flex-1">{item.label}</span>
              {item.href === "/notifications" && unreadCount > 0 && (
                <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ background: "oklch(0.55 0.22 25)" }}>
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
              {isActive && <ChevronRight size={14} className="shrink-0 opacity-60" />}
            </Link>
          );
        })}
      </nav>

      {/* User profile */}
      <div className="px-3 py-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg">
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
            style={{ background: "oklch(0.73 0.15 76)", color: "oklch(0.16 0.025 255)" }}>
            {(user?.name ?? user?.email ?? "U").charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" style={{ color: "oklch(0.90 0.010 240)" }}>
              {user?.name ?? "Faculty"}
            </p>
            <p className="text-[11px] truncate" style={{ color: "oklch(0.60 0.03 240)" }}>
              {user?.email ?? ""}
            </p>
          </div>
        </div>
        <button
          onClick={() => logoutMutation.mutate()}
          className="mt-1 flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm transition-colors hover:bg-sidebar-accent"
          style={{ color: "oklch(0.65 0.04 240)" }}
        >
          <LogOut size={15} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop sidebar */}
      <aside
        className="hidden lg:flex flex-col w-64 shrink-0 fixed top-0 left-0 h-screen z-30"
        style={{ background: "var(--sidebar)" }}
      >
        <SidebarContent />
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside
            className="relative flex flex-col w-72 h-full z-50"
            style={{ background: "var(--sidebar)" }}
          >
            <button
              className="absolute top-4 right-4 p-1 rounded"
              style={{ color: "oklch(0.65 0.04 240)" }}
              onClick={() => setSidebarOpen(false)}
            >
              <X size={20} />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white/80 backdrop-blur border-b border-border px-6 py-4 flex items-center gap-4">
          <button
            className="lg:hidden p-1.5 rounded-md hover:bg-secondary text-foreground"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={20} />
          </button>
          {title && (
            <h1 className="text-lg font-semibold text-foreground tracking-tight">{title}</h1>
          )}
        </header>

        {/* Page content */}
        <main className="flex-1 p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

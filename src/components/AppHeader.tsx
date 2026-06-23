import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { CalendarCheck, FileText, FolderLock, LogOut, ShieldCheck, Users } from "lucide-react";
import { NotificationsBell } from "@/components/NotificationsBell";
import { cn } from "@/lib/utils";

export const AppHeader = () => {
  const { signOut, isAdmin, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const tabs = [
    { label: "Directory", path: "/", icon: Users },
    { label: "Memos", path: "/memos", icon: FileText },
    { label: "Leave", path: "/leave", icon: CalendarCheck },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl">
      <div className="container flex min-h-16 flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between lg:py-0">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2.5 transition-smooth hover:opacity-80"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-gradient-primary shadow-elegant">
            <FolderLock className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="text-left">
            <div className="text-sm font-semibold leading-none">Staff Files</div>
            <div className="text-[11px] text-muted-foreground">Document Management</div>
          </div>
        </button>

        <nav className="flex w-full gap-1 rounded-md border border-border/60 bg-card/55 p-1 lg:w-auto">
          {tabs.map(({ label, path, icon: Icon }) => {
            const active = path === "/" ? location.pathname === "/" || location.pathname.startsWith("/staff") : location.pathname.startsWith(path);
            return (
              <button
                key={path}
                onClick={() => navigate(path)}
                className={cn(
                  "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-sm px-3 text-xs font-medium text-muted-foreground transition-smooth hover:bg-muted/70 hover:text-foreground lg:flex-none",
                  active && "bg-primary text-primary-foreground shadow-elegant hover:bg-primary hover:text-primary-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center justify-end gap-2">
          {isAdmin && (
            <span className="hidden items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary sm:inline-flex">
              <ShieldCheck className="h-3 w-3" /> Admin
            </span>
          )}
          <NotificationsBell />
          <span className="hidden text-xs text-muted-foreground sm:inline">{user?.email}</span>
          <Button variant="ghost" size="sm" onClick={async () => { await signOut(); navigate("/auth"); }}>
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </div>
    </header>
  );
};

import { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

type AppErrorBoundaryProps = {
  children: ReactNode;
};

type AppErrorBoundaryState = {
  error: Error | null;
};

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = {
    error: null,
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App crashed", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-lg border border-border/70 bg-card/90 p-6 text-center shadow-card">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-destructive/10 text-destructive">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold">Something stopped the app from loading</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Refresh the page. If this keeps happening, check that the Supabase URL and publishable key are set.
          </p>
          <pre className="mt-4 max-h-32 overflow-auto rounded-md bg-background/70 p-3 text-left text-xs text-muted-foreground">
            {this.state.error.message}
          </pre>
          <Button className="mt-5 bg-gradient-primary text-primary-foreground shadow-elegant" onClick={() => window.location.reload()}>
            <RotateCcw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </main>
    );
  }
}

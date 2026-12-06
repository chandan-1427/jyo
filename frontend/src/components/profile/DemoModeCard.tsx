import { useState } from "react";
import { Play } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DemoIcon } from "@/components/ui/DemoIcon";
import { Notice } from "@/components/ui/Notice";

export function DemoModeCard({ isDemo, className }: { isDemo: boolean | undefined; className?: string }) {
  const { startDemo, stopDemo } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggle = async () => {
    setLoading(true);
    setError("");
    try {
      if (isDemo) await stopDemo();
      else await startDemo();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card
      className={className}
      title="Demo mode"
      icon={<DemoIcon />}
      description="Try Jyo with sample posts and requests. Nothing you do in demo mode is real."
      footer={
        <>
          <span className="inline-flex items-center gap-2 rounded-lg bg-lifted px-3 py-1.5 text-sm font-medium text-fg-muted">
            <span className={cn("size-2 rounded-full", isDemo ? "bg-leaf" : "bg-fg-subtle")} aria-hidden="true" />
            {isDemo ? "On" : "Off"}
          </span>
          <Button
            size="lg"
            variant={isDemo ? "outline" : "primary"}
            onClick={toggle}
            loading={loading}
            iconLeft={isDemo ? undefined : <Play className="size-[18px]" aria-hidden="true" />}
          >
            {loading ? (isDemo ? "Ending…" : "Starting…") : isDemo ? "Exit demo" : "Start demo"}
          </Button>
        </>
      }
    >
      {error && <Notice tone="error">{error}</Notice>}
    </Card>
  );
}

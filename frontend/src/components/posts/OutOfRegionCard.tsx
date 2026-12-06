import { useState } from "react";
import { MapPinOff } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { DemoIcon } from "@/components/ui/DemoIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";

// Shown on the Feed and Post food pages in place of the real page —
// see docs/demo-mode-plan.md. Jyo only operates in Tirupati, so a visitor
// outside the 20km radius would otherwise see an empty feed, or fill in a
// post only to have it refused.
export default function OutOfRegionCard() {
  const { startDemo } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleStart = async () => {
    setLoading(true);
    setError("");
    try {
      await startDemo();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the demo. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <EmptyState
      icon={<MapPinOff />}
      title="You're outside Tirupati"
      actions={
        <Button
          loadingLabel="Starting…"
          onClick={handleStart}
          loading={loading}
          iconLeft={<DemoIcon className="size-4" />}
        >
          Try the demo
        </Button>
      }
    >
      <p>Jyo only works within 20 km of Tirupati for now. You can still try it with sample posts in demo mode.</p>
      {error && <Notice tone="error" className="mt-5">{error}</Notice>}
    </EmptyState>
  );
}

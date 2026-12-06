import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { promptInstall, useCanInstall } from "@/lib/installPrompt";
import { isAppleMobile, isInstalled } from "@/lib/push";

// Offered on the profile page when the browser says Jyo can be installed. An
// iPhone has no button to press, only Share then Add to Home Screen, so it
// gets those words instead. In development the card always shows, with what
// the browser said, so the install flow can be checked again and again.
export function InstallCard({ className }: { className?: string }) {
  const canInstall = useCanInstall();
  if (isInstalled() || !(canInstall || isAppleMobile() || import.meta.env.DEV)) return null;

  return (
    <Card
      className={className}
      title="Install Jyo"
      icon={<Download />}
      description={
        canInstall
          ? undefined
          : isAppleMobile()
            ? "Tap Share, then Add to Home Screen."
            : "The browser hasn't offered to install Jyo (shown in development only)."
      }
      inlineAction
      action={canInstall && <Button className="min-w-28" onClick={() => void promptInstall()}>Install</Button>}
    />
  );
}

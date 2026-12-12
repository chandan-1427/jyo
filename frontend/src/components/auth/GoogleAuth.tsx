import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import type { z } from "zod";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api/api";
import { GOOGLE_CLIENT_ID, loadGoogle } from "@/lib/google";
import { googleDetailsSchema } from "@/lib/validation";
import { applyServerFieldErrors, useZodForm } from "@/lib/forms";
import { returnPath } from "@/lib/returnPath";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { Checkbox } from "@/components/ui/Checkbox";
import { Dialog } from "@/components/ui/Dialog";
import { Form } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";
import { TextField } from "@/components/ui/TextField";
import { textLinkClass } from "@/components/ui/TextLink";

type Details = z.output<typeof googleDetailsSchema>;
type Waiting = { credential: string; name: string; email: string };

// "Continue with Google" for the log in and sign up pages. Someone with an
// account (or whose email matches one) is signed in at once. A new person is
// asked for the two things Google can't tell us, a phone number and agreeing
// to the Terms, in a small dialog, then the same token is sent again.
export function GoogleAuth() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState<Waiting | null>(null);

  const signIn = useMutation({
    mutationFn: (body: { credential: string } & Partial<Details>) =>
      apiFetch("/auth/google", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (data, body) => {
      if (data.status === "signup_required") {
        setWaiting({ credential: body.credential, name: data.name, email: data.email });
        return;
      }
      login(data.user);
      navigate(returnPath(location.state), { replace: true });
    },
  });

  const [unavailable, setUnavailable] = useState(false);

  if (!GOOGLE_CLIENT_ID || unavailable) return null;

  const failure = error || (signIn.error && !waiting ? signIn.error.message : "");

  return (
    <>
      <div className="my-5 flex items-center gap-3 text-sm text-fg-subtle" role="separator">
        <span className="h-px flex-1 bg-fg/10" />
        or
        <span className="h-px flex-1 bg-fg/10" />
      </div>

      {failure && <Notice tone="error" className="mb-4">{failure}</Notice>}

      <GoogleButton
        onCredential={(credential) => {
          setError("");
          signIn.mutate({ credential });
        }}
        onUnavailable={() => setUnavailable(true)}
      />

      {waiting && (
        <DetailsDialog
          waiting={waiting}
          pending={signIn.isPending}
          error={signIn.error}
          onClose={() => {
            setWaiting(null);
            signIn.reset();
          }}
          onSubmit={(details) => signIn.mutate({ credential: waiting.credential, ...details })}
          onExpired={(message) => {
            setWaiting(null);
            setError(message);
          }}
        />
      )}
    </>
  );
}

// The button is drawn here, in the app's own style, so it follows the theme
// and matches the other buttons. Google only hands out a sign-in token
// through its own button, which is an iframe that can't be styled; so the real
// one sits over this one, invisible, and receives the click. Hover and focus
// on it are passed back to the drawn one through the wrapper, since the page
// can't see inside the iframe. Also used to confirm deleting an account that
// has no password to type.
export function GoogleButton({
  onCredential,
  onUnavailable,
}: {
  onCredential: (credential: string) => void;
  onUnavailable?: () => void;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const latest = useRef({ onCredential, onUnavailable });
  useEffect(() => {
    latest.current = { onCredential, onUnavailable };
  });

  useEffect(() => {
    const clientId = GOOGLE_CLIENT_ID;
    const box = wrapper.current;
    const parent = slot.current;
    if (!clientId || !box || !parent) return;
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    let drawnAt = 0;

    // Google's button has a fixed pixel width (and is 40px tall), so it's
    // redrawn when the space changes, to keep covering the whole button.
    const draw = (google: Awaited<ReturnType<typeof loadGoogle>>) => {
      const width = Math.min(400, Math.floor(box.clientWidth));
      if (width < 120 || width === drawnAt) return;
      drawnAt = width;
      parent.replaceChildren();
      google.renderButton(parent, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width,
      });
    };

    loadGoogle().then(
      (google) => {
        if (cancelled) return;
        google.initialize({
          client_id: clientId,
          callback: ({ credential }) => credential && latest.current.onCredential(credential),
        });
        draw(google);
        observer = new ResizeObserver(() => draw(google));
        observer.observe(box);
      },
      () => !cancelled && latest.current.onUnavailable?.()
    );
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, []);

  return (
    <div ref={wrapper} className="group/google relative mx-auto h-11 w-full max-w-100 overflow-hidden rounded-xl">
      <span
        aria-hidden="true"
        className={cn(
          buttonClasses({ variant: "secondary", size: "lg", fullWidth: true }),
          "pointer-events-none absolute inset-0 group-hover/google:rounded-sm group-hover/google:opacity-85",
          "group-focus-within/google:outline-2 group-focus-within/google:outline-offset-2 group-focus-within/google:outline-leaf"
        )}
      >
        <GoogleLogo />
        Continue with Google
      </span>
      {/* 40px tall from Google, stretched to the drawn button's 44px. */}
      <div ref={slot} className="absolute left-0 top-0 origin-top-left scale-y-110 opacity-[0.01]" />
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 18 18" className="size-[18px]" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
    </svg>
  );
}

function DetailsDialog({
  waiting,
  pending,
  error,
  onClose,
  onSubmit,
  onExpired,
}: {
  waiting: Waiting;
  pending: boolean;
  error: Error | null;
  onClose: () => void;
  onSubmit: (details: Details) => void;
  onExpired: (message: string) => void;
}) {
  const { register, handleSubmit, setError, formState: { errors } } = useZodForm<
    z.input<typeof googleDetailsSchema>,
    Details
  >(googleDetailsSchema, { phone: "" });

  // The Google token is only good for about an hour; a refused one means
  // starting over from the button. Field errors go under their fields.
  useEffect(() => {
    if (!(error instanceof ApiError)) return;
    if (error.status === 401) onExpired(error.message);
    else applyServerFieldErrors(error, setError, ["phone", "acceptTerms"]);
  }, [error, onExpired, setError]);

  const general = error && !(error instanceof ApiError && (error.details || error.status === 401)) ? error.message : "";

  return (
    <Dialog
      title="One more step"
      description={
        <>
          Welcome, {waiting.name}. We'll use <span className="break-all font-medium text-fg">{waiting.email}</span>.
          Add your phone number to finish.
        </>
      }
      onClose={onClose}
    >
      <Form pending={pending} onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <TextField
          label="Phone number"
          type="tel"
          inputMode="numeric"
          maxLength={10}
          placeholder="10-digit mobile number"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register("phone")}
        />

        <div>
          <Checkbox
            {...register("acceptTerms")}
            className="items-start font-normal text-fg-muted"
            aria-invalid={errors.acceptTerms ? true : undefined}
            label={
              <span>
                I'm 18 or older and agree to the{" "}
                <a href="/terms" target="_blank" rel="noopener noreferrer" className={textLinkClass}>Terms</a> and{" "}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className={textLinkClass}>Privacy Policy</a>
              </span>
            }
          />
          {errors.acceptTerms && (
            <p className="mt-1.5 text-[13px] leading-snug text-danger">{errors.acceptTerms.message}</p>
          )}
        </div>

        {general && <Notice tone="error">{general}</Notice>}

        <Button type="submit" size="lg" fullWidth loading={pending} loadingLabel="Creating account…">
          Create account
        </Button>
      </Form>
    </Dialog>
  );
}

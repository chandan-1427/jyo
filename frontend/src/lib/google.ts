// Sign in with Google runs from Google's own script, which draws the button
// and hands back a signed ID token; the server checks the token (see the
// API's /auth/google). It's loaded only on the pages that show the button.
export const GOOGLE_CLIENT_ID: string | undefined = import.meta.env.VITE_GOOGLE_CLIENT_ID || undefined;

type GoogleId = {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    use_fedcm_for_button?: boolean;
  }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let script: Promise<GoogleId> | null = null;

export function loadGoogle(): Promise<GoogleId> {
  script ??= new Promise<GoogleId>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = "https://accounts.google.com/gsi/client";
    tag.async = true;
    tag.onload = () => (window.google ? resolve(window.google.accounts.id) : reject(new Error("Google script missing")));
    tag.onerror = () => {
      script = null; // an offline visit can try again later
      reject(new Error("Google script blocked"));
    };
    document.head.appendChild(tag);
  });
  return script;
}

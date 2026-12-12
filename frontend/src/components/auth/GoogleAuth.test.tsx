import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const login = vi.fn();
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ login, user: null }) }));

// Google's script is replaced by a fake that remembers the callback it was
// given, so a test can play the part of the person finishing Google's popup.
const google = vi.hoisted(() => ({
  clientId: "client-id" as string | undefined,
  loads: null as null | (() => Promise<unknown>),
  callback: null as null | ((r: { credential?: string }) => void),
}));
vi.mock("@/lib/google", () => ({
  get GOOGLE_CLIENT_ID() {
    return google.clientId;
  },
  loadGoogle: () => google.loads!(),
}));

import { GoogleAuth } from "./GoogleAuth";

const fakeGoogle = () =>
  Promise.resolve({
    initialize: (config: { callback: (r: { credential?: string }) => void }) => {
      google.callback = config.callback;
    },
    renderButton: vi.fn(),
  });

let fetchMock: ReturnType<typeof vi.fn>;
const reply = (status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
  );
const sent = (n = 0) => JSON.parse(fetchMock.mock.calls[n][1].body as string);

function renderGoogleAuth() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <GoogleAuth />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const finishGooglePopup = async (credential = "google-token") => {
  await waitFor(() => expect(google.callback).not.toBeNull());
  google.callback!({ credential });
};

beforeEach(() => {
  google.clientId = "client-id";
  google.loads = fakeGoogle;
  google.callback = null;
  login.mockReset();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  // jsdom doesn't implement showModal, which the Dialog opens itself with.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("GoogleAuth", () => {
  it("shows nothing when no Google client ID is configured", () => {
    google.clientId = undefined;
    renderGoogleAuth();
    expect(screen.queryByText("Continue with Google")).toBeNull();
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("shows nothing when Google's script can't load (an ad blocker, no network)", async () => {
    google.loads = () => Promise.reject(new Error("blocked"));
    renderGoogleAuth();
    await waitFor(() => expect(screen.queryByText("Continue with Google")).toBeNull());
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("logs an existing person straight in", async () => {
    reply(200, { message: "Logged in successfully", user: { id: "u1", name: "Ravi", email: "ravi@example.com" } });
    renderGoogleAuth();
    expect(screen.getByText("Continue with Google")).toBeTruthy();

    await finishGooglePopup();

    await waitFor(() => expect(login).toHaveBeenCalledWith({ id: "u1", name: "Ravi", email: "ravi@example.com" }));
    expect(sent()).toEqual({ credential: "google-token" });
    expect(screen.queryByText("One more step")).toBeNull();
  });

  it("asks a new person for a phone number and the Terms before creating anything", async () => {
    reply(200, { status: "signup_required", name: "Ravi Kumar", email: "ravi@example.com" });
    renderGoogleAuth();
    await finishGooglePopup();

    expect(await screen.findByText("One more step")).toBeTruthy();
    expect(screen.getByText("ravi@example.com")).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it("refuses a bad phone number or unticked Terms without calling the API again", async () => {
    reply(200, { status: "signup_required", name: "Ravi Kumar", email: "ravi@example.com" });
    renderGoogleAuth();
    await finishGooglePopup();
    await screen.findByText("One more step");

    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Enter a valid 10-digit phone number")).toBeTruthy();
    expect(screen.getByText("Agree to the Terms and Privacy Policy to sign up")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends the same token with the details, then logs the new account in", async () => {
    reply(200, { status: "signup_required", name: "Ravi Kumar", email: "ravi@example.com" });
    reply(201, { message: "Account created", user: { id: "u2", name: "Ravi Kumar", email: "ravi@example.com" } });
    renderGoogleAuth();
    await finishGooglePopup("first-token");
    await screen.findByText("One more step");

    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "9876543210" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(login).toHaveBeenCalledTimes(1));
    expect(sent(1)).toEqual({ credential: "first-token", phone: "9876543210", acceptTerms: true });
  });

  it("puts the server's complaint about the phone number under the field", async () => {
    reply(200, { status: "signup_required", name: "Ravi Kumar", email: "ravi@example.com" });
    reply(400, { error: "Invalid input", details: { phone: ["Enter a valid 10-digit phone number"] } });
    renderGoogleAuth();
    await finishGooglePopup();
    await screen.findByText("One more step");

    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "9876543210" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Enter a valid 10-digit phone number")).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it("closes the dialog and says so when Google's token has expired meanwhile", async () => {
    reply(200, { status: "signup_required", name: "Ravi Kumar", email: "ravi@example.com" });
    reply(401, { error: "Google sign-in didn't work. Please try again." });
    renderGoogleAuth();
    await finishGooglePopup();
    await screen.findByText("One more step");

    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "9876543210" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Google sign-in didn't work. Please try again.")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("One more step")).toBeNull());
  });

  it("shows a refusal such as a suspended account above the button", async () => {
    reply(403, { error: "This account has been suspended." });
    renderGoogleAuth();
    await finishGooglePopup();

    expect(await screen.findByText("This account has been suspended.")).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });
});

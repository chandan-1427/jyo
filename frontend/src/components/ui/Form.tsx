import type { ComponentProps } from "react";

// A <form> that locks while it's being sent. Once the button is pressed, the
// fields can't be changed, so what's on screen is what was sent (an edit
// during the request would look saved when it wasn't), and a second press or
// Enter can't send it twice. Everything inside stays readable, unlike
// `inert`, so a screen reader still finds the button's "Logging in…". It's a
// disabled fieldset with `display: contents`, so the form's own layout classes
// (flex, grid, gap) still arrange the fields directly, and it covers every
// control, photo pickers and show-password buttons included. The values
// react-hook-form already holds are untouched.
export function Form({ pending = false, children, ...form }: ComponentProps<"form"> & { pending?: boolean }) {
  return (
    <form {...form}>
      <fieldset disabled={pending} className="form-lock contents">
        {children}
      </fieldset>
    </form>
  );
}

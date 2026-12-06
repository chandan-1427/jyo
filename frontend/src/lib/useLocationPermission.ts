import { useCallback, useEffect, useState } from "react";

// What this browser says about location for Jyo. null means it can't say
// (no Permissions API), where the button just asks and sees what happens.
export type LocationPermission = "granted" | "prompt" | "denied" | null;

export const hasGeolocation = () => typeof navigator !== "undefined" && "geolocation" in navigator;

export function useLocationPermission() {
  const [state, setState] = useState<LocationPermission>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let status: PermissionStatus | undefined;
    let cancelled = false;
    const update = () => status && setState(status.state);
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((result) => {
        if (cancelled) return;
        status = result;
        update();
        result.addEventListener("change", update);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      status?.removeEventListener("change", update);
    };
  }, []);

  // Asks the browser itself, whatever the environment: Jyo's own location
  // helper uses a fixed Tirupati point outside production, which would never
  // show the browser's prompt. Only ever from a tap, and the position isn't
  // kept or sent anywhere; the point is the browser remembering the answer.
  const ask = useCallback(() => {
    setError(null);
    setAsking(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        setAsking(false);
        setState("granted");
      },
      (failure) => {
        setAsking(false);
        if (failure.code === failure.PERMISSION_DENIED) setState("denied");
        else setError("We couldn't find your location. Check it is turned on for your device, then try again.");
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  return { state, error, asking, ask };
}

/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IN_MS, OUT_MS, slideClasses } from "./motion";

// Read as a file (tests run from the package folder): the test setup doesn't
// hand stylesheets over as text.
const css = readFileSync("src/index.css", "utf8");
const variable = (name: string) => new RegExp(name + ": *([0-9]+)ms").exec(css)?.[1];

describe("motion", () => {
  it("keeps the CSS durations in step with the timers that wait for them", () => {
    expect(Number(variable("--motion-in"))).toBe(IN_MS);
    expect(Number(variable("--motion-out"))).toBe(OUT_MS);
  });

  it("is quicker in than out, and hides what has left", () => {
    expect(IN_MS).toBeLessThan(OUT_MS);
    expect(slideClasses(true)).toContain("visible");
    expect(slideClasses(false)).toContain("invisible");
  });

  it("slides back towards the side it came from", () => {
    expect(slideClasses(false, "right")).toContain("translate-x-3");
    expect(slideClasses(false, "top")).toContain("-translate-y-2");
  });
});

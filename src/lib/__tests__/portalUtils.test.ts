import { describe, it, expect } from "vitest";
import {
  extractOSFromUrl,
  generatePortalSearchVariants,
  matchesPortalRecord,
  normalizePortalCode,
} from "../portalUtils";

describe("Portal OS URL Extraction (extractOSFromUrl)", () => {
  it("preserves internal slashes in /portal-cliente/OS-ATPS2026/0030", () => {
    expect(
      extractOSFromUrl({ pathname: "/portal-cliente/OS-ATPS2026/0030", search: "", hash: "" })
    ).toBe("OS-ATPS2026/0030");
  });

  it("preserves internal slashes in /portal/OS-2026/0042/", () => {
    expect(
      extractOSFromUrl({ pathname: "/portal/OS-2026/0042/", search: "", hash: "" })
    ).toBe("OS-2026/0042");
  });

  it("decodes URL-encoded slashes (%2F) in pathname", () => {
    expect(
      extractOSFromUrl({ pathname: "/portal-cliente/OS-ATPS2026%2F0030", search: "", hash: "" })
    ).toBe("OS-ATPS2026/0030");
  });

  it("extracts OS with slashes from hash routes (#/portal-cliente/... and #/portal/...)", () => {
    expect(
      extractOSFromUrl({ pathname: "/", search: "", hash: "#/portal-cliente/OS-ATPS2026/0030" })
    ).toBe("OS-ATPS2026/0030");

    expect(
      extractOSFromUrl({ pathname: "/", search: "", hash: "#/portal/OS-2026/0123" })
    ).toBe("OS-2026/0123");
  });

  it("extracts OS from query params (?os=..., ?id=..., ?codigo=..., ?agendamento=...) and hash query params", () => {
    expect(
      extractOSFromUrl({ pathname: "/portal-cliente", search: "?os=OS-ATPS2026/0030", hash: "" })
    ).toBe("OS-ATPS2026/0030");

    expect(
      extractOSFromUrl({ pathname: "/", search: "?codigo=BK-0091", hash: "" })
    ).toBe("BK-0091");

    expect(
      extractOSFromUrl({ pathname: "/", search: "", hash: "#/portal?os=OS-ATPS2026/0099" })
    ).toBe("OS-ATPS2026/0099");
  });

  it("returns empty string when portal route has no OS parameter", () => {
    expect(extractOSFromUrl({ pathname: "/portal-cliente", search: "", hash: "" })).toBe("");
    expect(extractOSFromUrl({ pathname: "/portal-cliente/", search: "", hash: "" })).toBe("");
    expect(extractOSFromUrl({ pathname: "/", search: "", hash: "#/portal" })).toBe("");
  });
});

describe("Portal OS Search Variants (generatePortalSearchVariants)", () => {
  it("generates slash, hyphen, ATPS-prefixed, and padded/unpadded variants for OS-ATPS2026/0038", () => {
    const variants = generatePortalSearchVariants("OS-ATPS2026/0038");
    expect(variants).toContain("OS-ATPS2026/0038");
    expect(variants).toContain("ATPS2026/0038");
    expect(variants).toContain("OS-ATPS-2026/0038");
    expect(variants).toContain("OS-ATPS2026-0038");
    expect(variants).toContain("OS-2026/0038");
    expect(variants).toContain("OS-ATPS2026/38");
    expect(variants).toContain("0038");
    expect(variants.length).toBeGreaterThan(15);
  });

  it("generates canonical OS variants from numeric short code 30", () => {
    const year = new Date().getFullYear().toString();
    const variants = generatePortalSearchVariants("30");
    expect(variants).toContain("0030");
    expect(variants).toContain(`OS-${year}/0030`);
    expect(variants).toContain(`OS-ATPS${year}/0030`);
  });

  it("returns empty array on blank input", () => {
    expect(generatePortalSearchVariants("   ")).toEqual([]);
  });
});

describe("Portal Record Matching (matchesPortalRecord)", () => {
  it("preserves mixed-case Firestore IDs and strips # or Nº prefixes", () => {
    const mixedVariants = generatePortalSearchVariants("aBcD1234EfGh");
    expect(mixedVariants[0]).toBe("aBcD1234EfGh");

    const hashVariants = generatePortalSearchVariants("#OS-ATPS2026/0038");
    expect(hashVariants).toContain("OS-ATPS2026/0038");

    const atVariants = generatePortalSearchVariants("38");
    const year = new Date().getFullYear().toString();
    expect(atVariants).toContain(`OS-AT${year}/0038`);
    expect(atVariants).toContain(`OS-AMAT${year}/0038`);
  });

  it("matches exact and variant OS-ATPS formats without cross-year false positives", () => {
    expect(normalizePortalCode(" os-atps 2026/0038 ")).toBe("OSATPS20260038");

    expect(
      matchesPortalRecord({ id: "doc1", osNumber: "OS-ATPS2026/0038" }, "OS-ATPS2026/0038")
    ).toBe(true);
    expect(
      matchesPortalRecord({ id: "doc2", osNumber: "ATPS2026/0038" }, "OS-ATPS2026/0038")
    ).toBe(true);
    expect(
      matchesPortalRecord({ id: "doc3", osNumber: "OS-ATPS 2026/0038" }, "OS-ATPS2026/0038")
    ).toBe(true);
    expect(
      matchesPortalRecord({ id: "doc4", osNumber: "OS-2026/0038" }, "OS-ATPS2026/0038")
    ).toBe(true);
    expect(
      matchesPortalRecord({ id: "doc5", scheduleNumber: "AG-2026/0038" }, "0038")
    ).toBe(true);

    // Não deve cruzar anos quando o termo especifica 2026
    expect(
      matchesPortalRecord({ id: "doc6", osNumber: "OS-ATPS2025/0038" }, "OS-ATPS2026/0038")
    ).toBe(false);
  });
});


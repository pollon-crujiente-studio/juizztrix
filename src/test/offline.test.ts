import { describe, expect, it } from "vitest";
import { isPreviewHost } from "@/lib/offline";

describe("where the offline copy may be installed", () => {
  it("is allowed on the published address and on custom domains", () => {
    expect(isPreviewHost("juizztrix.lovable.app")).toBe(false);
    expect(isPreviewHost("juizztrix.com")).toBe(false);
    expect(isPreviewHost("preview-v2--shop.example.com")).toBe(false);
  });

  it("is refused on every preview address", () => {
    expect(isPreviewHost("id-preview--6a49c51c-e372-4894-a350-cf6202e13f30.lovable.app")).toBe(true);
    expect(isPreviewHost("id-preview-f7c4d2cd--6a49c51c-e372-4894-a350-cf6202e13f30.lovable.app")).toBe(true);
    expect(isPreviewHost("preview--juizztrix.lovable.app")).toBe(true);
    expect(isPreviewHost("project--6a49c51c-e372-4894-a350-cf6202e13f30-dev.lovable.app")).toBe(true);
    expect(isPreviewHost("abc.lovableproject.com")).toBe(true);
    expect(isPreviewHost("beta.lovable.dev")).toBe(true);
  });
});

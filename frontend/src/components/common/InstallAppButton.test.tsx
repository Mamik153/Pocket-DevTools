import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InstallMode } from "@/hooks/usePwaInstall";

const mockHookState: {
  canShow: boolean;
  installMode: InstallMode | null;
  promptInstall: () => Promise<"accepted" | "dismissed" | "manual">;
  dismiss: () => void;
} = {
  canShow: true,
  installMode: "native",
  promptInstall: vi.fn(async () => "accepted" as const),
  dismiss: vi.fn(),
};

vi.mock("@/hooks/usePwaInstall", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/usePwaInstall")>();
  return {
    ...actual,
    usePwaInstall: () => mockHookState,
  };
});

import {
  InstallAppButton,
  MobileInstallActionButton,
} from "@/components/common/InstallAppButton";
import { MobileBottomDrawer } from "@/components/ui/mobile-drawer";

beforeEach(() => {
  mockHookState.canShow = true;
  mockHookState.installMode = "native";
});

describe("InstallAppButton", () => {
  it("renders nothing when running from webapp or dismissed (canShow=false)", () => {
    mockHookState.canShow = false;
    expect(renderToStaticMarkup(<InstallAppButton />)).toBe("");
    expect(renderToStaticMarkup(<MobileInstallActionButton expanded />)).toBe("");
  });

  it("renders desktop dismissable 'Install as app' pill without a floating mobile button", () => {
    const html = renderToStaticMarkup(<InstallAppButton />);
    expect(html).toContain("Install as app");
    expect(html).toContain("Dismiss install prompt");
    expect(html).toContain("hidden md:flex");
    expect(html).not.toContain("bottom-10");
  });

  it("supports an inline mobile action without covering tool content", () => {
    const html = renderToStaticMarkup(<MobileInstallActionButton expanded={false} className="md:hidden" />);
    expect(html).toContain('aria-label="Install"');
    expect(html).not.toContain("bottom-10");
    expect(html).toContain("md:hidden");
  });
});

describe("MobileInstallActionButton", () => {
  it("shows only the circular install icon when collapsed (scrolling down)", () => {
    const html = renderToStaticMarkup(<MobileInstallActionButton expanded={false} />);
    expect(html).toContain('aria-label="Install"');
    expect(html).toContain('data-expanded="false"');
    expect(html).toMatch(/<span[^>]*aria-hidden="true"[^>]*>Install<\/span>/);
  });

  it("expands width to show the icon with 'Install' text when scrolling up", () => {
    const html = renderToStaticMarkup(<MobileInstallActionButton expanded />);
    expect(html).toContain('data-expanded="true"');
    expect(html).toMatch(/<span[^>]*aria-hidden="false"[^>]*>Install<\/span>/);
  });

  it("wires Safari manual install modal when installMode is safari-ios", () => {
    mockHookState.installMode = "safari-ios";
    const html = renderToStaticMarkup(<MobileInstallActionButton expanded />);
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("absolute bottom-full");
  });

  it("omits the header cross button on MobileBottomDrawer when showCloseButton=false", () => {
    const html = renderToStaticMarkup(
      <MobileBottomDrawer
        open
        onClose={() => {}}
        title="Install Pocket DevTools"
        showCloseButton={false}
      >
        <p>Steps</p>
      </MobileBottomDrawer>,
    );
    expect(html).toContain("Install Pocket DevTools");
    expect(html).not.toContain("Close Install Pocket DevTools");
  });
});

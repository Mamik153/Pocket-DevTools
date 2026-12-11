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

vi.mock("@/hooks/usePwaInstall", () => ({
  usePwaInstall: () => mockHookState,
}));

import { InstallAppButton } from "@/components/common/InstallAppButton";

beforeEach(() => {
  mockHookState.canShow = true;
  mockHookState.installMode = "native";
});

describe("InstallAppButton", () => {
  it("renders nothing when running from webapp or dismissed (canShow=false)", () => {
    mockHookState.canShow = false;
    expect(renderToStaticMarkup(<InstallAppButton />)).toBe("");
  });

  it("renders a compact dismissable 'Install as app' pill when installable", () => {
    const html = renderToStaticMarkup(<InstallAppButton isHomeRoute />);
    expect(html).toContain("Install as app");
    expect(html).toContain("Dismiss install prompt");
    expect(html).toContain("bottom-[calc(4.5rem+env(safe-area-inset-bottom))]");
  });

  it("positions cleanly above footer on tool routes", () => {
    const html = renderToStaticMarkup(<InstallAppButton isHomeRoute={false} />);
    expect(html).toContain("bottom-10");
  });
});

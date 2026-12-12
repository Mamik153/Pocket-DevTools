import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ErrorPage,
  RootErrorPage,
  formatErrorMessage,
  isAssetLoadError,
} from "@/routes/ErrorPage";
import { NotFoundPage } from "@/routes/NotFoundPage";

describe("NotFoundPage", () => {
  it("renders branded 404 UI, requested path, navigation actions, and popular tool links", () => {
    const html = renderToStaticMarkup(<NotFoundPage pathname="/missing/tool" />);

    expect(html).toContain("404");
    expect(html).toContain("Route not found");
    expect(html).toContain("<h1");
    expect(html).toContain("Page not found");
    expect(html).toContain("/missing/tool");
    expect(html).toContain("Back to all tools");
    expect(html).toContain("Go back");
    expect(html).toContain("/pdf-toolkit");
    expect(html).toContain("/json-beautifier");
    expect(html).toContain("/markdown-to-pdf");
    expect(html).toContain("/image-converter");
  });

  it("omits the path pill when pathname is root or absent", () => {
    const html = renderToStaticMarkup(<NotFoundPage pathname="/" />);
    expect(html).not.toContain("Path:");
  });
});

describe("ErrorPage & RootErrorPage", () => {
  it("classifies CSS preload and dynamic module errors as asset load errors", () => {
    expect(isAssetLoadError("Unable to preload CSS for /assets/index-BUmRdlXt.css")).toBe(true);
    expect(isAssetLoadError("Failed to fetch dynamically imported module: /assets/foo.js")).toBe(true);
    expect(isAssetLoadError("Cannot read properties of undefined")).toBe(false);
    expect(formatErrorMessage(new Error("Boom"))).toBe("Boom");
    expect(formatErrorMessage(null)).toContain("unexpected error");
  });

  it("renders specialized asset-load recovery UI without duplicate reload buttons", () => {
    const html = renderToStaticMarkup(
      <ErrorPage error={new Error("Unable to preload CSS for /assets/index-BUmRdlXt.css")} />,
    );

    expect(html).toContain("Asset Load Error");
    expect(html).toContain("Couldn&#x27;t load this tool&#x27;s files");
    expect(html).toContain("Show error details");
    expect(html).toContain("Back to all tools");
    expect(html.match(/Reload page/g)?.length).toBe(1);
    expect(html).not.toContain("Try again");
  });

  it("renders runtime error UI with try again, reload, and standalone root shell", () => {
    const html = renderToStaticMarkup(
      <RootErrorPage error={new Error("Unexpected render crash")} reset={() => {}} />,
    );

    expect(html).toContain("Unexpected Error");
    expect(html).toContain("Something went wrong");
    expect(html).toContain("Try again");
    expect(html).toContain("Reload page");
    expect(html).toContain('href="/"');
    expect(html).toContain("min-h-dvh");
  });
});

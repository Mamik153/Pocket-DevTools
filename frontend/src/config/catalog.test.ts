/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { categoryFor, categories, searchTools } from "./catalog";
import { resourceSections } from "./resources";
import { actionIconIds, toolIconSrc } from "./toolVisuals";
import { tools } from "./tools";

describe("tool catalog", () => {
  it("lists every visible tool once in the directory", () => {
    const visible = tools.filter((tool) => tool.showOnHome !== false).map(({ id }) => id);
    expect(categories.flatMap(({ ids }) => [...ids]).sort()).toEqual(visible.sort());
  });

  it("provides a distinct WebP for every tool, action, category and resource section", () => {
    const ids = [
      ...tools.map(({ id }) => id),
      ...actionIconIds,
      ...resourceSections.map(({ icon }) => icon),
      "category-all",
      ...categories.map(({ id }) => `category-${id}` as const),
    ] as const;
    const icons = ids.map((id) => {
      const path = new URL(`../../public${toolIconSrc(id)}`, import.meta.url);
      const file = readFileSync(path);
      expect(file.toString("ascii", 8, 12), id).toBe("WEBP");
      return file.toString("base64");
    });
    expect(new Set(icons).size).toBe(ids.length);
  });

  it("ranks direct actions ahead of general toolkits and omits hidden tools", () => {
    expect(searchTools(" pdf MERGE ")[0].id).toBe("pdf-merge");
    expect(searchTools("resize image")[0].id).toBe("image-resize-compress");
    expect(searchTools("")).not.toContainEqual(expect.objectContaining({ id: "downloader" }));
  });

  it("keeps nested search results in their parent group", () => {
    expect(categoryFor(searchTools("merge pdf")[0]).id).toBe("docs");
    expect(categoryFor(searchTools("resize image")[0]).id).toBe("media");
  });
});

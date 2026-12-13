import type { ResourceIconId, ToolAccentTone } from "./toolVisuals";

export interface ResourceLink {
  name: string;
  href: string;
}

export interface ResourceSection {
  title: "UI Components" | "AI Frameworks" | "Online Compilers" | "Reading Material";
  icon: ResourceIconId;
  tone: ToolAccentTone;
  description: string;
  links: ResourceLink[];
}

export const resourceSections: ResourceSection[] = [
  {
    title: "UI Components",
    icon: "resource-ui",
    tone: "blue",
    description: "Libraries and inspiration for your next interface.",
    links: [
      { name: "shadcn/ui", href: "https://ui.shadcn.com/" },
      { name: "Chakra UI", href: "https://chakra-ui.com/" },
      { name: "bencho.dev", href: "https://bencho.dev" },
      { name: "libraries.dev", href: "https://libraries.dev" },
      { name: "cuelume.dev", href: "https://cuelume.dev" },
      { name: "21st.dev", href: "https://21st.dev" },
      { name: "Magic UI", href: "https://magicui.design" },
      { name: "Aceternity UI", href: "https://ui.aceternity.com" },
      { name: "Kokonut UI Pro", href: "https://kokonutui.pro" },
      { name: "Astryx", href: "https://astryx.atmeta.com" },
      { name: "LiquidGlass", href: "https://liquidglass.onemorethink.dev/docs" },
      { name: "Easy UI", href: "https://easyui.site" }
    ],
  },
  {
    title: "AI Frameworks",
    icon: "resource-ai",
    tone: "violet",
    description: "Frameworks for building with language models.",
    links: [
      { name: "LangChain", href: "https://www.langchain.com/" },
      { name: "LlamaIndex", href: "https://www.llamaindex.ai/" },
      { name: "Haystack", href: "https://haystack.deepset.ai/" },
      { name: "Vercel AI SDK", href: "https://sdk.vercel.ai/" },
      { name: "Open UI", href: "https://www.openui.com/" },
    ],
  },
  {
    title: "Online Compilers",
    icon: "resource-compilers",
    tone: "orange",
    description: "Build, run, and share code in your browser.",
    links: [
      { name: "Replit", href: "https://replit.com/" },
      { name: "StackBlitz", href: "https://stackblitz.com/" },
      { name: "CodeSandbox", href: "https://codesandbox.io/" },
      { name: "JDoodle", href: "https://www.jdoodle.com/" },
      { name: "Programiz", href: "https://www.programiz.com/" },
    ],
  },
  {
    title: "Reading Material",
    icon: "resource-reading",
    tone: "emerald",
    description: "Documentation and guides to keep learning.",
    links: [
      { name: "MDN Web Docs", href: "https://developer.mozilla.org/" },
      { name: "freeCodeCamp", href: "https://www.freecodecamp.org/" },
      { name: "Refactoring.Guru", href: "https://refactoring.guru/" },
      { name: "System Design Primer", href: "https://github.com/donnemartin/system-design-primer" },
      { name: "Attention Is All You Need", href: "https://arxiv.org/pdf/1706.03762v7" },
      { name: "Foundational Large Language Models & Text Generation", href: "https://www.kaggle.com/whitepaper-foundational-llm-and-text-generation" },
      { name: "Building effective agents", href: "https://www.anthropic.com/research/building-effective-agents" },
      { name: "Evaluating agents", href: "https://www.braintrust.dev/blog/evaluating-agents" }
    ],
  },
];

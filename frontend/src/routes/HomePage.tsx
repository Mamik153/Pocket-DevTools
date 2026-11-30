import type { LucideIcon } from "lucide-react";
import {
  Binary,
  ArrowUpRight,
  BookOpen,
  Braces,
  Clock3,
  Download,
  EyeOff,
  FileCheck2,
  FileDown,
  FilePenLine,
  FileStack,
  Fingerprint,
  KeyRound,
  Link2,
  Link2Off,
  Lock,
  Image as ImageIcon,
  FileImage,
  PenLine,
  Star,
  FileType,
  FileCode,
  ScanSearch,
  ScanText,
  Search,
  Shrink,
  Sparkles,
  Stamp,
  Tags,
  Unlock,
  Music2,
  Layers,
  Cpu,
  SquareTerminal,
} from "lucide-react";
import { ToolCard } from "@/components/home/ToolCard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HeroDeveloperIllustration, EmptyStateIllustration } from "@/components/ui/illustrations";
import { resourceSections, type ResourceSection } from "@/config/resources";
import { tools } from "@/config/tools";
import type { ToolId, ToolDefinition } from "@/config/tools";
import { Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";

const SCROLL_THRESHOLD = 50;

const toolIcons: Record<ToolId, LucideIcon> = {
  "markdown-to-pdf": FileDown,
  "json-beautifier": Braces,
  "json-to-toon": Braces,
  "json-compare": Braces,
  "prompt-improver": ScanSearch,
  "url-encoder-decoder": Link2,
  "url-shortener": Link2Off,
  "jwt-decode": KeyRound,
  "uuid-generator": Fingerprint,
  "password-generator": KeyRound,
  base64: Binary,
  "regex-tester": ScanSearch,
  "timestamp-converter": Clock3,
  "pdf-toolkit": FileStack,
  "pdf-merge": FileStack,
  "pdf-redact": EyeOff,
  "pdf-sign": PenLine,
  "pdf-fill": FileCheck2,
  "pdf-encrypt": Lock,
  "pdf-unlock": Unlock,
  "pdf-watermark": Stamp,
  "pdf-metadata": Tags,
  "pdf-compress": Shrink,
  "pdf-to-image": ImageIcon,
  "image-to-pdf": FileImage,
  "text-to-handwriting": FilePenLine,
  "handwriting-to-pdf": ScanText,
  downloader: Download,
  "image-converter": ImageIcon,
  // The four converter sub-routes are showOnHome: false, so these never render
  // today. They exist because the map is keyed by every ToolId.
  "image-to-jpeg": ImageIcon,
  "image-to-png": FileImage,
  "image-to-webp": ImageIcon,
  "image-to-ico": Star,
  "docx-converter": FileType,
  // Hidden sub-routes, but the map is keyed by every ToolId.
  "docx-to-pdf": FileType,
  "docx-to-markdown": FileCode,
  "audio-converter": Music2,
};

type CategoryFilter = "all" | "pdf" | "json" | "ai" | "security" | "utils";

const resourceIcons: Record<ResourceSection["title"], LucideIcon> = {
  "UI Components": Layers,
  "AI Frameworks": Cpu,
  "Online Compilers": SquareTerminal,
  "Reading Material": BookOpen,
};

export function HomePage() {
  const prefersReducedMotion = useReducedMotion();
  const [scrollTop, setScrollTop] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");

  const isMinimized = !prefersReducedMotion && scrollTop > SCROLL_THRESHOLD;
  const smoothOut: [number, number, number, number] = [0.22, 1, 0.36, 1];
  const scrollTween = { type: "tween" as const, duration: 0.3, ease: smoothOut };

  const headerInitial = prefersReducedMotion
    ? { opacity: 0, padding: "12px", maxWidth: "48rem" }
    : {
        opacity: 0,
        scaleX: 0,
        scaleY: 0,
        filter: "blur(4px)",
        padding: "12px",
        maxWidth: "48rem",
      };
  const headerAnimate = prefersReducedMotion
    ? { opacity: 1, padding: "12px", maxWidth: "48rem" }
    : {
        opacity: 1,
        scaleX: 1,
        scaleY: 1,
        filter: "blur(0px)",
        padding: isMinimized ? "6px 10px" : "12px",
        maxWidth: isMinimized ? "34rem" : "48rem",
      };
  const headerTransition = prefersReducedMotion
    ? { delay: 0.04, duration: 0.2, ease: smoothOut }
    : {
        delay: 0.04,
        scaleX: { type: "spring", stiffness: 290, damping: 13, mass: 0.78, velocity: 2 },
        opacity: { type: "tween", duration: 0.28, ease: smoothOut },
        filter: { type: "tween", duration: 0.4, ease: smoothOut },
        padding: scrollTween,
        maxWidth: scrollTween,
      };

  const homeTools = useMemo(() => {
    return tools.filter((tool) => tool.showOnHome !== false);
  }, []);

  const filteredTools = useMemo(() => {
    return homeTools.filter((tool) => {
      const matchesSearch =
        searchQuery.trim() === "" ||
        tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tool.description.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;
      if (activeCategory === "all") return true;

      if (activeCategory === "pdf")
        return tool.id.includes("pdf") || tool.id.includes("markdown") || tool.id.includes("docx");
      if (activeCategory === "json") return tool.id.includes("json");
      if (activeCategory === "ai") return tool.id.includes("prompt");
      if (activeCategory === "security")
        return tool.id.includes("jwt") || tool.id.includes("password") || tool.id.includes("uuid");
      if (activeCategory === "utils")
        return (
          tool.id.includes("url") ||
          tool.id.includes("base64") ||
          tool.id.includes("regex") ||
          tool.id.includes("timestamp") ||
          tool.id.includes("downloader")
        );

      return true;
    });
  }, [homeTools, searchQuery, activeCategory]);

  return (
    <div className="relative">
      <motion.header
        initial={headerInitial}
        animate={headerAnimate}
        transition={headerTransition}
        style={{ transformOrigin: "50% 50%" }}
        className="fixed left-1/2 top-3 z-30 w-full -translate-x-1/2 rounded-full border border-white/60 bg-card/80 shadow-glass backdrop-blur-xl overflow-hidden px-4 py-2.5"
      >
        <div className="flex items-center justify-between">
          <Link data-cuelume-navigate=""
            to="/"
            className={`inline-flex items-center rounded-xl px-1 py-1 transition-[gap] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              isMinimized ? "gap-2" : "gap-3"
            }`}
          >
            <motion.span
              className="rounded-xl border border-primary/20"
              animate={{ padding: isMinimized ? "3px" : "5px" }}
              transition={scrollTween}
            >
              <motion.img
                src="/logo.png"
                alt="Pocket DevTools logo"
                width={36}
                height={36}
                className="rounded-lg shadow-xs"
                animate={{
                  width: isMinimized ? 26 : 36,
                  height: isMinimized ? 26 : 36,
                }}
                transition={scrollTween}
              />
            </motion.span>
            <span>
              <motion.span
                className="block font-semibold tracking-tight text-foreground"
                animate={{ fontSize: isMinimized ? "0.938rem" : "1.062rem" }}
                transition={scrollTween}
              >
                Pocket DevTools
              </motion.span>
              <motion.span
                className="block text-xs text-muted-foreground overflow-hidden"
                animate={{
                  opacity: isMinimized ? 0 : 1,
                  height: isMinimized ? 0 : "auto",
                }}
                transition={{ ...scrollTween, duration: 0.2 }}
              >
                Slick everyday tools for developers
              </motion.span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              100% Client Side
            </span>
          </div>
        </div>
      </motion.header>

      <section
        className="space-y-8 h-[96dvh] overflow-y-auto px-4 md:px-10 pt-28 pb-12 hide-scrollbar"
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      >
        {/* Hero Section with Illustration */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className="grid gap-6 lg:grid-cols-12 items-center max-w-7xl w-full mx-auto bg-gradient-to-br from-card/90 via-card/70 to-secondary/30 border border-border/80 rounded-3xl p-6 md:p-10 shadow-glass backdrop-blur-md relative overflow-hidden"
        >
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary/10 blur-3xl animate-drift" />
          <div className="pointer-events-none absolute -left-16 -bottom-16 h-64 w-64 rounded-full bg-accent/10 blur-3xl animate-drift" />

          <div className="space-y-4 lg:col-span-7 z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1 text-xs font-semibold text-accent animate-pop-in">
              <Sparkles className="h-3.5 w-3.5" />
              Fast • Private • Fun &amp; Functional
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-5xl lg:text-5xl leading-tight">
              Slick everyday <span className="gradient-heading">devtools</span> for creators
            </h1>
            <p className="max-w-xl text-base text-muted-foreground leading-relaxed md:text-lg">
              Formatting, PDF exports, prompt refinement, and security utilities. Instant output right in your browser with zero data telemetry.
            </p>
          </div>

          <div className="lg:col-span-5 flex justify-center z-10">
            <HeroDeveloperIllustration className="w-full max-w-xs md:max-w-sm h-auto drop-shadow-md" />
          </div>
        </motion.div>

        {/* Search & Category Filter Bar */}
        <div className="space-y-4 max-w-7xl w-full mx-auto">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-900" />
              <input
                type="text"
                data-cuelume-type=""
                data-cuelume-theme="bubble"
                placeholder="Search tools (e.g. PDF, JSON, Password)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-2xl border border-border/80 bg-card/80 py-2.5 pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 backdrop-blur-sm transition-all shadow-xs"
              />
            </div>

            {/* Category Select */}
            <div className="w-full md:w-48 shrink-0">
              <Select
                value={activeCategory}
                onValueChange={(value) => setActiveCategory(value as CategoryFilter)}
              >
                <SelectTrigger
                  aria-label="Filter tools by category"
                  className="h-10 rounded-2xl border-border/80 bg-card/80 backdrop-blur-sm shadow-xs"
                >
                  <SelectValue placeholder="All Tools" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Tools</SelectItem>
                  <SelectItem value="pdf">PDF &amp; Docs</SelectItem>
                  <SelectItem value="json">JSON Suite</SelectItem>
                  <SelectItem value="ai">AI &amp; Prompts</SelectItem>
                  <SelectItem value="security">Security &amp; Keys</SelectItem>
                  <SelectItem value="utils">Utilities</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Tools Grid */}
        {filteredTools.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 max-w-7xl w-full mx-auto">
            {filteredTools.map((tool, idx) => (
              <ToolCard key={tool.id} tool={tool} icon={toolIcons[tool.id]} index={idx} />
            ))}
          </div>
        ) : (
          <div className="max-w-md mx-auto text-center py-12 space-y-3 bg-card/60 rounded-3xl border border-border/60 p-6 backdrop-blur-sm">
            <EmptyStateIllustration className="w-36 h-36 mx-auto" />
            <h3 className="text-lg font-semibold">No tools found</h3>
            <p className="text-sm text-muted-foreground">
              No devtool matches "{searchQuery}". Try searching for another keyword or clear filters.
            </p>
            <button data-cuelume-tap=""
              onClick={() => {
                setSearchQuery("");
                setActiveCategory("all");
              }}
              className="mt-2 text-xs font-medium text-primary underline underline-offset-4 hover:opacity-80"
            >
              Reset search filters
            </button>
          </div>
        )}

        {/* Resources Section */}
        <section aria-labelledby="resources-heading" className="space-y-5 max-w-7xl w-full mx-auto pb-10 pt-4">
          <div className="space-y-1">
            <h2 id="resources-heading" className="text-2xl font-semibold tracking-tight text-foreground">Hand-picked Resources</h2>
            <p className="text-sm text-muted-foreground md:text-base">
              Curated links for components, AI tooling, sandboxes, and developer reference.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 stagger-list">
            {resourceSections.map((resource) => {
              const Icon = resourceIcons[resource.title];
              return (
                <Card key={resource.title} className="h-full rounded-2xl border-border bg-card shadow-none backdrop-blur-none transition-colors hover:shadow-none">
                  <CardHeader className="p-5 pb-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <CardTitle className="text-base font-semibold text-foreground">{resource.title}</CardTitle>
                        <p className="mt-0.5 text-xs text-muted-foreground">{resource.links.length} resources</p>
                      </div>
                    </div>
                    <CardDescription className="pt-2 text-sm">{resource.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="px-3 pb-3">
                    <ul className={`grid gap-1 ${resource.links.length > 4 ? "sm:grid-cols-2 sm:gap-x-2" : ""}`}>
                      {resource.links.map((link) => (
                        <li key={link.href} className="min-w-0">
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noreferrer"
                            className="group flex min-h-16 items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-foreground transition-colors hover:bg-secondary/50 focus-visible:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          >
                            <span className="min-w-0">
                              <span className="block break-words text-sm font-medium group-hover:text-primary group-focus-visible:text-primary">{link.name}</span>
                              <span className="mt-0.5 block truncate text-xs text-muted-foreground">{new URL(link.href).hostname.replace(/^www\./, "")}</span>
                            </span>
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary group-focus-visible:text-primary" aria-hidden="true" />
                            <span className="sr-only">(opens in a new tab)</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </section>
    </div>
  );
}


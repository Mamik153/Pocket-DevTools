import type { LucideIcon } from "lucide-react";
import {
  ArrowUpRight,
  BookOpen,
  Braces,
  Calculator,
  ChevronRight,
  Clock3,
  Cpu,
  FileStack,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Monitor,
  Search,
  Shield,
  Sparkles,
  SquareTerminal,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
import { ToolCard } from "@/components/home/ToolCard";
import {
  FeaturedToolCard,
  type FeaturedTheme,
} from "@/components/home/FeaturedToolCard";
import { useAppSound, useHomeState } from "@/components/layout/AppLayout";
import { MobileInstallActionButton } from "@/components/common/InstallAppButton";
import { useScrollExpand } from "@/hooks/usePwaInstall";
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
import { iconTints, type ToolAccentTone } from "@/config/toolVisuals";
import { categories, categoryFor, searchTools, type Category } from "@/config/catalog";
import { tools } from "@/config/tools";
import type { ToolId, ToolDefinition } from "@/config/tools";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

const SCROLL_THRESHOLD = 40;

type CategoryFilter = "all" | Category["id"];

const categoryDescriptions: Record<CategoryFilter, string> = {
  all: "Explore every tool",
  docs: "Edit & convert files",
  media: "Images, audio & video",
  code: "JSON, prompts & regex",
  finance: "Split bills & plan loans",
  security: "Passwords & IDs",
  web: "QR, URLs & time",
};

const sectionStyles = {
  docs: { shortLabel: "PDF & Docs", icon: FileStack, categoryIconBg: iconTints.blue, browseGradient: "from-sky-50 to-blue-100/70 border-blue-200/70" },
  media: { shortLabel: "Media", icon: ImageIcon, categoryIconBg: iconTints.orange, browseGradient: "from-amber-50 to-orange-100/70 border-orange-200/70" },
  code: { shortLabel: "Code & AI", icon: Braces, categoryIconBg: iconTints.violet, browseGradient: "from-violet-50 to-purple-100/70 border-violet-200/70" },
  finance: { shortLabel: "Finance", icon: Calculator, categoryIconBg: iconTints.amber, browseGradient: "from-amber-50 to-yellow-100/70 border-amber-200/70" },
  security: { shortLabel: "Security", icon: Shield, categoryIconBg: iconTints.emerald, browseGradient: "from-emerald-50 to-teal-100/70 border-emerald-200/70" },
  web: { shortLabel: "Utilities", icon: Wrench, categoryIconBg: iconTints.sky, browseGradient: "from-cyan-50 to-sky-100/70 border-sky-200/70" },
};

const TOOL_SECTIONS = categories.map((section) => ({ ...section, ...sectionStyles[section.id] }));

const CATEGORY_FILTERS: Array<{
  id: CategoryFilter;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  categoryIconBg: string;
}> = [
  {
    id: "all",
    label: "All Tools",
    shortLabel: "All",
    icon: LayoutGrid,
    categoryIconBg: "bg-slate-800 text-white",
  },
  ...TOOL_SECTIONS.map((section) => ({
    id: section.id,
    label: section.title,
    shortLabel: section.shortLabel,
    icon: section.icon,
    categoryIconBg: section.categoryIconBg,
  })),
];

const FEATURED_ITEMS: Array<{
  id: ToolId;
  eyebrow: string;
  tagline: string;
  subtitle: string;
  theme: FeaturedTheme;
}> = [
  {
    id: "pdf-toolkit",
    eyebrow: "FEATURED",
    tagline: "Organise, redact & sign documents",
    subtitle: "Merge, sign, redact",
    theme: "pdf",
  },
  {
    id: "markdown-to-pdf",
    eyebrow: "FEATURED",
    tagline: "Live preview to print-ready PDF",
    subtitle: "Tables and code",
    theme: "markdown",
  },
  {
    id: "image-converter",
    eyebrow: "EDITOR'S PICK",
    tagline: "Convert, resize & compress locally",
    subtitle: "Convert and resize",
    theme: "image",
  },
  {
    id: "json-compare",
    eyebrow: "DEVELOPER SUITE",
    tagline: "Diff, beautify & scaffold payloads",
    subtitle: "Check for errors",
    theme: "json",
  },
];

const TOP_PICK_IDS: ToolId[] = ["qr-barcode-generator", "password-generator", "timestamp-converter"];
const SUGGESTED_IDS: ToolId[] = [
  "pdf-toolkit",
  "markdown-to-pdf",
  "image-converter",
  "json-compare",
  "password-generator",
  "jwt-decode",
];

const resourceIcons: Record<ResourceSection["title"], LucideIcon> = {
  "UI Components": Layers,
  "AI Frameworks": Cpu,
  "Online Compilers": SquareTerminal,
  "Reading Material": BookOpen,
};

const resourceTones: Record<ResourceSection["title"], ToolAccentTone> = {
  "UI Components": "blue",
  "AI Frameworks": "violet",
  "Online Compilers": "orange",
  "Reading Material": "emerald",
};

function ResourceIconBox({
  name,
  href,
  tone,
  enabled = false,
}: {
  name: string;
  href: string;
  tone: ToolAccentTone;
  enabled?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const host = useMemo(() => {
    try {
      return new URL(href).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  }, [href]);

  const faviconUrl =
    enabled && host
      ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`
      : "";

  if (!faviconUrl || failed) {
    return (
      <span
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-[11px] font-bold shadow-2xs",
          iconTints[tone],
        )}
      >
        {name.slice(0, 2).toUpperCase()}
      </span>
    );
  }

  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-white overflow-hidden shadow-2xs">
      <img
        src={faviconUrl}
        alt=""
        loading="lazy"
        decoding="async"
        width={28}
        height={28}
        onError={() => setFailed(true)}
        onLoad={(e) => {
          if (e.currentTarget.naturalWidth <= 1) setFailed(true);
        }}
        className="h-full w-full rounded-xs object-contain"
      />
    </span>
  );
}

export function HomePage() {
  const prefersReducedMotion = useReducedMotion();
  const { soundEnabled, toggleSound } = useAppSound();
  const home = useHomeState();
  const [scrollTop, setScrollTop] = useState(home.current.scroll);
  const [searchQuery, setSearchQuery] = useState(home.current.query);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>(home.current.category);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [loadResourceIcons, setLoadResourceIcons] = useState(false);
  const { expanded: isInstallExpanded, handleScroll: handleInstallScroll, reset: resetInstallExpand } =
    useScrollExpand();
  const homeScrollRef = useRef<HTMLElement>(null);
  const filtersRef = useRef<HTMLDivElement>(null);
  const resourcesSectionRef = useRef<HTMLElement>(null);
  const prevCategoryRef = useRef<CategoryFilter>(activeCategory);
  const searchDrawerBodyRef = useRef<HTMLDivElement>(null);
  const drawerSearchInputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const body = homeScrollRef.current!;
    body.scrollTop = home.current.scroll;
    return () => { home.current.scroll = body.scrollTop; };
  }, [home]);

  useEffect(() => {
    home.current.category = activeCategory;
    home.current.query = searchQuery;
  }, [home, activeCategory, searchQuery]);

  useEffect(() => {
    const selected = filtersRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (selected && filtersRef.current) {
      const row = filtersRef.current;
      row.scrollLeft = selected.offsetLeft - row.offsetLeft - 16;
    }
    if (prevCategoryRef.current === activeCategory) {
      return;
    }
    prevCategoryRef.current = activeCategory;
    if (homeScrollRef.current && homeScrollRef.current.scrollTop !== 0) {
      homeScrollRef.current.scrollTop = 0;
    }
    setScrollTop(0);
    resetInstallExpand();
  }, [activeCategory, resetInstallExpand]);

  useEffect(() => {
    if (loadResourceIcons || typeof IntersectionObserver === "undefined") {
      return;
    }
    const target = resourcesSectionRef.current;
    if (!target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLoadResourceIcons(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [loadResourceIcons]);

  useLayoutEffect(() => {
    if (!isSearchOpen) return;
    if (searchDrawerBodyRef.current) {
      searchDrawerBodyRef.current.scrollTop = 0;
    }
    const frameId = window.requestAnimationFrame(() => {
      if (searchDrawerBodyRef.current) {
        searchDrawerBodyRef.current.scrollTop = 0;
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isSearchOpen, searchQuery]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const focusTimer = window.setTimeout(() => {
      drawerSearchInputRef.current?.focus({ preventScroll: true });
    }, 80);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isSearchOpen]);

  const isScrolledDown = scrollTop > SCROLL_THRESHOLD;
  const isMinimized = !prefersReducedMotion && isScrolledDown;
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

  const featuredTools = useMemo(() => {
    return FEATURED_ITEMS.map((item) => {
      const tool = homeTools.find((candidate) => candidate.id === item.id);
      return tool ? { ...item, tool } : null;
    }).filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [homeTools]);

  const topPickTools = useMemo(() => {
    return TOP_PICK_IDS.map((id) => homeTools.find((tool) => tool.id === id)).filter(
      (tool): tool is ToolDefinition => tool !== undefined,
    );
  }, [homeTools]);

  const suggestedColumns = useMemo(() => {
    const suggested = SUGGESTED_IDS.map((id) => homeTools.find((tool) => tool.id === id)).filter(
      (tool): tool is ToolDefinition => tool !== undefined,
    );
    return [suggested.slice(0, 3), suggested.slice(3, 6)].filter((col) => col.length > 0);
  }, [homeTools]);

  const drawerMatchedTools = useMemo(
    () => searchQuery.trim() ? searchTools(searchQuery) : [],
    [searchQuery],
  );

  const groupedTools = useMemo(() => {
    const results = searchQuery.trim() ? drawerMatchedTools : homeTools;
    return TOOL_SECTIONS
      .filter((section) => activeCategory === "all" || section.id === activeCategory)
      .map((section) => ({
        section,
        items: results.filter((tool) => categoryFor(tool).id === section.id),
      }))
      .filter(({ items }) => items.length);
  }, [homeTools, activeCategory, drawerMatchedTools, searchQuery]);

  const isDefaultMobileDiscover = activeCategory === "all" && searchQuery.trim() === "";

  const resetFilters = () => {
    setSearchQuery("");
    setActiveCategory("all");
  };

  return (
    <div className="relative h-full">
      {/* Mobile: Compact Dynamic Island pill for product name (hides on scroll down) */}
      <motion.header
        aria-hidden={isScrolledDown}
        initial={prefersReducedMotion ? false : { opacity: 0, y: -8, scale: 0.92 }}
        animate={{
          opacity: isScrolledDown ? 0 : 1,
          y: isScrolledDown && !prefersReducedMotion ? -18 : 0,
          scale: isScrolledDown && !prefersReducedMotion ? 0.9 : 1,
        }}
        transition={{ type: "spring", stiffness: 340, damping: 26 }}
        className={cn(
          "fixed left-2 min-[460px]:left-1/2 top-3 z-30 min-[460px]:-translate-x-1/2 md:hidden rounded-full border border-white/70 bg-card/90 px-3.5 py-1.5 shadow-glass backdrop-blur-xl",
          isScrolledDown ? "pointer-events-none" : "pointer-events-auto",
        )}
      >
        <Link
          data-cuelume-navigate=""
          to="/"
          tabIndex={isScrolledDown ? -1 : undefined}
          className="inline-flex items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/5 p-0.5">
            <img
              src="/logo-96.webp"
              alt="Pocket DevTools logo"
              width={20}
              height={20}
              className="h-full w-full rounded-md"
            />
          </span>
          <span className="whitespace-nowrap text-[13px] font-semibold tracking-tight text-foreground">
            Pocket DevTools
          </span>
        </Link>
      </motion.header>

      {/* Desktop: Full floating header pill */}
      <motion.header
        initial={headerInitial}
        animate={headerAnimate}
        transition={headerTransition}
        style={{ transformOrigin: "50% 50%" }}
        className="hidden md:block fixed left-4 xl:left-1/2 top-3 z-30 w-[calc(100%-16rem)] xl:w-full xl:-translate-x-1/2 rounded-full border border-white/60 bg-card/80 shadow-glass backdrop-blur-xl overflow-hidden px-4 py-2.5"
      >
        <div className="flex items-center justify-between">
          <Link
            data-cuelume-navigate=""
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
                src="/logo-96.webp"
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
                initial={false}
                animate={{ fontSize: isMinimized ? 15 : 17 }}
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

          <div className="flex items-center gap-2 mr-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs font-medium text-primary">
              <Monitor className="h-3.5 w-3.5" />
              100% Client Side
            </span>
          </div>
        </div>
      </motion.header>

      <section
        ref={homeScrollRef}
        className="space-y-5 md:space-y-8 h-full overflow-y-auto px-0 md:px-10 pt-20 pb-24 md:pt-28 md:pb-12 hide-scrollbar"
        onScroll={(e) => {
          setScrollTop(e.currentTarget.scrollTop);
          handleInstallScroll(e.currentTarget);
        }}
      >
        {/* Mobile category cards (App Store style) */}
        <div className="md:hidden">
          <div
            ref={filtersRef}
            role="tablist"
            aria-label="Filter tools by section"
            className="flex snap-x snap-mandatory items-stretch gap-2.5 mb-4 overflow-x-auto hide-scrollbar px-4 scroll-px-4 py-1 scroll-fade-x"
          >
            {CATEGORY_FILTERS.map((filter) => {
              const isActive = activeCategory === filter.id;
              const CategoryIcon = filter.icon;
              return (
                <button
                  key={filter.id}
                  type="button"
                  role="tab"
                  aria-label={filter.shortLabel}
                  aria-selected={isActive}
                  data-cuelume-tap=""
                  onClick={() => setActiveCategory(filter.id)}
                  className={cn(
                    "inline-flex shrink-0 snap-start items-center min-h-14 gap-2 whitespace-nowrap rounded-2xl border px-2.5 py-2 text-left text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "border-primary/40 bg-primary/10 text-primary shadow-xs"
                      : "border-border/70 bg-card/90 text-foreground hover:bg-secondary/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 items-center justify-center rounded-xl shadow-2xs",
                      filter.categoryIconBg,
                    )}
                  >
                    <CategoryIcon className="size-4" aria-hidden="true" />
                  </span>
                  <span>
                    {filter.shortLabel}
                    <span className="block text-[11px] font-normal text-muted-foreground">{categoryDescriptions[filter.id]}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Hero Section with Illustration (removed on mobile for instant App Store feel) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className="hidden md:grid gap-6 lg:grid-cols-12 items-center max-w-7xl w-full mx-auto bg-gradient-to-br from-card/90 via-card/70 to-secondary/30 border border-border/80 rounded-3xl p-6 md:p-10 shadow-glass backdrop-blur-md relative overflow-hidden"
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

        {/* Desktop Search & Category Filter Bar */}
        <div className="hidden md:block space-y-4 max-w-7xl w-full mx-auto">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600 z-1" />
              <input
                type="text"
                data-cuelume-type=""
                data-cuelume-theme="bubble"
                placeholder="Search tools (e.g. PDF, JSON, Password)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search tools"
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
                  {CATEGORY_FILTERS.map((filter) => (
                    <SelectItem key={filter.id} value={filter.id}>
                      {filter.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Mobile App Store Experience */}
        <div className="md:hidden space-y-8">
          <h1 className="sr-only">Pocket DevTools — Slick everyday devtools for creators</h1>
          {isDefaultMobileDiscover ? (
            <>
              {/* Featured Horizontal Carousel */}
              <section aria-labelledby="featured-tools-heading" className="space-y-2">
                <h2 id="featured-tools-heading" className="sr-only">Featured Tools</h2>
                <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory hide-scrollbar px-4 scroll-px-4 scroll-fade-x">
                  {featuredTools.map((item, idx) => (
                    <div
                      key={item.id}
                      className="w-[82vw] max-w-[310px] shrink-0 snap-start"
                    >
                      <FeaturedToolCard
                        tool={item.tool}
                        eyebrow={item.eyebrow}
                        tagline={item.tagline}
                        subtitle={item.subtitle}
                        theme={item.theme}
                        index={idx}
                      />
                    </div>
                  ))}
                </div>
              </section>

              {/* Top Picks App Store List */}
              <section aria-labelledby="top-picks-heading" className="px-4 space-y-2">
                <h2 id="top-picks-heading" className="text-[19px] font-bold tracking-tight text-foreground">
                  Everyday Essentials
                </h2>

                <div className="rounded-2xl border border-border/70 bg-card/90 px-3.5 py-1 shadow-xs">
                  {topPickTools.map((tool, idx) => (
                    <ToolCard
                      key={tool.id}
                      tool={tool}
                      variant="row"
                      showDivider={idx < topPickTools.length - 1}
                    />
                  ))}
                </div>
              </section>

              {/* Grouped Horizontal Card Stacks */}
              {groupedTools.map(({ section, items }) => (
                <section
                  key={section.id}
                  aria-labelledby={`section-${section.id}`}
                  className="space-y-2.5"
                >
                  <div className="flex items-center justify-between px-4">
                    <button
                      type="button"
                      onClick={() => setActiveCategory(section.id)}
                      className="inline-flex items-center gap-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                    >
                      <h2
                        id={`section-${section.id}`}
                        className="text-[19px] font-bold tracking-tight text-foreground"
                      >
                        {section.title}
                      </h2>
                      <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                    </button>
                    <span className="rounded-full bg-secondary/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                      {items.length}
                    </span>
                  </div>

                  <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory hide-scrollbar px-4 scroll-px-4 pb-1 scroll-fade-x">
                    {items.map((tool, idx) => (
                      <div
                        key={tool.id}
                        className={cn(
                          "shrink-0 snap-start",
                          items.length === 1 ? "w-full" : "w-[70vw] max-w-[264px]",
                        )}
                      >
                        <ToolCard
                          tool={tool}
                          index={idx}
                          variant="mobile"
                          categoryLabel={section.shortLabel}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </>
          ) : groupedTools.length > 0 ? (
            <div className="space-y-5 px-4">
              {groupedTools.map(({ section, items }) => (
                <section
                  key={section.id}
                  aria-labelledby={`filtered-section-${section.id}`}
                  className="space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h2
                      id={`filtered-section-${section.id}`}
                      className="text-[18px] font-bold tracking-tight text-foreground"
                    >
                      {section.title}
                    </h2>
                    <span className="rounded-full bg-secondary/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                      {items.length}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-card/90 px-3.5 py-1 shadow-xs">
                    {items.map((tool, idx) => (
                      <ToolCard
                        key={tool.id}
                        tool={tool}
                        variant="row"
                        showDivider={idx < items.length - 1}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="mx-4 text-center py-10 space-y-3 bg-card/75 rounded-3xl border border-border/60 p-6 backdrop-blur-sm">
              <EmptyStateIllustration className="w-28 h-28 mx-auto" />
              <h2 className="text-base font-semibold">No tools found</h2>
              <p className="text-xs text-muted-foreground">
                No devtool matches "{searchQuery}". Try another keyword or clear filters.
              </p>
              <button
                data-cuelume-tap=""
                onClick={resetFilters}
                className="mt-1 inline-flex items-center rounded-full bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/15"
              >
                Reset search filters
              </button>
            </div>
          )}
        </div>

        {/* Desktop: Tools Grid */}
        <div className="hidden md:block">
          {groupedTools.length > 0 ? (
            <div className="mx-auto max-w-7xl space-y-9">
              {groupedTools.map(({ section, items }) => (
                <section key={section.id} className="space-y-4">
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">
                    {section.title}
                  </h2>
                  <div className={cn("grid gap-5 md:grid-cols-2", items.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
                    {items.map((tool, idx) => (
                      <ToolCard key={tool.id} tool={tool} index={idx} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="max-w-md mx-auto text-center py-12 space-y-3 bg-card/60 rounded-3xl border border-border/60 p-6 backdrop-blur-sm">
              <EmptyStateIllustration className="w-36 h-36 mx-auto" />
              <h2 className="text-lg font-semibold">No tools found</h2>
              <p className="text-sm text-muted-foreground">
                No devtool matches "{searchQuery}". Try searching for another keyword or clear filters.
              </p>
              <button
                data-cuelume-tap=""
                onClick={resetFilters}
                className="mt-2 text-xs font-medium text-primary underline underline-offset-4 hover:opacity-80"
              >
                Reset search filters
              </button>
            </div>
          )}
        </div>

        {/* Resources Section */}
        <section ref={resourcesSectionRef} aria-labelledby="resources-heading" className="space-y-3 md:space-y-5 max-w-7xl w-full mx-auto pb-2 md:pb-10 pt-1 md:pt-4">
          <div className="space-y-1 px-4 md:px-0">
            <h2 id="resources-heading" className="text-[19px] md:text-2xl font-bold md:font-semibold tracking-tight text-foreground">
              Hand-picked Resources
            </h2>
            <p className="text-xs md:text-base text-muted-foreground">
              Curated links for components, AI tooling, sandboxes, and developer reference.
            </p>
          </div>

          {/* Mobile: Scrollable 2-row grid per resource category */}
          <div className="space-y-5 md:hidden">
            {resourceSections.map((resource) => {
              const Icon = resourceIcons[resource.title];
              const tone = resourceTones[resource.title];
              return (
                <div key={resource.title} className="space-y-2.5">
                  <div className="flex items-center justify-between px-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br shadow-2xs",
                          iconTints[tone],
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-[15px] font-bold tracking-tight text-foreground">
                          {resource.title}
                        </h3>
                      </div>
                    </div>
                    <span className="rounded-full bg-secondary/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                      {resource.links.length}
                    </span>
                  </div>

                  <ul className="grid grid-flow-col grid-rows-2 auto-cols-[minmax(164px,46vw)] gap-2.5 overflow-x-auto snap-x snap-mandatory hide-scrollbar px-4 scroll-px-4 pb-1 scroll-fade-x">
                    {resource.links.map((link) => {
                      const host = new URL(link.href).hostname.replace(/^www\./, "");
                      return (
                        <li key={link.href} className="snap-start min-w-0">
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noreferrer"
                            data-cuelume-tap=""
                            className="group relative flex h-full min-h-[82px] flex-col justify-between rounded-2xl border border-border/75 bg-card/90 p-3 shadow-xs transition-all active:scale-[0.97] hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <ResourceIconBox name={link.name} href={link.href} tone={tone} enabled={loadResourceIcons} />
                              <ArrowUpRight
                                className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary"
                                aria-hidden="true"
                              />
                            </div>
                            <div className="min-w-0 pt-2">
                              <span className="block truncate text-xs font-semibold text-foreground group-hover:text-primary">
                                {link.name}
                              </span>
                              <span className="block truncate text-[10px] text-muted-foreground">
                                {host}
                              </span>
                            </div>
                            <span className="sr-only">(opens in a new tab)</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Desktop: 2x2 Card Grid */}
          <div className="hidden md:grid md:gap-5 md:grid-cols-2 stagger-list">
            {resourceSections.map((resource) => {
              const Icon = resourceIcons[resource.title];
              return (
                <Card
                  key={resource.title}
                  className="h-full rounded-2xl border-border bg-card shadow-none backdrop-blur-none transition-colors hover:shadow-none"
                >
                  <CardHeader className="p-4 pb-3 md:p-5 md:pb-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 md:h-10 md:w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="h-4.5 w-4.5 md:h-5 md:w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <CardTitle as="h3" className="text-sm md:text-base font-semibold text-foreground">{resource.title}</CardTitle>
                        <p className="mt-0.5 text-[11px] md:text-xs text-muted-foreground">{resource.links.length} resources</p>
                      </div>
                    </div>
                    <CardDescription className="pt-1.5 md:pt-2 text-xs md:text-sm">{resource.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="px-2.5 pb-2.5 md:px-3 md:pb-3">
                    <ul className={`grid gap-1 ${resource.links.length > 4 ? "sm:grid-cols-2 sm:gap-x-2" : ""}`}>
                      {resource.links.map((link) => (
                        <li key={link.href} className="min-w-0">
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noreferrer"
                            className="group flex min-h-12 md:min-h-16 items-center justify-between gap-3 rounded-xl px-2.5 py-2 md:px-3 md:py-2.5 text-foreground transition-colors hover:bg-secondary/50 focus-visible:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <ResourceIconBox
                                name={link.name}
                                href={link.href}
                                tone={resourceTones[resource.title]}
                                enabled={loadResourceIcons}
                              />
                              <span className="min-w-0">
                                <span className="block break-words text-xs md:text-sm font-medium group-hover:text-primary group-focus-visible:text-primary">{link.name}</span>
                                <span className="mt-0.5 block truncate text-[11px] md:text-xs text-muted-foreground">{new URL(link.href).hostname.replace(/^www\./, "")}</span>
                              </span>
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

        {/* Mobile inline credit at end of feed */}
        <p className="md:hidden px-4 pb-2 text-center text-[11px] text-muted-foreground">
          Pocket DevTools • Made with care by{" "}
          <a
            href="https://www.slickspender.com/"
            target="_blank"
            rel="noreferrer noopener"
            className="font-medium underline-offset-2 hover:underline hover:text-primary"
          >
            SlickSpender
          </a>
        </p>
      </section>

      {/* Mobile Floating Bottom Search Trigger Pill + Action Install Button */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 md:hidden px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        <div className="mx-auto flex max-w-md items-center justify-center gap-2">
          <div className="pointer-events-auto flex min-w-0 flex-1 max-w-[14rem] items-center gap-1.5 rounded-full border border-white/75 bg-card/90 p-1 shadow-[0_12px_36px_-8px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
            <button
              type="button"
              data-cuelume-tap=""
              aria-label="Open tool search"
              onClick={() => setIsSearchOpen(true)}
              className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-background/70 px-3 text-left text-sm text-muted-foreground transition-colors active:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className={cn("truncate", searchQuery && "text-foreground font-medium")}>
                {searchQuery || "Search tools"}
              </span>
            </button>

            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear active search"
                onClick={() => setSearchQuery("")}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background/75 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              data-cuelume-toggle=""
              aria-label={`Turn sound ${soundEnabled ? "off" : "on"}`}
              aria-pressed={soundEnabled}
              onClick={toggleSound}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background/75 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          <MobileInstallActionButton expanded={isInstallExpanded} />
        </div>
      </div>

      {/* Mobile Full-Screen App Store Search Drawer (portaled so fixed covers full viewport above FloatingWidgets) */}
      {(() => {
        const searchDrawer = (
          <AnimatePresence>
            {isSearchOpen ? (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Search tools"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: 24 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-0 z-50 flex flex-col overflow-x-hidden bg-background/98 backdrop-blur-2xl md:hidden"
              >
                {/* Top Search Bar + Close X (matching App Store Search overlay) */}
                <div className="flex shrink-0 items-center gap-2.5 border-b border-border/50 bg-card/85 px-4 pb-3 pt-[max(0.85rem,env(safe-area-inset-top))] backdrop-blur-xl">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <input
                      ref={drawerSearchInputRef}
                      type="text"
                      data-cuelume-type=""
                      data-cuelume-theme="bubble"
                      aria-label="Search devtools"
                      placeholder="Tools, PDFs, JSON, Security..."
                      value={searchQuery}
                      onChange={(e) => {
                        setActiveCategory("all");
                        setSearchQuery(e.target.value);
                      }}
                      className="h-11 w-full rounded-full border border-border/70 bg-secondary/70 pl-10 pr-10 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-background focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        aria-label="Clear search query"
                        onClick={() => {
                          setSearchQuery("");
                          drawerSearchInputRef.current?.focus();
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    data-cuelume-tap=""
                    aria-label="Close search"
                    onClick={() => setIsSearchOpen(false)}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border/70 bg-secondary/80 text-foreground transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Search Drawer Body */}
                <div
                  ref={searchDrawerBodyRef}
                  className="min-h-0 flex-1 overflow-y-auto py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6"
                >
                  {searchQuery.trim() === "" ? (
                    <>
                      {/* Suggested > (Horizontal App Store columns peeking right) */}
                      <section aria-labelledby="search-suggested-heading" className="space-y-2.5">
                        <div className="flex items-center gap-1 px-4">
                          <h2
                            id="search-suggested-heading"
                            className="text-[19px] font-bold tracking-tight text-foreground"
                          >
                            Suggested
                          </h2>
                          <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                        </div>

                        <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory hide-scrollbar px-4 scroll-px-4 scroll-fade-x">
                          {suggestedColumns.map((column, colIdx) => (
                            <div
                              key={colIdx}
                              className="w-[82vw] max-w-[310px] shrink-0 snap-start rounded-2xl border border-border/70 bg-card/90 px-3.5 py-1 shadow-xs"
                            >
                              {column.map((tool, rowIdx) => (
                                <ToolCard
                                  key={tool.id}
                                  tool={tool}
                                  variant="row"
                                  showDivider={rowIdx < column.length - 1}
                                  onSelect={() => setIsSearchOpen(false)}
                                />
                              ))}
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* Browse > (2-column gradient category cards) */}
                      <section aria-labelledby="search-browse-heading" className="space-y-3 px-4">
                        <div className="flex items-center gap-1">
                          <h2
                            id="search-browse-heading"
                            className="text-[19px] font-bold tracking-tight text-foreground"
                          >
                            Browse
                          </h2>
                          <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          {TOOL_SECTIONS.map((section) => {
                            const SectionIcon = section.icon;
                            const sectionCount = homeTools.filter(
                              (tool) => categoryFor(tool).id === section.id,
                            ).length;
                            return (
                              <button
                                key={section.id}
                                type="button"
                                data-cuelume-tap=""
                                onClick={() => {
                                  setActiveCategory(section.id);
                                  setSearchQuery("");
                                  setIsSearchOpen(false);
                                }}
                                className={cn(
                                  "relative flex min-h-24 flex-col justify-between overflow-hidden rounded-2xl border bg-gradient-to-br p-3.5 text-left shadow-xs transition-transform active:scale-[0.97]",
                                  section.browseGradient,
                                )}
                              >
                                <span
                                  className={cn(
                                    "ml-auto flex h-9 w-9 items-center justify-center rounded-xl shadow-xs",
                                    section.categoryIconBg,
                                  )}
                                >
                                  <SectionIcon className="h-4.5 w-4.5" aria-hidden="true" />
                                </span>
                                <div>
                                  <p className="text-sm font-bold tracking-tight text-foreground">
                                    {section.title}
                                  </p>
                                  <p className="text-[11px] font-medium text-muted-foreground">
                                    {sectionCount} tools
                                  </p>
                                </div>
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            data-cuelume-tap=""
                            onClick={() => {
                              setActiveCategory("all");
                              setSearchQuery("");
                              setIsSearchOpen(false);
                            }}
                            className="relative flex min-h-24 flex-col justify-between overflow-hidden rounded-2xl border border-slate-300/60 bg-gradient-to-br from-slate-200/70 via-slate-100/80 to-indigo-100/70 p-3.5 text-left shadow-xs transition-transform active:scale-[0.97]"
                          >
                            <span className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-white shadow-xs">
                              <LayoutGrid className="h-4.5 w-4.5" aria-hidden="true" />
                            </span>
                            <div>
                              <p className="text-sm font-bold tracking-tight text-foreground">
                                All DevTools
                              </p>
                              <p className="text-[11px] font-medium text-muted-foreground">
                                {homeTools.length} tools
                              </p>
                            </div>
                          </button>
                        </div>
                      </section>
                    </>
                  ) : drawerMatchedTools.length > 0 ? (
                    <section aria-label="Search results" className="space-y-3 px-4">
                      <div className="flex items-center justify-between">
                        <h2 className="text-[18px] font-bold tracking-tight text-foreground">
                          Matches
                        </h2>
                        <span className="rounded-full bg-secondary/80 px-2.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                          {drawerMatchedTools.length}
                        </span>
                      </div>

                      {/* 2-item grid for matched items */}
                      <div className="grid grid-cols-2 gap-3 max-[360px]:grid-cols-1">
                        {drawerMatchedTools.map((tool) => {
                          const section = sectionStyles[categoryFor(tool).id];
                          return (
                            <ToolCard
                              key={tool.id}
                              tool={tool}
                              variant="grid"
                              categoryLabel={section.shortLabel}
                              onSelect={() => setIsSearchOpen(false)}
                            />
                          );
                        })}
                      </div>
                    </section>
                  ) : (
                    <div className="mx-4 text-center py-12 space-y-3 bg-card/75 rounded-3xl border border-border/60 p-6">
                      <EmptyStateIllustration className="w-28 h-28 mx-auto" />
                      <h2 className="text-base font-semibold">No tools found</h2>
                      <p className="text-xs text-muted-foreground">
                        No devtool matches "{searchQuery}". Try another keyword.
                      </p>
                      <button
                        type="button"
                        data-cuelume-tap=""
                        onClick={() => {
                          setSearchQuery("");
                          drawerSearchInputRef.current?.focus();
                        }}
                        className="mt-1 inline-flex items-center rounded-full bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/15"
                      >
                        Clear search
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        );
        if (typeof document === "undefined") return searchDrawer;
        return createPortal(searchDrawer, document.body);
      })()}
    </div>
  );
}

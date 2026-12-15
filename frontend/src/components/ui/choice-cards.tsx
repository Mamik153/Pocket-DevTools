import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Choice {
  id: string | number;
  title: string;
  description: string;
  icon: ReactNode;
  badge?: string;
  selected: boolean;
  onSelect: () => void;
}

interface ChoiceCardsProps {
  label: string;
  choices: Choice[];
  featured?: boolean;
}

export function ChoiceCards({ label, choices, featured }: ChoiceCardsProps) {
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const node = rail.current!;
    const active = node.querySelectorAll<HTMLButtonElement>('[aria-pressed="true"]');
    if (active.length === 1) reveal(active[0], "instant");
    const measure = () => {
      const left = node.scrollLeft > 1;
      const right = node.scrollLeft + node.clientWidth < node.scrollWidth - 1;
      setEdges((prev) => prev.left === left && prev.right === right ? prev : { left, right });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    node.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", measure);
    };
  }, [choices.length]);

  function reveal(button: HTMLButtonElement, behavior: ScrollBehavior = "auto") {
    const node = rail.current!;
    const bounds = node.getBoundingClientRect();
    const card = button.getBoundingClientRect();
    if (card.right > bounds.right + 1 || card.left < bounds.left - 1) {
      const center = getComputedStyle(button).scrollSnapAlign === "center";
      const inset = center ? (bounds.width - card.width) / 2 : 0;
      node.scrollBy({ left: card.left - bounds.left - inset, behavior });
    }
  }

  function move(direction: number) {
    const node = rail.current!;
    const step = node.children[1].getBoundingClientRect().left - node.children[0].getBoundingClientRect().left;
    node.scrollBy({ left: direction * step, behavior: "auto" });
  }

  return (
    <div className="min-w-0 w-full space-y-1.5" role="group" aria-label={label}>
      <div className="flex items-center justify-between gap-2">
        <span className={featured ? "text-lg font-bold tracking-tight" : "text-sm font-semibold"}>{label}</span>
        {choices.length > 1 && (edges.left || edges.right) && (
          <div className="hidden gap-1 md:flex pointer-fine:flex">
            {[-1, 1].map((direction) => (
              <button
                type="button"
                key={direction}
                aria-label={`${direction < 0 ? "Previous" : "Next"} ${label.toLowerCase()}`}
                disabled={direction < 0 ? !edges.left : !edges.right}
                className="grid size-8 place-items-center rounded-lg border bg-card hover:bg-secondary disabled:opacity-35"
                onClick={() => move(direction)}
              >
                {direction < 0 ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
              </button>
            ))}
          </div>
        )}
      </div>
      <div
        ref={rail}
        className="scroll-fade-x hide-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain py-1 motion-safe:scroll-smooth"
      >
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            data-cuelume-select=""
            aria-pressed={choice.selected}
            onClick={(event) => {
              reveal(event.currentTarget);
              choice.onSelect();
            }}
            className={cn(
              "flex shrink-0 snap-center md:snap-start flex-col rounded-2xl border text-left shadow-xs transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-secondary",
              featured ? "w-[min(81%,15rem)] gap-1.5 p-3.5" : "w-[min(74%,10rem)] gap-1 p-3",
              choice.selected ? "border-primary bg-blue-50 dark:bg-primary/15 ring-1 ring-inset ring-primary/20" : "border-border bg-card hover:border-primary/50",
            )}
          >
            <span className="flex w-full items-center justify-between gap-1">
              <span aria-hidden="true" className="flex items-center text-primary">{choice.icon}</span>
              {choice.badge && <span className="text-[11px] font-medium text-muted-foreground">{choice.badge}</span>}
            </span>
            <span className="mt-1 flex w-full items-center justify-between gap-1">
              <span className={cn("font-semibold tracking-tight [overflow-wrap:anywhere]", featured ? "text-base" : "text-sm")}>{choice.title}</span>
              {choice.selected && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" strokeWidth={3} />}
            </span>
            <span className={cn("leading-snug text-muted-foreground", featured ? "text-[13px]" : "text-xs")}>{choice.description}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

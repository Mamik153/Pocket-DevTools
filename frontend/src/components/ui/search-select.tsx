import { cn } from "@/lib/utils";
import { useId, useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

interface SearchSelectProps<T extends string> {
  label: string;
  id?: string;
  value?: T;
  placeholder?: string;
  className?: string;
  options: readonly { id: T; label: string; shortLabel?: string; group?: string; color?: string }[];
  onChange: (id: T) => void;
}

export function SearchSelect<T extends string>({ label, id, value, placeholder, className, options, onChange }: SearchSelectProps<T>) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const selected = options.find((item) => item.id === value);
  const search = query.trim().toLowerCase();
  const matches = options.filter((item) =>
    [item.label, item.group, item.id].join(" ").toLowerCase().includes(search),
  );

  function choose(next: T) {
    onChange(next);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={(next) => {
      setOpen(next);
      setQuery("");
      setIndex(0);
    }}>
      <PopoverTrigger asChild>
        <button type="button" id={id} aria-label={label} aria-describedby={listId + "-value"} className={cn("flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-background px-3 py-2 text-left text-sm focus-visible:ring-2 focus-visible:ring-ring", className)}>
          {selected?.color && <span className="size-5 shrink-0 rounded-md border" style={{ backgroundColor: selected.color }} />}
          <span id={listId + "-value"} className="flex-1 truncate">{selected?.shortLabel ?? selected?.label ?? placeholder ?? label}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} aria-label={label} className="z-[80] flex max-h-[min(23rem,var(--radix-popover-content-available-height))] w-[max(14rem,var(--radix-popover-trigger-width))] max-w-[calc(100vw-24px)] flex-col rounded-2xl p-1.5 shadow-xl">
        <div className="flex items-center gap-2 border-b px-2">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            role="combobox"
            aria-label={`Search ${label.toLowerCase()}`}
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls={listId}
            aria-activedescendant={matches[index] ? `${listId}-${index}` : undefined}
            placeholder="Search…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setIndex(0);
              document.getElementById(listId)?.scrollTo(0, 0);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || !matches.length) return;
              if (event.key === "Enter") {
                event.preventDefault();
                choose(matches[index].id);
              } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const next = (index + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length;
                setIndex(next);
                document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
              }
            }}
            className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none md:text-sm"
          />
        </div>
        <div id={listId} role="listbox" aria-label={label} className="min-h-0 overflow-y-auto overscroll-contain">
          {matches.map((item, i) => (
            <div key={item.id} role="presentation">
              {item.group && matches[i - 1]?.group !== item.group && <p className="px-2 pt-3 text-xs font-medium text-muted-foreground">{item.group}</p>}
              <button
                type="button"
                id={`${listId}-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={value === item.id}
                onClick={() => choose(item.id)}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-secondary ${index === i ? "bg-secondary" : ""}`}
              >
                {item.color && <span className="size-5 shrink-0 rounded-md border" style={{ backgroundColor: item.color }} />}
                <span className="flex-1">{item.label}</span>
                {value === item.id && <Check className="size-4 shrink-0 text-primary" />}
              </button>
            </div>
          ))}
        </div>
        {!matches.length && <p role="status" className="p-3 text-sm text-muted-foreground">No matches</p>}
      </PopoverContent>
    </Popover>
  );
}

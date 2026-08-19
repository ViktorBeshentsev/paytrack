import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Minimal hand-written popover, in the same spirit as the other primitives
 * in this folder (no Radix dependency in this project yet). Renders
 * `trigger` as a plain button and toggles `children` in an absolutely
 * positioned panel underneath, closing on outside click or Escape.
 */
export interface PopoverProps {
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: "start" | "end";
  className?: string;
}

export function Popover({ trigger, children, align = "end", className }: PopoverProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button type="button" onClick={() => setOpen((value) => !value)} className="relative">
        {trigger}
      </button>
      {open && (
        <div
          className={cn(
            "absolute z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-border bg-card text-card-foreground shadow-lg",
            align === "end" ? "right-0" : "left-0",
            className,
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

"use client";

import * as React from "react";
import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";
import { cn } from "@/lib/utils";

// shadcn/ui ToggleGroup (built on Radix): a row of buttons where exactly one is picked.
// Radix handles the hard parts: keyboard arrows, focus, and screen-reader labels.
function ToggleGroup({ className, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Root>) {
  return <ToggleGroupPrimitive.Root data-slot="toggle-group" className={cn("flex flex-wrap gap-2", className)} {...props} />;
}

function ToggleGroupItem({ className, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border-2 border-border bg-white px-4 text-[15px] transition " +
          "hover:bg-accent data-[state=on]:border-pink-deep data-[state=on]:bg-pink-soft data-[state=on]:shadow-[0_3px_0_#f2a5b8] " +
          "disabled:opacity-45",
        className,
      )}
      {...props}
    />
  );
}

export { ToggleGroup, ToggleGroupItem };

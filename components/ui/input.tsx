import * as React from "react";
import { cn } from "@/lib/utils";

// shadcn/ui Input. text-base (16px) stops iPhones zooming in when you tap it.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-12 w-full min-w-0 rounded-full border-2 border-input bg-white px-5 text-base outline-none transition " +
          "placeholder:text-muted-foreground focus-visible:border-pink-deep",
        className,
      )}
      {...props}
    />
  );
}

export { Input };

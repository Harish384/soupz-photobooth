import * as React from "react";
import { cn } from "@/lib/utils";

// shadcn/ui Card: a white rounded box with a soft shadow. Used for every panel in the booth.
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn("rounded-xl border-2 border-white bg-card/95 p-4 text-card-foreground shadow-soft sm:p-5", className)}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 data-slot="card-title" className={cn("flex items-center gap-2 font-display text-lg", className)} {...props} />;
}

export { Card, CardTitle };

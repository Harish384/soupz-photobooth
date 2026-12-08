import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// shadcn/ui Button, restyled: pill shape, soft shadow, a little "press down" on tap.
// cva() lists the looks (variants) and sizes; <Button variant="secondary" size="lg"> picks one.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-base transition-all select-none " +
    "disabled:pointer-events-none disabled:opacity-45 active:translate-y-0.5 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-pop hover:brightness-[1.03] active:shadow-none",
        secondary: "bg-secondary text-secondary-foreground shadow-[0_4px_0_#ecd383] hover:brightness-[1.02] active:shadow-none",
        outline: "border-2 border-pink-soft bg-white text-foreground shadow-soft hover:bg-accent",
        ghost: "text-foreground hover:bg-accent",
      },
      size: {
        default: "h-12 px-6",
        sm: "h-10 px-4 text-sm",
        lg: "h-14 px-8 text-lg",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  // asChild lets the Button style another element (like an <a>) instead of a <button>.
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };

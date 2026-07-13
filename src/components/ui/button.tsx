import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn font-semibold cursor-pointer transition-colors disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-ink",
        dark: "bg-ink text-paper hover:bg-primary",
        outline:
          "border border-line bg-card text-ink hover:border-primary hover:text-primary",
        "outline-primary":
          "border-[1.5px] border-primary bg-card text-primary hover:bg-tint",
        gold: "bg-gold text-ink font-bold hover:bg-gold/90",
        ghost: "hover:bg-tint-head text-ink",
      },
      size: {
        default: "text-[13.5px] px-[18px] py-[10px]",
        sm: "text-[13px] px-[14px] py-[8px] rounded-[8px]",
        lg: "text-[15.5px] px-[26px] py-[13px]",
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
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };

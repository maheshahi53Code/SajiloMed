import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-pill font-bold whitespace-nowrap",
  {
    variants: {
      variant: {
        verified:
          "bg-primary text-primary-foreground text-[10.5px] tracking-[0.06em] px-2 py-[3px]",
        tint: "bg-tint text-primary text-[10px] tracking-[0.05em] px-[9px] py-[3px]",
        neutral: "bg-portal text-body text-[10px] tracking-[0.05em] px-[9px] py-[3px]",
        gold: "bg-gold text-ink text-[10px] tracking-[0.05em] px-[9px] py-[3px]",
        warn: "bg-warn text-white text-[10px] px-2 py-[2px]",
        "gold-count": "bg-gold text-ink text-[10px] px-2 py-[2px]",
        sell: "bg-ink-4 text-teal-light text-[9px] tracking-[0.04em] px-[7px] py-[2px]",
        "credit-type": "bg-warn-fill-gold text-gold-text text-[10.5px] tracking-[0.05em] px-[9px] py-[3px]",
        "cash-type": "bg-tint text-primary text-[10.5px] tracking-[0.05em] px-[9px] py-[3px]",
      },
    },
    defaultVariants: { variant: "tint" },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };

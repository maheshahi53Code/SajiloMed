import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "w-full rounded-input border border-line bg-paper px-4 py-[13px] text-[15px] text-ink outline-none transition-colors focus:border-primary disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Input };

import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-sans font-semibold whitespace-nowrap transition-[background-color,box-shadow,color,transform] duration-[160ms] ease-[var(--ease-out)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[1.1em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-teal-600 text-white shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] hover:bg-teal-700",
        secondary: "border border-teal-100 bg-teal-50 text-teal-700 hover:bg-teal-100",
        outline: "border border-line bg-paper text-ink-900 hover:border-apricot-300 hover:bg-apricot-50",
        ghost: "text-ink-700 hover:bg-apricot-100 hover:text-ink-900",
        danger: "bg-coral-600 text-white hover:bg-[#9a3627]",
        link: "h-auto px-0 text-teal-600 underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-11 px-5 text-base",
        lg: "h-13 px-6 text-base",
        icon: "size-11",
      },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };

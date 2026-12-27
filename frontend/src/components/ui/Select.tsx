import { cn } from "@/lib/cn";

export default function Select({
  className,
  error,
  icon,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean; icon?: React.ReactNode }) {
  return (
    <div className="relative">
      {icon && (
        <span className="pointer-events-none absolute inset-y-0 left-0 flex w-10 items-center justify-center text-slate-400">
          {icon}
        </span>
      )}
      <select
        className={cn(
          "h-10.5 w-full cursor-pointer appearance-none rounded-lg border bg-white text-sm text-slate-900 shadow-2xs outline-none transition-colors duration-150 focus:ring-3",
          icon ? "pl-11 pr-10" : "pl-3.5 pr-10",
          error
            ? "border-rose-400 text-rose-900 focus:border-rose-500 focus:ring-rose-500/15"
            : "border-slate-300 focus:border-brand-600 focus:ring-brand-600/15",
          className,
        )}
        aria-invalid={error || undefined}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
      >
        <path
          d="M5.5 7.5 10 12l4.5-4.5"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

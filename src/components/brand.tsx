export function CruzMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <span className={`grid place-items-center rounded-md bg-[#0692e3] font-bold text-white ${className}`} aria-hidden>
      C
    </span>
  );
}

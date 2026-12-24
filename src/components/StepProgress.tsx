import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  { num: 1, label: "Search" },
  { num: 2, label: "Pick seat" },
  { num: 3, label: "Hold" },
  { num: 4, label: "Passengers" },
  { num: 5, label: "Pay & Ticket" },
];

export function StepProgress({ currentStep }: { currentStep: 1 | 2 | 3 | 4 | 5 }) {
  return (
    <nav aria-label="Booking progress" className="no-print mb-6">
      <ol className="flex items-center justify-between gap-1 sm:gap-2">
        {STEPS.map((step, idx) => {
          const isDone = step.num < currentStep;
          const isActive = step.num === currentStep;
          return (
            <li
              key={step.num}
              className="flex flex-1 items-center gap-1 sm:gap-2"
              aria-current={isActive ? "step" : undefined}
            >
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    isDone && "bg-emerald-700 text-white",
                    isActive && "bg-primary text-white ring-4 ring-primary/15",
                    !isDone && !isActive && "bg-slate-200 text-slate-600"
                  )}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : step.num}
                </span>
                <span
                  className={cn(
                    "hidden text-xs font-semibold sm:inline",
                    isActive ? "text-primary" : isDone ? "text-emerald-800" : "text-slate-600"
                  )}
                >
                  {step.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  className={cn(
                    "h-0.5 flex-1 rounded",
                    isDone ? "bg-emerald-600" : "bg-slate-200"
                  )}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-xs font-semibold text-primary sm:hidden">
        Step {currentStep} of 5: {STEPS[currentStep - 1].label}
      </p>
    </nav>
  );
}


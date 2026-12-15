import { Check } from "lucide-react";
export function HostProgress({ step }: { step: 2 | 3 }) {
  return (
    <ol aria-label="Storefront setup" className="hostProgress">
      {["Account", "Storefront", "First listing"].map((label, i) => (
        <li
          key={label}
          aria-current={step === i + 1 ? "step" : undefined}
          className={i < step ? "reached" : ""}
        >
          <span>{i + 1 < step ? <Check size={14} /> : i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}

"use client";
// Controles chicos del panel /admin que necesitan JS: el resto son formularios con server actions.

export function AutoSubmitSelect({
  name, defaultValue, options, disabled, label,
}: {
  name: string;
  defaultValue: string;
  options: { value: string; label: string }[];
  disabled?: boolean;
  label: string;
}) {
  return (
    <select
      name={name}
      aria-label={label}
      defaultValue={defaultValue}
      disabled={disabled}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className="h-9 px-2.5 rounded-full border-[1.5px] border-bp-ink bg-bp-bgAlt font-display font-bold text-xs disabled:opacity-50"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function ConfirmButton({
  message, children, className, label,
}: {
  message: string;
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="submit"
      aria-label={label}
      title={label}
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

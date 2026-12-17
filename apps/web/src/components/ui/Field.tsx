import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

const control =
  "w-full rounded-lg border bg-white px-3 text-sm text-text placeholder:text-muted/70 transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25 disabled:bg-paper disabled:text-muted";

interface FieldProps { label: string; error?: string; hint?: string; children: (p: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode; className?: string }

export function Field({ label, error, hint, children, className }: FieldProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-[13px] font-semibold text-text">{label}</label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": error || hint ? msgId : undefined })}
      {(error || hint) && (
        <p id={msgId} role={error ? "alert" : undefined} className={cn("text-xs", error ? "text-rose-600" : "text-muted")}>{error ?? hint}</p>
      )}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string; wrapperClassName?: string };
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ label, error, hint, className, wrapperClassName, ...rest }, ref) {
  return (
    <Field label={label} error={error} hint={hint} className={wrapperClassName}>
      {(a) => <input ref={ref} {...a} className={cn(control, "h-10", error ? "border-rose-400" : "border-line", className)} {...rest} />}
    </Field>
  );
});

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string };
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ label, error, hint, className, ...rest }, ref) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a) => <textarea ref={ref} {...a} rows={4} className={cn(control, "py-2", error ? "border-rose-400" : "border-line", className)} {...rest} />}
    </Field>
  );
});

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; hint?: string; wrapperClassName?: string };
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ label, error, hint, className, wrapperClassName, children, ...rest }, ref) {
  return (
    <Field label={label} error={error} hint={hint} className={wrapperClassName}>
      {(a) => <select ref={ref} {...a} className={cn(control, "h-10 pr-8", error ? "border-rose-400" : "border-line", className)} {...rest}>{children}</select>}
    </Field>
  );
});

/** Compact select for filter bars (visually labelled by aria-label). */
export function FilterSelect({ label, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <select aria-label={label} className={cn(control, "h-9 w-auto border-line pr-8 text-[13px]", className)} {...rest}>
      {children}
    </select>
  );
}

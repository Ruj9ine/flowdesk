import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Field";
import { useAuth } from "../features/auth";
import { toApiError } from "../lib/api";

type Errors = Partial<Record<"name" | "email" | "password" | "form", string>>;

export function validateRegistration(f: { name: string; email: string; password: string }): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = "Name must contain at least 2 characters";
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "Enter a valid email address";
  if (f.password.length < 8) e.password = "Password must contain at least 8 characters";
  else if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = "Password must include at least one letter and one number";
  return e;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next = validateRegistration(form);
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
    } catch (err) {
      const apiErr = toApiError(err);
      const fe = apiErr.fieldErrors ?? {};
      setErrors({
        name: fe.name?.[0], email: fe.email?.[0] ?? (apiErr.status === 409 ? apiErr.message : undefined), password: fe.password?.[0],
        form: apiErr.status === 409 || Object.keys(fe).length ? undefined : apiErr.message,
      });
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Free to start. Set up your first workspace in a minute."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Sign in</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.form && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errors.form}</div>}
        <Input label="Full name" autoComplete="name" value={form.name} error={errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input label="Work email" type="email" autoComplete="email" value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input label="Password" type="password" autoComplete="new-password" value={form.password} error={errors.password} hint="At least 8 characters, with a letter and a number." onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Button type="submit" loading={busy} className="w-full">Create account</Button>
      </form>
    </AuthShell>
  );
}

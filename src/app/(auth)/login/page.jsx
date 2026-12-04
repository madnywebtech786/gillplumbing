import { LoginForm } from "@/components/forms/LoginForm";
import { Card } from "@/components/ui/Card";

export default function LoginPage() {
  return (
    <Card className="w-full max-w-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <img src="/logo.png" alt="" className="h-16 w-16 object-contain mb-2" />
        <h1 className="font-display text-2xl font-semibold text-ink">
          Gill Plumbing
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Sign in to manage bookings, job reports, and billing.
        </p>
      </div>
      <LoginForm />
    </Card>
  );
}

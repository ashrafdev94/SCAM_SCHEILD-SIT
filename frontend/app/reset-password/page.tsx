import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/reset-form";
import { Skeleton } from "@/components/ui/skeleton";

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password you have not used before.">
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}

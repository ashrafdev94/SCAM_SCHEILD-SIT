"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { PasswordMeter } from "@/components/auth/password-meter";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";

const schema = z
  .object({
    full_name: z.string().min(2, "Enter your full name.").max(120),
    email: z.string().email("Enter a valid email address."),
    password: z
      .string()
      .min(10, "Use at least 10 characters.")
      .max(128)
      .refine((value) => /[a-z]/.test(value) && /[A-Z]/.test(value), "Include upper and lower case letters.")
      .refine((value) => /\d/.test(value), "Include at least one number.")
      .refine((value) => /[^A-Za-z0-9]/.test(value), "Include at least one symbol."),
    confirm_password: z.string(),
    accept_terms: z.literal(true, { errorMap: () => ({ message: "Accept the terms and privacy notice." }) }),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match.",
    path: ["confirm_password"],
  });

type FormValues = z.infer<typeof schema>;

export function RegisterForm() {
  const [showPassword, setShowPassword] = useState(false);
  const { register: registerUser } = useAuth();
  const router = useRouter();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: "", email: "", password: "", confirm_password: "", accept_terms: false as unknown as true },
  });
  const password = watch("password");

  const onSubmit = async (values: FormValues) => {
    try {
      const user = await registerUser(values);
      toast.success(`Account created. Welcome, ${user.full_name.split(" ")[0]}.`);
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "Registration failed. Try again.";
      setError("root", { message });
      toast.error(message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="full_name">Full name</Label>
        <Input id="full_name" autoComplete="name" placeholder="Aarav Sharma" {...register("full_name")} />
        {errors.full_name && <p className="text-xs text-red-400">{errors.full_name.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" {...register("email")} />
        {errors.email && <p className="text-xs text-red-400">{errors.email.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Create a strong password"
            className="pr-11"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <PasswordMeter password={password || ""} />
        {errors.password && <p className="text-xs text-red-400">{errors.password.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm_password">Confirm password</Label>
        <Input
          id="confirm_password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Repeat your password"
          {...register("confirm_password")}
        />
        {errors.confirm_password && <p className="text-xs text-red-400">{errors.confirm_password.message}</p>}
      </div>
      <label className="flex items-start gap-2.5 text-[13px] text-muted-foreground">
        <input type="checkbox" className="mt-0.5 size-4 rounded border-input accent-blue-600" {...register("accept_terms")} />
        <span>
          I accept the{" "}
          <Link href="/about#terms" className="text-electric hover:underline">
            terms and privacy notice
          </Link>
          . I understand that ScamShield AI cannot detect every scam.
        </span>
      </label>
      {errors.accept_terms && <p className="text-xs text-red-400">{errors.accept_terms.message}</p>}
      {errors.root && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
          {errors.root.message}
        </div>
      )}
      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="animate-spin" /> : <UserPlus />}
        {isSubmitting ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}

"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { ApiError, apiRequest } from "@/lib/api";
import type { AuthMe } from "@/lib/api-types";
import { GooglePlaceholderButton } from "./GooglePlaceholderButton";

export function LoginForm({ initialMessage = null }: { initialMessage?: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(initialMessage);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMessage("Please enter your email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await authClient.signIn.email({
        email: normalizedEmail,
        password,
      });

      if (error) {
        setErrorMessage(error.message ?? "Invalid email or password.");
        return;
      }

      // Reject suspended or deactivated accounts before sending the user to a dashboard.
      try {
        const profile = await apiRequest<AuthMe>("/auth/me");
        if (profile.status !== "ACTIVE") {
          await authClient.signOut();
          setErrorMessage(
            "This account is suspended or deactivated. Contact an administrator."
          );
          return;
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 403) {
          await authClient.signOut();
          setErrorMessage(
            "This account is suspended or deactivated. Contact an administrator."
          );
          return;
        }
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage("Unable to sign in right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md rounded-2xl py-6 shadow-lg shadow-slate-900/5">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="text-2xl font-bold tracking-tight text-slate-900">
          Sign in to ParcelPro
        </CardTitle>
        <CardDescription>
          Customers, branch operators, and admins sign in with email and password.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email address</Label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              className="h-10"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
              className="h-10"
              required
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="h-10 w-full bg-emerald-600 font-semibold text-white hover:bg-emerald-700"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in...
              </>
            ) : (
              "Sign In"
            )}
          </Button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-border" />
          <span className="mx-3 shrink text-xs uppercase text-muted-foreground">or</span>
          <div className="flex-grow border-t border-border" />
        </div>

        <GooglePlaceholderButton label="Continue with Google" />
      </CardContent>

      <CardFooter className="flex flex-col gap-2 bg-transparent text-center text-sm text-muted-foreground">
        <p>
          New customer?{" "}
          <Link
            href="/register"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Create a customer account
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}

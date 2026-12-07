import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

interface CreateOperatorBody {
  name: string;
  email: string;
  password: string;
  phone: string;
}

const ALLOWED_FIELDS = new Set(["name", "email", "password", "phone"]);

const secretsMatch = (provided: string | null): boolean => {
  const expected = process.env.AUTH_INTERNAL_SECRET?.trim();
  if (!expected || !provided) {
    return false;
  }

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
};

const parseBody = (
  value: unknown
): { ok: true; data: CreateOperatorBody } | { ok: false; message: string } => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { ok: false, message: "Request body must be a JSON object" };
  }

  const record = value as Record<string, unknown>;

  for (const key of Object.keys(record)) {
    if (!ALLOWED_FIELDS.has(key)) {
      return { ok: false, message: `Field "${key}" is not allowed` };
    }
  }

  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const password = typeof record.password === "string" ? record.password : "";
  const phone = typeof record.phone === "string" ? record.phone.trim() : "";

  if (name.length < 2 || name.length > 100) {
    return { ok: false, message: "Name must be between 2 and 100 characters" };
  }

  if (!email || !email.includes("@")) {
    return { ok: false, message: "A valid email address is required" };
  }

  if (password.length < 8 || password.length > 128) {
    return { ok: false, message: "Password must be between 8 and 128 characters" };
  }

  if (!phone) {
    return { ok: false, message: "A phone number is required" };
  }

  return { ok: true, data: { name, email, password, phone } };
};

/**
 * Internal, secret-protected provisioning route.
 *
 * Express has already authenticated the Admin and validated the payload. This route
 * exists only so password hashing and credential/account creation stay inside Better
 * Auth. It is never reachable from the public signup UI and never accepts a role.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!secretsMatch(request.headers.get("x-internal-secret"))) {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const parsed = parseBody(rawBody);
  if (!parsed.ok) {
    return NextResponse.json(
      { success: false, message: parsed.message },
      { status: 400 }
    );
  }

  try {
    const result = await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        phone: parsed.data.phone,
      },
    });

    return NextResponse.json(
      {
        success: true,
        userId: result.user.id,
      },
      { status: 201 }
    );
  } catch (error) {
    const status =
      typeof (error as { status?: unknown }).status === "number"
        ? ((error as { status: number }).status)
        : 500;

    if (status === 409 || status === 422) {
      return NextResponse.json(
        { success: false, message: "Email is already registered" },
        { status: 409 }
      );
    }

    console.error("Internal operator provisioning failed:", status);
    return NextResponse.json(
      { success: false, message: "Unable to create the operator account" },
      { status: 503 }
    );
  }
}

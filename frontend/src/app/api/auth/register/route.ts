import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { db } from "@/db";
import { users, businesses, businessMembers } from "@/db/schema";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(100),
  businessName: z.string().trim().min(2).max(200),
  businessType: z.string().trim().max(100).optional(),
  location: z.string().trim().max(200).optional(),
  preferredLanguage: z.enum(["hi-IN", "en-IN"]).default("hi-IN"),
});

export async function POST(request: NextRequest) {
  try {
    const body = registerSchema.parse(await request.json());

    if (!process.env.AUTH_SECRET) {
      return NextResponse.json(
        { error: "Authentication is not configured." },
        { status: 500 }
      );
    }

    const email = body.email.toLowerCase();
    const passwordHash = await bcrypt.hash(body.password, 12);

    const result = await db.transaction(async (tx) => {
      const [existingUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where((eq(users.email, email)))
        .limit(1);

      if (existingUser) {
        throw new Error("EMAIL_ALREADY_REGISTERED");
      }

      const [user] = await tx
        .insert(users)
        .values({
          name: body.name,
          email,
          passwordHash,
        })
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
        });

      const [business] = await tx
        .insert(businesses)
        .values({
          name: body.businessName,
          businessType: body.businessType || null,
          location: body.location || null,
          preferredLanguage: body.preferredLanguage,
        })
        .returning({
          id: businesses.id,
          name: businesses.name,
        });

      await tx.insert(businessMembers).values({
        userId: user.id,
        businessId: business.id,
        role: "owner",
      });

      return { user, business };
    });

    const secret = new TextEncoder().encode(process.env.AUTH_SECRET);

    const token = await new SignJWT({
      email: result.user.email,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(result.user.id)
      .setIssuedAt()
      .setExpirationTime("7d")
      .sign(secret);

    const response = NextResponse.json(
      {
        message: "Account created successfully.",
        user: result.user,
        business: result.business,
      },
      { status: 201 }
    );

    response.cookies.set("maalmitra_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Please check the registration details.", details: error.issues },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message === "EMAIL_ALREADY_REGISTERED") {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    console.error("Registration error:", error);

    return NextResponse.json(
      { error: "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}

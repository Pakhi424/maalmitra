
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, businessMembers, businesses } from "@/db/schema";

export async function getCurrentBusiness() {
  try {
    const secretValue = process.env.AUTH_SECRET;
    if (!secretValue) return null;

    const cookieStore = await cookies();
    const token = cookieStore.get("maalmitra_session")?.value;

    if (!token) return null;

    const secret = new TextEncoder().encode(secretValue);
    const { payload } = await jwtVerify(token, secret);

    if (!payload.sub) return null;

    const [user] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
      })
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);

    if (!user) return null;

    const [membership] = await db
      .select({
        businessId: businesses.id,
        businessName: businesses.name,
        businessType: businesses.businessType,
        location: businesses.location,
        preferredLanguage: businesses.preferredLanguage,
        role: businessMembers.role,
      })
      .from(businessMembers)
      .innerJoin(
        businesses,
        eq(businessMembers.businessId, businesses.id)
      )
      .where(eq(businessMembers.userId, user.id))
      .limit(1);

    if (!membership) return null;

    return { user, business: membership };
  } catch {
    return null;
  }
}

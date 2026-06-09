import { createClient } from "@/lib/supabase/server";

export async function getServerSession() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getSession();
    return data.session;
  } catch (err) {
    console.error("MVP Bypass: Suppressed Supabase fetch error in getServerSession");
    return null;
  }
}

export async function requireAuth() {
  const session = await getServerSession();

  // MVP Mock Auth Bypass: If there's no real session, return a mock one
  // so that the API routes don't crash when using the dummy backend.
  if (!session) {
    return {
      user: { id: "mock-admin-id", email: "admin2@mindpex.com" },
      access_token: "mock-token"
    };
  }

  return session;
}

export async function getUserRole(userId: string) {
  // MVP Bypass: Always return admin role for the mock session
  return { role: "admin", org_id: "mock-org-id", permissions: ["all"] };
}

export async function requireRole(userId: string, allowedRoles: string[]) {
  const roleData = await getUserRole(userId);

  if (!allowedRoles.includes(roleData.role)) {
    throw new Error("Forbidden");
  }

  return roleData;
}

export async function getOrgId(userId: string): Promise<string> {
  const roleData = await getUserRole(userId);
  return roleData.org_id!;
}

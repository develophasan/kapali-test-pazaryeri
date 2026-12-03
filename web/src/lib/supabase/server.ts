import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Database } from "./database.types";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Component içinden çağrıldıysa yoksay; middleware oturumu tazeler.
          }
        },
      },
    },
  );
}

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

/** Oturum açmış kullanıcının profilini döndürür; yoksa girişe yönlendirir. */
export async function requireProfile(role?: Profile["role"] | Profile["role"][]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile) redirect("/giris");
  const allowed = role ? (Array.isArray(role) ? role : [role]) : null;
  if (allowed && !allowed.includes(profile.role) && profile.role !== "admin") redirect("/panel");
  return { supabase, user, profile };
}

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              // Force Secure and proper SameSite for ngrok/production
              const cookieOptions = {
                ...options,
                secure: true,
                sameSite: 'lax' as const,
                path: '/',
              };
              cookieStore.set(name, value, cookieOptions);
            });
          } catch {
            // Server component — cookies set via middleware
          }
        },
      },
    }
  );
}

// Admin client with service role key for admin operations (e.g., getUserById)
export async function createAdminClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              const cookieOptions = {
                ...options,
                secure: true,
                sameSite: 'lax' as const,
                path: '/',
              };
              cookieStore.set(name, value, cookieOptions);
            });
          } catch {
            // Server component — cookies set via middleware
          }
        },
      },
    }
  );
}

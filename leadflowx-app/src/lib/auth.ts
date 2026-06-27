import { createClient } from '@/lib/supabase/server';

export interface AuthContext {
  userId: string;
  organizationId: string;
  userRole: string;
  userEmail: string;
  userName: string;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  // Get user record with organization
  const { data: userRecord } = await supabase
    .from('users')
    .select('*, organizations!inner(id, plan, trialEndsAt, maxLeads, maxEmailAccounts, maxSubAccounts)')
    .eq('id', user.id)
    .single();

  if (!userRecord) return null;

  return {
    userId: user.id,
    organizationId: userRecord.organizationId,
    userRole: userRecord.role,
    userEmail: userRecord.email,
    userName: userRecord.name || '',
  };
}

export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new Error('Unauthorized');
  }
  return ctx;
}

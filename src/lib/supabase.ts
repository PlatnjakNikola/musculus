import { createClient } from '@supabase/supabase-js';

/**
 * The project's URL and publishable key are public by design: what a signed-in user can read or write is decided
 * by row level security in the database, not by keeping these secret.
 */
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID;

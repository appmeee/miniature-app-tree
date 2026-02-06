import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Types for Supabase tables
export interface RealtimeMessage {
  id: string;
  conversation_id: string;
  content: string;
  author: string;
  channel: string;
  timestamp: Date;
  metadata?: any;
}

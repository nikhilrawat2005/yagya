import 'server-only';
import { getSupabaseAdminClient } from '@/lib/supabase/config';

const DELHI_COD_KEY = 'delhi_cod_enabled';

const globalSettingsStore = globalThis as unknown as {
  __yagyaDelhiCodEnabled?: boolean;
};

export async function isDelhiCodEnabled(): Promise<boolean> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('store_settings')
      .select('value_bool')
      .eq('key', DELHI_COD_KEY)
      .maybeSingle();

    if (!error && data && typeof data.value_bool === 'boolean') {
      globalSettingsStore.__yagyaDelhiCodEnabled = data.value_bool;
      return data.value_bool;
    }
  }

  return globalSettingsStore.__yagyaDelhiCodEnabled ?? true;
}

export async function setDelhiCodEnabled(enabled: boolean): Promise<boolean> {
  const normalized = Boolean(enabled);
  globalSettingsStore.__yagyaDelhiCodEnabled = normalized;

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    await supabase
      .from('store_settings')
      .upsert(
        {
          key: DELHI_COD_KEY,
          value_bool: normalized,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      )
      .then(() => {});
  }

  return normalized;
}

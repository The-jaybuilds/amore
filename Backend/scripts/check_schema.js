const supabase = require("../config/supabase");

const { data: existing } = await supabaseAuth  // or the service-key client — both can read users
  .from('users')
  .select('*')
  .eq('email', email)
  .maybeSingle();

if (existing) {
  user = existing;
} else {
  const { data: created, error } = await supabase
    .from('users')
    .insert({
      full_name: gu.user_metadata?.full_name || 'Google User',
      email,
      password_hash: null,
      city: 'Unknown',           // your table likely requires city — pick a neutral default
      app_role: 'customer',
    })
    .select('id,full_name,email,city,created_at,app_role')
    .single();
  if (error) throw error;
  user = created;
}


(async () => {
  const { data, error } = await supabase
    .from("experiences")
    .select("*")
    .limit(1);
  console.log(JSON.stringify({ data, error: error && error.message }, null, 2));
})();

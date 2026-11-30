const supabase = require("../config/supabase");

(async () => {
  const { data, error } = await supabase
    .from("experiences")
    .select("*")
    .limit(1);
  console.log(JSON.stringify({ data, error: error && error.message }, null, 2));
})();

const supabase = require("../config/supabase");

(async () => {
  const { data: e, error: ee } = await supabase
    .from("experiences")
    .select("*")
    .limit(10);
  console.log("EXPERIENCES:", JSON.stringify(e), "ERR:", ee && ee.message);
})();

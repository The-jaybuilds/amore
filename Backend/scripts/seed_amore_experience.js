const supabase = require("../config/supabase");

const BUSINESS_ID = "ad7f7bb3-5b8e-433e-8dc8-f10297bf1f20"; // lovelogic Demo Restaurant (approved)

(async () => {
  const { data: existing, error: checkError } = await supabase
    .from("experiences")
    .select("id, name, status")
    .eq("business_id", BUSINESS_ID);
  if (checkError) throw checkError;

  if (existing && existing.length) {
    console.log("Experience already exists:", JSON.stringify(existing));
    return;
  }

  const { data, error } = await supabase
    .from("experiences")
    .insert({
      business_id: BUSINESS_ID,
      name: "Candlelight dinner for two",
      category: "Special experiences",
      description:
        "A slow, lovely evening at lovelogic — candlelight, hand-made pasta and a dessert worth staying for.",
      price: 2500,
      city: "Mumbai",
      location: "Mumbai",
      image_url:
        "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=800&q=70",
      status: "approved",
    })
    .select();
  if (error) throw error;
  console.log("Seeded experience:", JSON.stringify(data));

  // Add some availability slots so the detail page and booking flow work.
  const today = new Date().toISOString().slice(0, 10);
  const slots = [0, 1, 2].map((offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return {
      experience_id: data[0].id,
      available_date: d.toISOString().slice(0, 10),
      time_slot: "19:00",
      total_capacity: 10,
      online_capacity: 6,
    };
  });
  const { error: slotError } = await supabase
    .from("marketplace_availability")
    .insert(slots);
  if (slotError) console.log("Availability error:", slotError.message);
  else console.log("Seeded", slots.length, "availability slots");

  // Verify through the same RPC the customer-side API uses.
  const { data: pub, error: pubError } = await supabase.rpc(
    "list_public_experiences",
    { p_limit: 10 },
  );
  console.log(
    "PUBLIC LIST:",
    JSON.stringify(pub),
    "ERR:",
    pubError && pubError.message,
  );
})().catch((e) => {
  console.error("FAILED:", e.message);
  process.exit(1);
});

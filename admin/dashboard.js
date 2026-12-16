
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://zzdbxtxjrvcdqrlpbuod.supabase.co";
const SUPABASE_KEY = "sb_publishable_zyGFN74qeo0BYqfzFRM75g_M89GgLEg";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const content = document.getElementById("content");

async function checkAdmin() {
  content.textContent = "Vérification de ton accès...";

  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  if (sessionError || !sessionData.session) {
    window.location.href = "./index.html";
    return;
  }

  const user = sessionData.session.user;

  const { data: admin, error } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !admin) {
    await supabase.auth.signOut();
    window.location.href = "./index.html";
    return;
  }

  content.innerHTML = `
    <h3>Bienvenue dans ton administration !</h3>
    <p>Ton accès administrateur est confirmé.</p>
  `;

  loadStatistics();
}

async function loadStatistics() {
  const requests = [
    supabase.from("products").select("*", { count: "exact", head: true }),
    supabase.from("contact_messages").select("*", { count: "exact", head: true }),
    supabase.from("visitor_logs").select("*", { count: "exact", head: true })
  ];

  const results = await Promise.all(requests);

  const ids = [
    "products-count",
    "messages-count",
    "visitors-count"
  ];

  results.forEach((result, index) => {
    const element = document.getElementById(ids[index]);
    if (element) {
      element.textContent = result.error ? "—" : result.count;
    }
  });
}

document.getElementById("logout").addEventListener("click", async () => {
  await supabase.auth.signOut();
  window.location.href = "./index.html";
});

document.querySelectorAll("[data-section]").forEach(button => {
  button.addEventListener("click", () => {
    const section = button.dataset.section;
    content.innerHTML = `
      <h3>${section}</h3>
      <p>Cette rubrique sera configurée dans une prochaine étape.</p>
    `;
  });
});

checkAdmin();


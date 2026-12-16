import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://zzdbxtxjrvcdqrlpbuod.supabase.co";
const SUPABASE_KEY = "sb_publishable_zyGFN74qeo0BYqfzFRM75g_M89GgLEg";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const form = document.getElementById("login-form");
const message = document.getElementById("message");

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  message.textContent = "Vérification en cours...";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (adminError) throw adminError;

    if (!admin) {
      await supabase.auth.signOut();
      throw new Error("Accès refusé : compte non administrateur.");
    }

    message.textContent = "Connexion réussie ! Accès administrateur autorisé.";
    window.location.href = "dashboard.html";

  } catch (error) {
    message.textContent = error.message || "Une erreur est survenue.";
  }
});

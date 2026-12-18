import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://zzdbxtxjrvcdqrlpbuod.supabase.co";
const SUPABASE_KEY = "sb_publishable_zyGFN74qeo0BYqfzFRM75g_M89GgLEg";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const form = document.getElementById("login-form");
const message = document.getElementById("message");
const submitButton = form.querySelector('button[type="submit"]');

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (submitButton) submitButton.disabled = true;
  message.textContent = "Vérification en cours...";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  let signedIn = false;

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;
    signedIn = true;

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user || userData.user.id !== data.user.id) {
      throw new Error("Impossible de vérifier ton identité.");
    }

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (adminError) throw adminError;

    if (!admin) {
      throw new Error("Accès refusé : compte non administrateur.");
    }

    message.textContent = "Connexion réussie ! Accès administrateur autorisé.";
    window.location.replace("dashboard.html");

  } catch (error) {
    if (signedIn) {
      await supabase.auth.signOut();
    }

    message.textContent = error.message || "Une erreur est survenue.";
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  "https://zzdbxtxjrvcdqrlpbuod.supabase.co",
  "sb_publishable_zyGFN74qeo0BYqfzFRM75g_M89GgLEg"
);

async function loadHomepagePhoto() {
  const image = document.getElementById("homepage-photo");
  const placeholder = document.getElementById("homepage-photo-placeholder");

  if (!image || !placeholder) return;

  image.onerror = () => {
    image.style.display = "none";
    placeholder.style.display = "flex";
  };

  image.onload = () => {
    image.style.display = "block";

    if (image.dataset.savedPhoto === "true") {
      placeholder.style.display = "none";
    }
  };

  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("setting_value")
      .eq("setting_key", "homepage_photo")
      .eq("is_public", true)
      .maybeSingle();

    if (error) throw error;

    const settings = data?.setting_value;
    if (!settings?.url) return;

    image.style.objectPosition =
      `${Number(settings.position_x ?? 50)}% ${Number(settings.position_y ?? 50)}%`;

    image.style.transform = `scale(${Number(settings.zoom ?? 1)})`;
    image.style.transformOrigin = "center";

    image.dataset.savedPhoto = "true";
    image.src = settings.url;

  } catch (error) {
    console.error("Chargement de la photo d'accueil impossible :", error);
  }
}

loadHomepagePhoto();

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://zzdbxtxjrvcdqrlpbuod.supabase.co";
const SUPABASE_KEY = "sb_publishable_zyGFN74qeo0BYqfzFRM75g_M89GgLEg";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

function safe(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[c]);
}

function photo(url, name, className) {
  if (!url) {
    return `<div class="${className}"><span>Photo de ${safe(name)} à ajouter</span></div>`;
  }

  return `<div class="${className}">
    <img src="${safe(url)}" alt="${safe(name)}"
      onerror="this.style.display='none'">
  </div>`;
}

function price(product) {
  if (product.price === null || product.price === undefined) return "";
  return `<p><strong>Prix :</strong> ${new Intl.NumberFormat("fr-FR").format(product.price)} FCFA</p>`;
}

function whatsappLink(product) {
  const message = product.whatsapp_message ||
    `Bonjour SINA SYLVOAGRO, je souhaite des informations sur ${product.name}.`;

  return `https://wa.me/22675740777?text=${encodeURIComponent(message)}`;
}

function detailsMarkup(product, includeName = false) {
  return `
    <div class="infos-complementaires" hidden>
      <div class="details-produit">
        ${includeName ? `<div class="detail-ligne">
          <span class="detail-icone">🌱</span>
          <span><strong>Produit :</strong> ${safe(product.name)}</span>
        </div>` : ""}
        ${product.usage ? `<div class="detail-ligne">
          <span class="detail-icone">🌾</span>
          <span><strong>Utilisation :</strong> ${safe(product.usage)}</span>
        </div>` : ""}
        ${product.packaging ? `<div class="detail-ligne">
          <span class="detail-icone">📦</span>
          <span><strong>Conditionnement :</strong> ${safe(product.packaging)}</span>
        </div>` : ""}
        ${includeName ? price(product) : ""}
      </div>
      <a href="${safe(whatsappLink(product))}"
         class="btn btn-vert commande-produit"
         target="_blank" rel="noopener">
        Commander sur WhatsApp
      </a>
    </div>
    <button type="button" class="voir-suite-btn"
      aria-expanded="false">
      Voir la suite ↓
    </button>`;
}

function homeCard(product) {
  return `
    <article class="carte-produit">
      ${photo(product.image_url, product.name, "produit-photo")}
      <div class="produit-infos">
        <h3>${safe(product.name)}</h3>
        <p>${safe(product.description || "")}</p>
        ${price(product)}
        ${detailsMarkup(product)}
      </div>
    </article>`;
}

function catalogueCard(product) {
  return `
    <article class="carte-detail">
      ${photo(product.image_url, product.name, "image-detail")}
      <div class="contenu-detail">
        ${product.category ? `<span class="badge-produit">${safe(product.category)}</span>` : ""}
        <h2>${safe(product.name).toUpperCase()}</h2>
        <p>${safe(product.description || "")}</p>
        ${detailsMarkup(product, true)}
      </div>
    </article>`;
}

function setupDetailsToggle(container) {
  container.addEventListener("click", event => {
    const button = event.target.closest(".voir-suite-btn");
    if (!button || !container.contains(button)) return;

    const panel = button.previousElementSibling;
    if (!panel || !panel.classList.contains("infos-complementaires")) return;

    const opening = panel.hidden;
    panel.hidden = !opening;
    button.setAttribute("aria-expanded", String(opening));
    button.textContent = opening ? "Voir moins ↑" : "Voir la suite ↓";
  });
}

async function loadProducts() {
  const home = document.querySelector(".produits-accueil");
  const catalogue = document.querySelector(".grille-produits");

  if (!home && !catalogue) return;

  try {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) throw error;

    const products = data || [];

    if (home) {
      home.innerHTML = products.length
        ? products.slice(0, 2).map(homeCard).join("")
        : "<p>Aucun produit disponible pour le moment.</p>";

      setupDetailsToggle(home);
    }

    if (catalogue) {
      catalogue.innerHTML = products.length
        ? products.map(catalogueCard).join("")
        : "<p>Aucun produit disponible pour le moment.</p>";

      setupDetailsToggle(catalogue);
    }
  } catch (error) {
    console.error("Erreur de chargement des produits :", error);
    const message = "<p>Impossible de charger les produits pour le moment. Veuillez réessayer plus tard.</p>";
    if (home) home.innerHTML = message;
    if (catalogue) catalogue.innerHTML = message;
  }
}

loadProducts();

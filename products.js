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

function photo(url, name, className, product = {}) {
  if (!url) {
    return `<div class="${className}">
      <span>Photo de ${safe(name)} à ajouter</span>
    </div>`;
  }

  const x = Math.min(100, Math.max(0, Number(product.image_position_x ?? 50)));
  const y = Math.min(100, Math.max(0, Number(product.image_position_y ?? 50)));
  const zoom = Math.min(3, Math.max(1, Number(product.image_zoom ?? 1)));

  return `<div class="${className}">
    <img src="${safe(url)}" alt="${safe(name)}"
      style="object-position:${x}% ${y}%;transform:scale(${zoom});transform-origin:center"
      onerror="this.style.display='none'">
  </div>`;
}

function price(product) {
  if (product.price === null || product.price === undefined) return "";

  return `<div class="detail-ligne">
    <span class="detail-icone">💰</span>
    <span><strong>Prix :</strong>
    ${new Intl.NumberFormat("fr-FR").format(product.price)} FCFA</span>
  </div>`;
}

function whatsappLink(product) {
  const message = product.whatsapp_message ||
    `Bonjour SINA SYLVOAGRO, je souhaite des informations sur ${product.name}.`;

  return `https://wa.me/22675740777?text=${encodeURIComponent(message)}`;
}

function detailsMarkup(product) {
  const hasExtraInfo =
    Boolean(product.category) ||
    (product.price !== null && product.price !== undefined);

  return `
    <div class="infos-initiales">
      <div class="details-produit">
        <div class="detail-ligne">
          <span class="detail-icone">🌱</span>
          <span><strong>Produit :</strong> ${safe(product.name)}</span>
        </div>

        ${product.usage ? `
          <div class="detail-ligne">
            <span class="detail-icone">🌾</span>
            <span><strong>Utilisation :</strong> ${safe(product.usage)}</span>
          </div>` : ""}

        ${product.packaging ? `
          <div class="detail-ligne">
            <span class="detail-icone">📦</span>
            <span><strong>Conditionnement :</strong> ${safe(product.packaging)}</span>
          </div>` : ""}
      </div>
    </div>

    <div class="infos-complementaires" hidden>
      <div class="details-produit">
        ${hasExtraInfo ? `
          ${product.category ? `
            <div class="detail-ligne">
              <span class="detail-icone">🏷️</span>
              <span><strong>Catégorie :</strong> ${safe(product.category)}</span>
            </div>` : ""}
          ${price(product)}
        ` : `
          <p class="infos-vide">Aucune information complémentaire n'a encore été renseignée pour ce produit.</p>
        `}
      </div>
    </div>

    <div class="actions-produit etat-reduit">
      <button type="button" class="voir-suite-btn"
        aria-expanded="false">
        Voir la suite ↓
      </button>

      <a href="${safe(whatsappLink(product))}"
        class="btn btn-vert commande-produit"
        target="_blank" rel="noopener">
        Commander sur WhatsApp
      </a>
    </div>`;
}
function homeCard(product) {
  return `
    <article class="carte-produit">
      ${photo(product.image_url, product.name, "produit-photo", product)}
      <div class="produit-infos">
        <h3>${safe(product.name)}</h3>
        <p>${safe(product.description || "")}</p>
        ${detailsMarkup(product)}
      </div>
    </article>`;
}

function catalogueCard(product) {
  return `
    <article class="carte-detail">
      ${photo(product.image_url, product.name, "image-detail", product)}
      <div class="contenu-detail">
        <h2>${safe(product.name).toUpperCase()}</h2>
        <p>${safe(product.description || "")}</p>
        ${detailsMarkup(product)}
      </div>
    </article>`;
}

function setupDetailsToggle(container) {
  const cards = container.querySelectorAll(".carte-produit, .carte-detail");

  cards.forEach(card => {
    const button = card.querySelector(".voir-suite-btn");
    const panel = card.querySelector(".infos-complementaires");
    const actions = card.querySelector(".actions-produit");

    if (!button || !panel || !actions) return;

    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();

      const opening = panel.hidden;

      panel.hidden = !opening;
      actions.classList.toggle("etat-developpe", opening);
      actions.classList.toggle("etat-reduit", !opening);

      button.setAttribute("aria-expanded", String(opening));
      button.textContent = opening ? "Voir moins ↑" : "Voir la suite ↓";
    });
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

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://zzdbxtxjrvcdqrlpbuod.supabase.co";
const SUPABASE_KEY = "sb_publishable_zyGFN74qeo0BYqfzFRM75g_M89GgLEg";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const content = document.getElementById("content");

let products = [];
let currentUser = null;

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showNotice(message, error = false) {
  const old = document.getElementById("notice");
  if (old) old.remove();

  const notice = document.createElement("div");
  notice.id = "notice";
  notice.className = error ? "notice error" : "notice";
  notice.textContent = message;
  content.prepend(notice);
}

async function checkAdmin() {
  content.textContent = "Vérification de ton accès...";

  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session) {
    window.location.href = "./index.html";
    return;
  }

  currentUser = data.session.user;

  const { data: admin, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  if (adminError || !admin) {
    await supabase.auth.signOut();
    window.location.href = "./index.html";
    return;
  }

  content.innerHTML = `
    <h3>Bienvenue dans ton administration !</h3>
    <p>Ton accès administrateur est confirmé.</p>
  `;

  await loadStatistics();
}

async function loadStatistics() {
  const requests = [
    supabase.from("products").select("*", { count: "exact", head: true }),
    supabase.from("contact_messages").select("*", { count: "exact", head: true }),
    supabase.from("visitor_logs").select("*", { count: "exact", head: true })
  ];

  const results = await Promise.all(requests);
  const ids = ["products-count", "messages-count", "visitors-count"];

  results.forEach((result, index) => {
    const element = document.getElementById(ids[index]);
    if (element) {
      element.textContent = result.error ? "—" : result.count;
    }
  });
}

async function loadProducts() {
  content.innerHTML = "<p>Chargement des produits...</p>";

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    content.innerHTML = "<p>Impossible de charger les produits.</p>";
    showNotice(error.message, true);
    return;
  }

  products = data || [];
  renderProducts();
  await loadStatistics();
}

function renderProducts() {
  content.innerHTML = `
    <div class="product-toolbar">
      <div>
        <h3>Gestion des produits</h3>
        <p>Ajoute, modifie et organise les produits du catalogue.</p>
      </div>
      <button class="primary-btn" id="add-product">+ Ajouter un produit</button>
    </div>
    <div id="product-form-area"></div>
    <div class="product-list" id="product-list"></div>
  `;

  document.getElementById("add-product").addEventListener("click", () => {
    renderProductForm();
  });

  const list = document.getElementById("product-list");

  if (!products.length) {
    list.innerHTML = "<p>Aucun produit enregistré.</p>";
    return;
  }

  list.innerHTML = products.map(product => `
    <article class="product-item">
      <img
        src="${escapeHTML(product.image_url || "")}"
        alt="${escapeHTML(product.name)}"
        onerror="this.style.display='none'"
      >
      <div>
        <h4>${escapeHTML(product.name)}</h4>
        <p>${escapeHTML(product.description || "Aucune description")}</p>
        <p><strong>Prix :</strong> ${
          product.price === null ? "Non renseigné" : escapeHTML(product.price)
        }</p>
        <span class="status ${product.is_active ? "" : "off"}">
          ${product.is_active ? "Publié" : "Désactivé"}
        </span>
        <div class="product-actions">
          <button class="secondary-btn" data-edit="${escapeHTML(product.id)}">Modifier</button>
          <button class="secondary-btn" data-toggle="${escapeHTML(product.id)}">
            ${product.is_active ? "Désactiver" : "Activer"}
          </button>
          <button class="danger-btn" data-delete="${escapeHTML(product.id)}">Supprimer</button>
        </div>
      </div>
    </article>
  `).join("");

  list.querySelectorAll("[data-edit]").forEach(button => {
    button.addEventListener("click", () => {
      const product = products.find(p => p.id === button.dataset.edit);
      if (product) renderProductForm(product);
    });
  });

  list.querySelectorAll("[data-toggle]").forEach(button => {
    button.addEventListener("click", () => toggleProduct(button.dataset.toggle));
  });

  list.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () => deleteProduct(button.dataset.delete));
  });
}

function renderProductForm(product = null) {
  const editing = Boolean(product);
  const area = document.getElementById("product-form-area");

  area.innerHTML = `
    <form class="product-form" id="product-form">
      <h3>${editing ? "Modifier le produit" : "Ajouter un produit"}</h3>

      <label>
        Nom du produit *
        <input name="name" required maxlength="150"
          value="${escapeHTML(product?.name || "")}">
      </label>

      <label>
        Description
        <textarea name="description">${escapeHTML(product?.description || "")}</textarea>
      </label>

      <label>
        Prix (FCFA)
        <input name="price" type="number" min="0" step="1"
          value="${product?.price ?? ""}">
      </label>

      <label>
        Catégorie / badge
        <input name="category" value="${escapeHTML(product?.category || "")}">
      </label>

      <label>
        Utilisation
        <textarea name="usage">${escapeHTML(product?.usage || "")}</textarea>
      </label>

      <label>
        Conditionnement
        <input name="packaging" value="${escapeHTML(product?.packaging || "")}">
      </label>

      <label>
        Message WhatsApp
        <textarea name="whatsapp_message">${escapeHTML(product?.whatsapp_message || "")}</textarea>
      </label>

      <label>
        Ordre d'affichage
        <input name="sort_order" type="number" step="1"
          value="${product?.sort_order ?? 0}">
      </label>

      <label>
        Photo du produit
        <input name="image" id="product-image" type="file" accept="image/*">
      </label>

      ${product?.image_url ? `
        <img class="image-preview" id="image-preview"
          src="${escapeHTML(product.image_url)}" alt="Photo actuelle">
        <p>Choisis une nouvelle photo uniquement si tu souhaites la remplacer.</p>
      ` : `<img class="image-preview" id="image-preview" hidden alt="Aperçu">`}

      <label class="check-line">
        <input name="is_active" type="checkbox"
          ${product ? (product.is_active ? "checked" : "") : "checked"}>
        Publier ce produit sur le site
      </label>

      <div class="product-actions">
        <button class="primary-btn" type="submit">Enregistrer</button>
        <button class="secondary-btn" type="button" id="cancel-form">Annuler</button>
      </div>
    </form>
  `;

  const form = document.getElementById("product-form");
  const imageInput = document.getElementById("product-image");
  const preview = document.getElementById("image-preview");

  imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showNotice("Choisis un fichier image valide.", true);
      imageInput.value = "";
      return;
    }

    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
  });

  document.getElementById("cancel-form").addEventListener("click", () => {
    document.getElementById("product-form-area").innerHTML = "";
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    await saveProduct(form, product);
  });

  area.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function saveProduct(form, oldProduct) {
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Enregistrement...";

  try {
    const values = new FormData(form);
    const name = String(values.get("name") || "").trim();

    if (!name) throw new Error("Le nom du produit est obligatoire.");

    let imageUrl = oldProduct?.image_url || null;
    const file = form.querySelector('[name="image"]').files[0];

    if (file) {
      if (!file.type.startsWith("image/")) {
        throw new Error("Le fichier sélectionné n'est pas une image.");
      }

      if (file.size > 5 * 1024 * 1024) {
        throw new Error("La photo dépasse 5 Mo. Choisis une image plus légère.");
      }

      const extension = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const filePath = `${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      imageUrl = publicData.publicUrl;
    }

    const record = {
      name,
      description: String(values.get("description") || "").trim(),
      price: values.get("price") === "" ? null : Number(values.get("price")),
      category: String(values.get("category") || "").trim(),
      usage: String(values.get("usage") || "").trim(),
      packaging: String(values.get("packaging") || "").trim(),
      whatsapp_message: String(values.get("whatsapp_message") || "").trim(),
      sort_order: Number(values.get("sort_order") || 0),
      image_url: imageUrl,
      is_active: values.get("is_active") === "on",
      updated_at: new Date().toISOString()
    };

    if (record.price !== null && (!Number.isFinite(record.price) || record.price < 0)) {
      throw new Error("Le prix doit être un nombre positif.");
    }

    if (oldProduct) {
      const { error } = await supabase
        .from("products")
        .update(record)
        .eq("id", oldProduct.id);

      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("products")
        .insert(record);

      if (error) throw error;
    }

    await loadProducts();
    showNotice(oldProduct ? "Produit modifié avec succès." : "Produit ajouté avec succès.");
  } catch (error) {
    showNotice(error.message || "Une erreur est survenue.", true);
    submitButton.disabled = false;
    submitButton.textContent = "Réessayer";
  }
}

async function toggleProduct(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;

  const { error } = await supabase
    .from("products")
    .update({
      is_active: !product.is_active,
      updated_at: new Date().toISOString()
    })
    .eq("id", id);

  if (error) {
    showNotice(error.message, true);
    return;
  }

  await loadProducts();
  showNotice("Statut du produit mis à jour.");
}

async function deleteProduct(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;

  if (!confirm(`Supprimer définitivement le produit « ${product.name} » ?`)) {
    return;
  }

  const { error } = await supabase
    .from("products")
    .delete()
    .eq("id", id);

  if (error) {
    showNotice(error.message, true);
    return;
  }

  await loadProducts();
  showNotice("Produit supprimé.");
}

document.getElementById("logout").addEventListener("click", async () => {
  await supabase.auth.signOut();
  window.location.href = "./index.html";
});

document.querySelectorAll("[data-section]").forEach(button => {
  button.addEventListener("click", async () => {
    const section = button.dataset.section;

    if (section === "products") {
      await loadProducts();
      return;
    }

    content.innerHTML = `
      <h3>${escapeHTML(button.textContent)}</h3>
      <p>Cette rubrique sera configurée dans une prochaine étape.</p>
    `;
  });
});

checkAdmin();

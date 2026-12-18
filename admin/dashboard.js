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

async function logAdminAction(action, details = {}) {
  if (!currentUser) return false;

  try {
    const { error } = await supabase.functions.invoke(
      "log-admin-action",
      { body: { action, details } }
    );

    if (error) {
      console.error("Échec du journal d'audit :", error);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Exception du journal d'audit :", error);
    return false;
  }
}


async function loadHomepagePhotoSettings() {
  content.innerHTML = `
    <h3>Photo de la page d'accueil</h3>
    <p>Choisis la photo qui apparaîtra dans la présentation de SINA SYLVOAGRO.</p>
    <p>Tu pourras régler son cadrage avant de l'enregistrer.</p>
    <p>Chargement des paramètres...</p>
  `;

  const { data, error } = await supabase
    .from("site_settings")
    .select("setting_value")
    .eq("setting_key", "homepage_photo")
    .maybeSingle();

  if (error) {
    showNotice("Impossible de charger les paramètres : " + error.message, true);
    return;
  }

  const saved = data?.setting_value || {};
  const currentUrl = typeof saved.url === "string" ? saved.url : "";
  const positionX = Number(saved.position_x ?? 50);
  const positionY = Number(saved.position_y ?? 50);
  const zoom = Number(saved.zoom ?? 1);

  content.innerHTML = `
    <h3>Photo de la page d'accueil</h3>
    <p>Sélectionne une photo depuis ton téléphone. Formats acceptés : JPG, PNG et WebP. Taille maximale : 5 Mo.</p>

    <form id="homepage-photo-form">
      <label for="homepage-photo-file">Choisir une photo</label>
      <input id="homepage-photo-file" type="file" accept="image/jpeg,image/png,image/webp">

      <div class="homepage-photo-preview-frame">
        <img id="homepage-photo-preview" alt="Aperçu de la photo d'accueil" ${currentUrl ? `src="${escapeHTML(currentUrl)}"` : "hidden"}>
        <p id="homepage-photo-empty" ${currentUrl ? "hidden" : ""}>Aucune photo enregistrée.</p>
      </div>

      <div class="crop-controls">
        <label for="homepage-photo-x">Position horizontale : <output id="homepage-photo-x-value">${positionX}%</output></label>
        <input id="homepage-photo-x" type="range" min="0" max="100" value="${positionX}">

        <label for="homepage-photo-y">Position verticale : <output id="homepage-photo-y-value">${positionY}%</output></label>
        <input id="homepage-photo-y" type="range" min="0" max="100" value="${positionY}">

        <label for="homepage-photo-zoom">Zoom : <output id="homepage-photo-zoom-value">${zoom.toFixed(2)}×</output></label>
        <input id="homepage-photo-zoom" type="range" min="1" max="3" step="0.05" value="${zoom}">
      </div>

      <button type="submit" id="homepage-photo-save">Enregistrer la photo</button>
    </form>
  `;

  const form = document.getElementById("homepage-photo-form");
  const fileInput = document.getElementById("homepage-photo-file");
  const preview = document.getElementById("homepage-photo-preview");
  const empty = document.getElementById("homepage-photo-empty");
  const cropX = document.getElementById("homepage-photo-x");
  const cropY = document.getElementById("homepage-photo-y");
  const cropZoom = document.getElementById("homepage-photo-zoom");

  function updatePreview() {
    const x = Number(cropX.value);
    const y = Number(cropY.value);
    const z = Number(cropZoom.value);

    preview.style.objectPosition = `${x}% ${y}%`;
    preview.style.transform = `scale(${z})`;

    document.getElementById("homepage-photo-x-value").textContent = `${x}%`;
    document.getElementById("homepage-photo-y-value").textContent = `${y}%`;
    document.getElementById("homepage-photo-zoom-value").textContent = `${z.toFixed(2)}×`;
  }

  [cropX, cropY, cropZoom].forEach(input => {
    input.addEventListener("input", updatePreview);
  });

  updatePreview();

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      showNotice("Format refusé. Choisis une image JPG, PNG ou WebP.", true);
      fileInput.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showNotice("La photo dépasse la limite de 5 Mo.", true);
      fileInput.value = "";
      return;
    }

    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
    empty.hidden = true;
    updatePreview();
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const saveButton = document.getElementById("homepage-photo-save");
    const file = fileInput.files[0];
    let imageUrl = currentUrl;

    saveButton.disabled = true;
    saveButton.textContent = "Enregistrement...";

    try {
      if (file) {
        const extension = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        }[file.type];

        const filePath = `homepage/${crypto.randomUUID()}.${extension}`;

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

      if (!imageUrl) {
        throw new Error("Choisis d'abord une photo.");
      }

      const settingValue = {
        url: imageUrl,
        position_x: Number(cropX.value),
        position_y: Number(cropY.value),
        zoom: Number(cropZoom.value)
      };

      const { error: saveError } = await supabase
        .from("site_settings")
        .upsert({
          setting_key: "homepage_photo",
          setting_value: settingValue,
          is_public: true,
          updated_at: new Date().toISOString()
        }, { onConflict: "setting_key" });

      if (saveError) throw saveError;

      await logAdminAction("homepage_photo_updated", {
        position_x: settingValue.position_x,
        position_y: settingValue.position_y,
        zoom: settingValue.zoom
      });

      await loadHomepagePhotoSettings();
      showNotice("Photo de la page d'accueil enregistrée avec succès.");
    } catch (error) {
      showNotice("Erreur lors de l'enregistrement : " + error.message, true);
      saveButton.disabled = false;
      saveButton.textContent = "Enregistrer la photo";
    }
  });
}

async function checkAdmin() {
  content.textContent = "Vérification de ton accès...";

  try {
    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession();

    if (sessionError || !sessionData.session) {
      throw new Error("Session absente ou invalide.");
    }

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (
      userError ||
      !userData.user ||
      userData.user.id !== sessionData.session.user.id
    ) {
      throw new Error("Identité impossible à vérifier.");
    }

    currentUser = userData.user;

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", currentUser.id)
      .maybeSingle();

    if (adminError || !admin) {
      throw new Error("Compte administrateur non autorisé.");
    }

    content.innerHTML = `
      <h3>Bienvenue dans ton administration !</h3>
      <p>Ton accès administrateur est confirmé.</p>
    `;

    await loadStatistics();

  } catch (error) {
    await supabase.auth.signOut();
    window.location.replace("./index.html");
  }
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

      <div class="image-preview-frame" id="image-preview-frame"
        ${product?.image_url ? "" : "hidden"}>
        <img class="image-preview" id="image-preview"
          src="${escapeHTML(product?.image_url || "")}" alt="Aperçu de la photo">
      </div>
      <p class="crop-help">Ajuste la partie de la photo visible sur le site.</p>

      <div class="crop-controls">
        <label>
          Position horizontale :
          <output id="crop-x-value">${product?.image_position_x ?? 50}%</output>
          <input type="range" name="image_position_x" id="crop-x"
            min="0" max="100" step="1"
            value="${product?.image_position_x ?? 50}">
        </label>
        <label>
          Position verticale :
          <output id="crop-y-value">${product?.image_position_y ?? 50}%</output>
          <input type="range" name="image_position_y" id="crop-y"
            min="0" max="100" step="1"
            value="${product?.image_position_y ?? 50}">
        </label>
        <label>
          Zoom :
          <output id="crop-zoom-value">${product?.image_zoom ?? 1}×</output>
          <input type="range" name="image_zoom" id="crop-zoom"
            min="1" max="3" step="0.05"
            value="${product?.image_zoom ?? 1}">
        </label>
      </div>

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
  const previewFrame = document.getElementById("image-preview-frame");
  const cropX = document.getElementById("crop-x");
  const cropY = document.getElementById("crop-y");
  const cropZoom = document.getElementById("crop-zoom");

  function updateCropPreview() {
    const x = Number(cropX.value);
    const y = Number(cropY.value);
    const zoom = Number(cropZoom.value);

    preview.style.objectPosition = `${x}% ${y}%`;
    preview.style.transform = `scale(${zoom})`;
    document.getElementById("crop-x-value").textContent = `${x}%`;
    document.getElementById("crop-y-value").textContent = `${y}%`;
    document.getElementById("crop-zoom-value").textContent = `${zoom.toFixed(2)}×`;
  }

  [cropX, cropY, cropZoom].forEach(input => {
    input.addEventListener("input", updateCropPreview);
  });

  updateCropPreview();

  imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showNotice("Choisis un fichier image valide.", true);
      imageInput.value = "";
      return;
    }

    preview.src = URL.createObjectURL(file);
    previewFrame.hidden = false;
    updateCropPreview();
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
      image_position_x: Number(values.get("image_position_x") ?? 50),
      image_position_y: Number(values.get("image_position_y") ?? 50),
      image_zoom: Number(values.get("image_zoom") ?? 1),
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

    const auditSaved = await logAdminAction(
      oldProduct ? "product.updated" : "product.created",
      {
        product_id: oldProduct?.id || null,
        product_name: name
      }
    );

    await loadProducts();

    const successMessage = oldProduct
      ? "Produit modifié avec succès."
      : "Produit ajouté avec succès.";

    showNotice(
      auditSaved
        ? successMessage
        : successMessage + " Attention : l'action n'a pas pu être inscrite dans le journal.",
      !auditSaved
    );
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

  const auditSaved = await logAdminAction(
    product.is_active ? "product.deactivated" : "product.activated",
    {
      product_id: product.id,
      product_name: product.name
    }
  );

  await loadProducts();
  showNotice(
    auditSaved
      ? "Statut du produit mis à jour."
      : "Statut mis à jour, mais l'action n'a pas pu être inscrite dans le journal.",
    !auditSaved
  );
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

  const auditSaved = await logAdminAction("product.deleted", {
    product_id: product.id,
    product_name: product.name
  });

  await loadProducts();
  showNotice(
    auditSaved
      ? "Produit supprimé."
      : "Produit supprimé, mais l'action n'a pas pu être inscrite dans le journal.",
    !auditSaved
  );
}


async function loadAuditHistory() {
  content.innerHTML = `
    <h3>Historique des actions</h3>
    <p>Chargement de l'historique...</p>
  `;

  const { data, error } = await supabase
    .from("audit_logs")
    .select("id, admin_id, action, details, ip_address, country, region, city, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("Erreur historique :", error);
    content.innerHTML = `
      <h3>Historique des actions</h3>
      <p class="notice error">Impossible de charger l'historique. Vérifie les autorisations et les colonnes de la table.</p>
      <button id="reload-history">Réessayer</button>
    `;
    document.getElementById("reload-history").addEventListener("click", loadAuditHistory);
    return;
  }

  const labels = {
    "product.created": "Produit créé",
    "product.updated": "Produit modifié",
    "product.activated": "Produit activé",
    "product.deactivated": "Produit désactivé",
    "product.deleted": "Produit supprimé"
  };

  const rows = (data || []).map(item => {
    const date = new Date(item.created_at).toLocaleString("fr-FR");
    const details = item.details || {};
    const location = [item.city, item.region, item.country]
      .filter(Boolean).join(", ");

    return `
      <article class="audit-item">
        <h4>${escapeHTML(labels[item.action] || item.action)}</h4>
        <p><strong>Date :</strong> ${escapeHTML(date)}</p>
        <p><strong>Produit :</strong> ${escapeHTML(details.product_name || "Non précisé")}</p>
        <p><strong>Administrateur :</strong> ${escapeHTML(item.admin_id || "Non précisé")}</p>
        <p><strong>Adresse IP :</strong> ${escapeHTML(item.ip_address || "Non disponible")}</p>
        <p><strong>Localisation :</strong> ${escapeHTML(location || "Non disponible")}</p>
        <p><strong>Appareil :</strong> ${escapeHTML(details.device_type || "Non disponible")}</p>
        <p><strong>Système :</strong> ${escapeHTML(details.operating_system || "Non disponible")}</p>
        <p><strong>Navigateur :</strong> ${escapeHTML(details.browser || "Non disponible")}</p>
      </article>
    `;
  }).join("");

  content.innerHTML = `
    <div class="audit-heading">
      <div>
        <h3>Historique des actions</h3>
        <p>${(data || []).length} action(s) affichée(s)</p>
      </div>
      <button id="reload-history">Actualiser</button>
    </div>
    ${rows || '<p>Aucune action enregistrée pour le moment.</p>'}
  `;

  document.getElementById("reload-history").addEventListener("click", loadAuditHistory);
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

    if (section === "history") {
      await loadAuditHistory();
      return;
    }

    if (section === "settings") {
      await loadHomepagePhotoSettings();
      return;
    }

    content.innerHTML = `
      <h3>${escapeHTML(button.textContent)}</h3>
      <p>Cette rubrique sera configurée dans une prochaine étape.</p>
    `;
  });
});

checkAdmin();

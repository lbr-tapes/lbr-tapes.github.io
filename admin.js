// Admin panel: log in, then add, edit and delete products.
// It talks to your Cloudflare Worker (API_URL in config.js).

const TOKEN_KEY = "adminToken";
let currentProducts = [];

function h(text) {
  return String(text == null ? "" : text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function box() { return document.getElementById("admin-app"); }

// ===== Talking to the backend =====
async function callApi(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = "Bearer " + token;
  let response;
  try {
    response = await fetch(API_URL + path, { ...options, headers });
  } catch (e) {
    throw new Error("Can not reach the server. Check your internet and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error((data && data.error) || "Something went wrong.");
    error.status = response.status;
    throw error;
  }
  return data;
}

async function adminLogin(email, password) {
  const data = await callApi("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  return data;
}
function loadProducts() { return callApi("/api/admin/products"); }
function saveProduct(id, formData) {
  return callApi(id ? "/api/admin/products/" + id : "/api/admin/products", { method: id ? "PUT" : "POST", body: formData });
}
function removeProduct(id) { return callApi("/api/admin/products/" + id, { method: "DELETE" }); }
function deleteOrder(id) { return callApi("/api/admin/orders/" + id, { method: "DELETE" }); }
function loadOrders() { return callApi("/api/admin/orders"); }
function setDelivered(id, delivered) {
  return callApi("/api/admin/orders/" + id, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ delivered }),
  });
}

// ===== Small helpers =====
// "Size: 170 CM x 6 M" lines <-> { Size: "170 CM x 6 M" }
function parseSpecs(text) {
  const specs = {};
  String(text || "").split("\n").forEach((line) => {
    const i = line.indexOf(":");
    if (i < 1) return;
    const key = line.slice(0, i).trim(), value = line.slice(i + 1).trim();
    if (key && value) specs[key] = value;
  });
  return specs;
}
function specsToText(specs) {
  return Object.entries(specs || {}).map(([k, v]) => k + ": " + v).join("\n");
}

// Makes the photo smaller (phone photos are big) and puts it on a white background
async function resizeImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fail) => {
      const image = new Image();
      image.onload = () => ok(image);
      image.onerror = () => fail(new Error("Could not read that image."));
      image.src = url;
    });
    const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Could not process the image."))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toast(message, bad) {
  const el = document.getElementById("admin-toast");
  el.textContent = message;
  el.className = "admin-toast" + (bad ? " bad" : "");
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 3500);
}

// A 401 means the login ended, so go back to the login screen
function handleError(e) {
  if (e.status === 401) {
    localStorage.removeItem(TOKEN_KEY);
    showLogin("Please log in again.");
  } else {
    toast(e.message, true);
  }
}

function setActions(loggedIn) {
  const holder = document.getElementById("admin-actions");
  holder.innerHTML = loggedIn ? '<a href="index.html">View site</a><button type="button" id="logout">Log out</button>' : "";
  if (loggedIn) {
    document.getElementById("logout").onclick = () => { localStorage.removeItem(TOKEN_KEY); showLogin(); };
  }
}

// ===== Screens =====
function showLogin(message) {
  setActions(false);
  box().innerHTML = `
    <form class="panel login" id="login-form">
      <h2>Admin login</h2>
      <label for="email">Email</label>
      <input id="email" type="email" autocomplete="username" required>
      <label for="password">Password</label>
      <input id="password" type="password" autocomplete="current-password" required>
      <button class="button" type="submit">Log in</button>
      <p class="form-message ${message ? "error" : ""}" id="login-message">${h(message || "")}</p>
    </form>`;
  document.getElementById("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = event.target.querySelector("button");
    const note = document.getElementById("login-message");
    button.disabled = true;
    note.textContent = "";
    try {
      await adminLogin(document.getElementById("email").value.trim(), document.getElementById("password").value);
      showList();
    } catch (e) {
      note.textContent = e.message;
      note.className = "form-message error";
      button.disabled = false;
    }
  });
}

function tabsHtml(active) {
  return `<div class="admin-tabs">
    <button type="button" class="${active === "products" ? "on" : ""}" id="tab-products">Products</button>
    <button type="button" class="${active === "orders" ? "on" : ""}" id="tab-orders">Orders</button>
  </div>`;
}
function wireTabs() {
  document.getElementById("tab-products").onclick = showList;
  document.getElementById("tab-orders").onclick = showOrders;
}

async function showList() {
  setActions(true);
  box().innerHTML = '<p class="state">Loading products...</p>';
  try {
    currentProducts = await loadProducts();
  } catch (e) {
    box().innerHTML = '<p class="state error">Could not load products.</p>';
    return handleError(e);
  }
  const rows = currentProducts.map((p) => `
    <div class="item">
      ${p.image_url ? `<img class="thumb" src="${h(p.image_url)}" alt="">` : '<div class="thumb">No photo</div>'}
      <div class="info">
        <strong>${h(p.name)}${p.available ? "" : '<span class="badge-hidden">Hidden</span>'}</strong>
        <span>${(p.sizes || []).length ? "From ₹" + h(p.price) + " / box · " + p.sizes.length + " sizes" : "₹" + h(p.price) + " / box · " + h(p.pieces_per_box || "") + " pcs"} · Stock: ${h(p.stock)} boxes · ${h(p.category)}</span>
      </div>
      <div class="buttons">
        <button class="button button-light" data-edit="${p.id}">Edit</button>
        <button class="button button-danger" data-del="${p.id}">Delete</button>
      </div>
    </div>`).join("");
  box().innerHTML = `
    ${tabsHtml("products")}
    <div class="list-head"><h2>Products (${currentProducts.length})</h2><button class="button" id="add-new">+ Add product</button></div>
    ${rows || '<p class="state">No products yet. Tap "+ Add product".</p>'}`;
  wireTabs();
  document.getElementById("add-new").onclick = () => showForm(null);
  box().onclick = async (event) => {
    const edit = event.target.closest("[data-edit]");
    const del = event.target.closest("[data-del]");
    if (edit) showForm(currentProducts.find((p) => p.id === Number(edit.dataset.edit)));
    if (del) {
      const product = currentProducts.find((p) => p.id === Number(del.dataset.del));
      if (!confirm('Delete "' + product.name + '"? Customers will no longer see it.')) return;
      try { await removeProduct(product.id); toast("Deleted"); showList(); } catch (e) { handleError(e); }
    }
  };
}

function formatMoney(n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); }

let orderFilter = "pending"; // pending | delivered | all

async function showOrders() {
  setActions(true);
  box().onclick = null;
  box().innerHTML = '<p class="state">Loading orders...</p>';
  let orders;
  try {
    orders = await loadOrders();
  } catch (e) {
    box().innerHTML = '<p class="state error">Could not load orders.</p>';
    return handleError(e);
  }
  const pendingCount = orders.filter((o) => !o.delivered).length;
  const deliveredCount = orders.length - pendingCount;
  const shown = orders.filter((o) => orderFilter === "all" || (orderFilter === "delivered" ? o.delivered : !o.delivered));
  const cards = shown.map((o) => {
    const lines = (o.items || []).map((i) => {
      const boxes = i.boxes || i.quantity;
      const colour = i.size ? " (" + h(i.size) + ")" : (i.color ? " (" + h(i.color) + ")" : "");
      return `<li>${h(i.name)}${colour} × ${h(boxes)} box${Number(boxes) === 1 ? "" : "es"} = ${formatMoney(i.price * boxes)}</li>`;
    }).join("");
    const when = o.created_at ? new Date(o.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";
    return `
      <div class="order ${o.delivered ? "done" : ""}">
        <div class="order-head">
          <strong>Order #${h(o.id)}</strong>
          <span>${h(when)}</span>
        </div>
        <p class="order-who"><b>${h(o.customer_name)}</b> · <a href="tel:${h(o.phone)}">${h(o.phone)}</a></p>
        <p class="order-address">${h(o.address)}, ${h(o.city)}, ${h(o.state)} - ${h(o.pincode)}</p>
        <ul class="order-items">${lines}</ul>
        <div class="order-foot">
          <strong>Total ${formatMoney(o.total_amount)}</strong>
          <span class="order-buttons">
            <button class="button ${o.delivered ? "button-light" : ""}" data-deliver="${o.id}" data-state="${o.delivered ? "1" : "0"}">${o.delivered ? "✓ Delivered (undo)" : "Mark delivered"}</button>
            <button class="button button-danger" data-delete="${o.id}">Delete</button>
          </span>
        </div>
      </div>`;
  }).join("");
  const empty = { pending: "No orders waiting for delivery.", delivered: "No delivered orders yet.", all: "No orders yet." }[orderFilter];
  const tab = (key, text) => `<button type="button" class="${orderFilter === key ? "on" : ""}" data-filter="${key}">${text}</button>`;
  box().innerHTML = `
    ${tabsHtml("orders")}
    <div class="admin-tabs order-filter">
      ${tab("pending", "To deliver (" + pendingCount + ")")}
      ${tab("delivered", "Delivered (" + deliveredCount + ")")}
      ${tab("all", "All (" + orders.length + ")")}
    </div>
    ${cards || `<p class="state">${empty}</p>`}`;
  wireTabs();
  box().onclick = async (event) => {
    const filter = event.target.closest("[data-filter]");
    if (filter) { orderFilter = filter.dataset.filter; return showOrders(); }
    const del = event.target.closest("[data-delete]");
    if (del) {
      if (!confirm("Delete order #" + del.dataset.delete + "? This cannot be undone.")) return;
      del.disabled = true;
      try { await deleteOrder(Number(del.dataset.delete)); toast("Order deleted"); showOrders(); }
      catch (e) { del.disabled = false; handleError(e); }
      return;
    }
    const button = event.target.closest("[data-deliver]");
    if (!button) return;
    button.disabled = true;
    try {
      const nowDelivered = button.dataset.state !== "1";
      await setDelivered(Number(button.dataset.deliver), nowDelivered);
      toast(nowDelivered ? "Moved to Delivered" : "Moved back to To deliver");
      showOrders();
    } catch (e) { button.disabled = false; handleError(e); }
  };
}

const SECTIONS = [
  ["pvc", "PVC tape"],
  ["double-sided", "Double-sided tape"],
  ["transparent-brown", "Transparent & brown tape"],
];

function showForm(product) {
  const p = product || { name: "", category: "", description: "", box_price: "", pieces_per_box: 30, stock: 0, sizes: [], image_url: "", specifications: {}, available: true };
  const boxPrice = p.price == null ? "" : p.price;
  box().onclick = null;
  box().innerHTML = `
    <form class="panel admin-form" id="product-form">
      <h2>${product ? "Edit product" : "Add product"}</h2>
      <label for="f-name">Name</label>
      <input id="f-name" value="${h(p.name)}" maxlength="150" required>
      <label for="f-category">Section</label>
      <select id="f-category" required>
        <option value="">Choose a section</option>
        ${SECTIONS.map(([v, t]) => `<option value="${v}" ${p.category === v ? "selected" : ""}>${t}</option>`).join("")}
      </select>
      <div id="fixed-fields">
        <div class="row">
          <div><label for="f-price">Box price (₹)</label><input id="f-price" type="number" min="0" step="0.01" inputmode="decimal" value="${h(boxPrice)}" required></div>
          <div><label for="f-pieces">Pieces in a box</label><input id="f-pieces" type="number" min="1" step="1" inputmode="numeric" value="${h(p.pieces_per_box || 30)}" required></div>
        </div>
        <label for="f-stock">Stock (boxes)</label>
        <input id="f-stock" type="number" min="0" step="1" inputmode="numeric" value="${h(p.stock)}" required>
      </div>
      <div class="sizes-box">
        <label>Sizes (optional)</label>
        <p class="hint">If this tape comes in several sizes, add each size here. Each size has its own box price and stock, and the price, pieces and stock above are not used.</p>
        <div id="size-rows"></div>
        <button class="button button-light" type="button" id="add-size">+ Add size</button>
      </div>
      <label for="f-description">Description</label>
      <textarea id="f-description">${h(p.description)}</textarea>
      <label for="f-specs">Details</label>
      <textarea id="f-specs" placeholder="Size: 170 CM x 6 M">${h(specsToText(p.specifications))}</textarea>
      <p class="hint">One per line, like <b>Size: 170 CM x 6 M</b></p>
      <label for="f-image">Photo</label>
      <input id="f-image" type="file" accept="image/*">
      <img class="preview" id="preview" alt="" ${p.image_url ? `src="${h(p.image_url)}"` : "hidden"}>
      <label class="check"><input id="f-available" type="checkbox" ${p.available ? "checked" : ""}> Show this product on the website</label>
      <div class="actions">
        <button class="button" type="submit">Save</button>
        <button class="button button-light" type="button" id="cancel">Cancel</button>
      </div>
      <p class="form-message error" id="form-note"></p>
    </form>`;
  document.getElementById("cancel").onclick = showList;
  const rowsBox = document.getElementById("size-rows");
  const fixed = document.getElementById("fixed-fields");
  function syncSizes() {
    const has = rowsBox.children.length > 0;
    fixed.hidden = has;
    fixed.querySelectorAll("input").forEach((i) => { i.disabled = has; });
    rowsBox.querySelectorAll(".size-row").forEach((r) => {
      const rolls = parseInt(r.querySelector(".s-rolls").value, 10), stacks = parseInt(r.querySelector(".s-stacks").value, 10);
      r.querySelector(".s-total").textContent = rolls >= 1 && stacks >= 1 ? "= " + rolls * stacks + " rolls per box" : "";
    });
  }
  function addSizeRow(o) {
    o = o || { label: "", rolls_per_stack: "", stacks_per_box: 12, price: "", stock: 0 };
    const row = document.createElement("div");
    row.className = "size-row";
    row.innerHTML = `
      <label>Size name</label>
      <input class="s-label" maxlength="40" placeholder="e.g. 2 inch" value="${h(o.label)}">
      <div class="row">
        <div><label>Rolls in a stack</label><input class="s-rolls" type="number" min="1" step="1" inputmode="numeric" value="${h(o.rolls_per_stack)}"></div>
        <div><label>Stacks in a box</label><input class="s-stacks" type="number" min="1" step="1" inputmode="numeric" value="${h(o.stacks_per_box)}"></div>
      </div>
      <p class="hint s-total"></p>
      <div class="row">
        <div><label>Box price (₹)</label><input class="s-price" type="number" min="0" step="0.01" inputmode="decimal" value="${h(o.price)}"></div>
        <div><label>Stock (boxes)</label><input class="s-stock" type="number" min="0" step="1" inputmode="numeric" value="${h(o.stock)}"></div>
      </div>
      <button class="button button-danger s-remove" type="button">Remove this size</button>`;
    rowsBox.appendChild(row);
    syncSizes();
  }
  (p.sizes || []).forEach(addSizeRow);
  document.getElementById("add-size").onclick = () => addSizeRow();
  rowsBox.addEventListener("input", syncSizes);
  rowsBox.addEventListener("click", (event) => {
    const remove = event.target.closest(".s-remove");
    if (remove) { remove.closest(".size-row").remove(); syncSizes(); }
  });
  syncSizes();
  document.getElementById("f-image").addEventListener("change", (event) => {
    const file = event.target.files[0];
    const preview = document.getElementById("preview");
    if (file) { preview.src = URL.createObjectURL(file); preview.hidden = false; }
  });
  document.getElementById("product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const note = document.getElementById("form-note");
    const button = event.target.querySelector('button[type="submit"]');
    const sizeRows = [...rowsBox.querySelectorAll(".size-row")];
    let sizes = [];
    let price = 0, pieces = 0, stock = 0;
    if (sizeRows.length) {
      for (const r of sizeRows) {
        const o = {
          label: r.querySelector(".s-label").value.trim(),
          rolls_per_stack: parseInt(r.querySelector(".s-rolls").value, 10),
          stacks_per_box: parseInt(r.querySelector(".s-stacks").value, 10),
          price: Number(r.querySelector(".s-price").value),
          stock: parseInt(r.querySelector(".s-stock").value, 10),
        };
        if (!o.label) { note.textContent = "Every size needs a name."; return; }
        if (!(o.rolls_per_stack >= 1) || !(o.stacks_per_box >= 1)) { note.textContent = "Size " + o.label + ": rolls in a stack and stacks in a box must be 1 or more."; return; }
        if (r.querySelector(".s-price").value === "" || !(o.price >= 0)) { note.textContent = "Size " + o.label + ": enter the box price."; return; }
        if (!(o.stock >= 0)) { note.textContent = "Size " + o.label + ": stock must be 0 or more."; return; }
        sizes.push(o);
      }
    } else {
      price = Number(document.getElementById("f-price").value);
      pieces = parseInt(document.getElementById("f-pieces").value, 10);
      stock = parseInt(document.getElementById("f-stock").value, 10);
      if (!(price >= 0)) { note.textContent = "Box price must be a number."; return; }
      if (!(pieces >= 1)) { note.textContent = "Pieces in a box must be 1 or more."; return; }
      if (!(stock >= 0)) { note.textContent = "Stock must be 0 or more."; return; }
    }
    note.textContent = "";
    button.disabled = true;
    button.textContent = "Saving...";
    try {
      const form = new FormData();
      form.append("name", document.getElementById("f-name").value.trim());
      form.append("category", document.getElementById("f-category").value);
      form.append("description", document.getElementById("f-description").value.trim());
      form.append("sizes", JSON.stringify(sizes));
      if (!sizes.length) {
        form.append("box_price", String(price));
        form.append("price", String(price)); // also sent so an older Worker still saves the price
        form.append("pieces_per_box", String(pieces));
        form.append("stock", String(stock));
      }
      form.append("available", String(document.getElementById("f-available").checked));
      form.append("specifications", JSON.stringify(parseSpecs(document.getElementById("f-specs").value)));
      const file = document.getElementById("f-image").files[0];
      if (file) form.append("image", await resizeImage(file), "photo.jpg");
      await saveProduct(product ? product.id : null, form);
      toast("Saved");
      showList();
    } catch (e) {
      button.disabled = false;
      button.textContent = "Save";
      if (e.status === 401) return handleError(e);
      note.textContent = e.message;
    }
  });
  window.scrollTo(0, 0);
}

document.addEventListener("DOMContentLoaded", () => {
  if (!API_URL) {
    box().innerHTML = '<p class="state error">The backend address is missing. Put your Worker address in config.js (API_URL).</p>';
    return;
  }
  if (localStorage.getItem(TOKEN_KEY)) showList(); else showLogin();
});

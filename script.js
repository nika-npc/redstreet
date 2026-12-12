
const productsGrid = document.getElementById("productGrid");

let products = [];

function loadSavedCart() {
    try {
        const saved = JSON.parse(localStorage.getItem("redstreetCart") || "[]");

        if (!Array.isArray(saved)) return [];

        return saved.filter(item => item && item.productId).map(item => ({
            ...item,
            price: Number(item.price) || 0,
            quantity: Math.max(1, Number(item.quantity) || 1),
            stock: Math.max(1, Number(item.stock) || 99)
        }));
    } catch {
        return [];
    }
}

let cart = loadSavedCart();

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;",
        '"': "&quot;", "'": "&#39;"
    })[char]);
}

function formatPrice(value) {
    return "₹" + Number(value || 0).toLocaleString("en-IN");
}

function saveCart() {
    localStorage.setItem("redstreetCart", JSON.stringify(cart));
    updateCart();
}

// LOAD PRODUCTS
async function loadProducts() {
    if (!productsGrid) return;

    productsGrid.innerHTML = "<p>Loading REDSTREET collection...</p>";

    try {
        const { data, error } = await supabaseClient
            .from("products")
            .select("*")
            .eq("is_active", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        products = data || [];

        if (!products.length) {
            productsGrid.innerHTML = "<p>No products available yet.</p>";
            return;
        }

        productsGrid.innerHTML = products.map((product, index) => {
            const images = Array.isArray(product.image_urls)
                ? product.image_urls : [];

            return `
                <article class="product-card"
                    data-product-index="${index}"
                    tabindex="0" role="button">

                    <div class="product-card-image">
                        ${images[0]
                            ? `<img src="${escapeHTML(images[0])}" alt="${escapeHTML(product.name)}">`
                            : "<p>No image available</p>"}
                    </div>

                    <h2>${escapeHTML(product.name)}</h2>
                    <p>${formatPrice(product.price)}</p>
                    <span>VIEW PRODUCT →</span>
                </article>
            `;
        }).join("");

    } catch (error) {
        console.error("REDSTREET error:", error);
        productsGrid.innerHTML = "<p>Unable to load products.</p>";
    }
}

// PRODUCT DETAILS
function openProduct(index) {
    const product = products[index];
    if (!product) return;

    const images = Array.isArray(product.image_urls)
        ? product.image_urls : [];

    const sizes = Array.isArray(product.sizes)
        ? product.sizes : [];

    const modal = document.createElement("div");
    modal.className = "product-modal";
    modal.id = "productModal";

    modal.innerHTML = `
        <div class="product-modal-content">
            <button class="close-modal" aria-label="Close">&times;</button>

            <div class="product-detail-layout">
                <div class="product-gallery">
                    ${images.length
                        ? `<img class="main-product-image" id="mainProductImage"
                            src="${escapeHTML(images[0])}" alt="${escapeHTML(product.name)}">`
                        : "<p>No product image available</p>"}

                    <div class="product-thumbnails">
                        ${images.map((url, i) => `
                            <img src="${escapeHTML(url)}"
                                class="${i === 0 ? "active" : ""}"
                                data-image-index="${i}" alt="Product photo ${i + 1}">
                        `).join("")}
                    </div>
                </div>

                <div class="product-detail-info">
                    <p class="product-brand">REDSTREET ORIGINALS</p>
                    <h1>${escapeHTML(product.name)}</h1>
                    <h2>${formatPrice(product.price)}</h2>
                    <p class="original-price">${formatPrice(product.original_price)}</p>
                    <p>${escapeHTML(product.description)}</p>

                    <h3>SELECT SIZE</h3>

                    <div class="size-options">
                        ${sizes.map(size => `
                            <button class="size-option" data-size="${escapeHTML(size)}">
                                ${escapeHTML(size)}
                            </button>
                        `).join("")}
                    </div>

                    <p>Stock: ${Number(product.stock) || 0}</p>

                    <button class="add-to-cart" id="addToCartButton"
                        ${Number(product.stock) <= 0 ? "disabled" : ""}>
                        ${Number(product.stock) <= 0 ? "SOLD OUT" : "ADD TO CART"}
                    </button>

                    <p class="cart-message" id="cartMessage"></p>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    document.body.style.overflow = "hidden";

    let selectedSize = null;

    modal.querySelector(".close-modal").addEventListener("click", closeProduct);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeProduct();
    });

    modal.querySelectorAll(".product-thumbnails img").forEach(thumbnail => {
        thumbnail.addEventListener("click", () => {
            const imageIndex = Number(thumbnail.dataset.imageIndex);
            modal.querySelector("#mainProductImage").src = images[imageIndex];

            modal.querySelectorAll(".product-thumbnails img")
                .forEach(img => img.classList.remove("active"));

            thumbnail.classList.add("active");
        });
    });

    modal.querySelectorAll(".size-option").forEach(button => {
        button.addEventListener("click", () => {
            modal.querySelectorAll(".size-option")
                .forEach(btn => btn.classList.remove("selected"));

            button.classList.add("selected");
            selectedSize = button.dataset.size;
        });
    });

    modal.querySelector("#addToCartButton").addEventListener("click", () => {
        const message = modal.querySelector("#cartMessage");

        if (sizes.length > 0 && !selectedSize) {
            message.textContent = "Please select a size first.";
            return;
        }

        const availableStock = Number(product.stock) || 0;

        const existingItem = cart.find(item =>
            item.productId === product.id &&
            item.size === (selectedSize || "Standard")
        );

        if (existingItem) {
            if (existingItem.quantity >= availableStock) {
                message.textContent = "Maximum available stock reached.";
                return;
            }
            existingItem.quantity++;
        } else {
            if (availableStock <= 0) {
                message.textContent = "This product is sold out.";
                return;
            }

            cart.push({
                productId: product.id,
                name: product.name,
                price: Number(product.price) || 0,
                size: selectedSize || "Standard",
                image: images[0] || "",
                quantity: 1,
                stock: availableStock
            });
        }

        saveCart();
        message.textContent = "ADDED TO YOUR BAG ✓";
    });
}

function closeProduct() {
    document.getElementById("productModal")?.remove();
    document.body.style.overflow = "";
}

// PRODUCT CARD EVENTS
productsGrid?.addEventListener("click", event => {
    const card = event.target.closest(".product-card");
    if (card) openProduct(Number(card.dataset.productIndex));
});

productsGrid?.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;

    const card = event.target.closest(".product-card");
    if (!card) return;

    event.preventDefault();
    openProduct(Number(card.dataset.productIndex));
});

// CART DISPLAY
function updateCart() {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);

    const countElement = document.getElementById("cartCount");
    if (countElement) countElement.textContent = count;

    const cartItems = document.getElementById("cartItems");
    const cartTotal = document.getElementById("cartTotal");

    if (!cartItems || !cartTotal) return;

    if (!cart.length) {
        cartItems.innerHTML = "<p class='empty-cart'>YOUR BAG IS EMPTY.</p>";
        cartTotal.textContent = "₹0";
        return;
    }

    cartItems.innerHTML = cart.map((item, index) => `
        <div class="cart-item">
            <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}">

            <div class="cart-item-info">
                <h3>${escapeHTML(item.name)}</h3>
                <p>Size: ${escapeHTML(item.size)}</p>
                <strong>${formatPrice(item.price)}</strong>

                <div class="quantity-controls">
                    <button data-action="decrease" data-index="${index}">−</button>
                    <span>${item.quantity}</span>
                    <button data-action="increase" data-index="${index}">+</button>
                    <button class="remove-item" data-action="remove"
                        data-index="${index}">REMOVE</button>
                </div>
            </div>
        </div>
    `).join("");

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    );

    cartTotal.textContent = formatPrice(total);
}

// CART QUANTITY BUTTONS
document.getElementById("cartItems")?.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const index = Number(button.dataset.index);
    const item = cart[index];
    if (!item) return;

    if (button.dataset.action === "increase") {
        if (item.quantity < item.stock) item.quantity++;
    }

    if (button.dataset.action === "decrease") {
        item.quantity--;
        if (item.quantity <= 0) cart.splice(index, 1);
    }

    if (button.dataset.action === "remove") {
        cart.splice(index, 1);
    }

    saveCart();
});

// OPEN AND CLOSE CART
const cartOverlay = document.getElementById("cartOverlay");

document.getElementById("cartButton")?.addEventListener("click", () => {
    updateCart();
    cartOverlay?.classList.add("active");
    document.body.style.overflow = "hidden";
});

document.getElementById("closeCart")?.addEventListener("click", closeCart);

cartOverlay?.addEventListener("click", event => {
    if (event.target === cartOverlay) closeCart();
});

function closeCart() {
    cartOverlay?.classList.remove("active");
    document.body.style.overflow = "";
}

// SUPABASE ORDER CHECKOUT
document.getElementById("checkoutButton")?.addEventListener("click", () => {
    if (!cart.length) {
        alert("Your bag is empty!");
        return;
    }

    closeCart();

    document.getElementById("checkoutModal")?.remove();

    const checkout = document.createElement("div");
    checkout.className = "product-modal";
    checkout.id = "checkoutModal";

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    );

    checkout.innerHTML = `
        <div class="product-modal-content checkout-content">
            <button class="close-modal" id="closeCheckout" aria-label="Close">&times;</button>

            <p class="product-brand">REDSTREET CHECKOUT</p>
            <h1>YOUR DETAILS.</h1>

            <form id="checkoutForm">
                <label>FULL NAME</label>
                <input name="customerName" required maxlength="100" placeholder="Your name">

                <label>PHONE NUMBER</label>
                <input name="phone" required type="tel"
                    pattern="[0-9]{10}" maxlength="10" placeholder="10-digit mobile number">

                <label>DELIVERY ADDRESS</label>
                <textarea name="address" required maxlength="300"
                    placeholder="House no., street, area"></textarea>

                <label>CITY</label>
                <input name="city" required maxlength="80" placeholder="City">

                <label>STATE</label>
                <input name="state" required maxlength="80" placeholder="State">

                <label>PINCODE</label>
                <input name="pincode" required pattern="[0-9]{6}"
                    maxlength="6" placeholder="6-digit pincode">

                <h2>ORDER SUMMARY</h2>

                <div class="checkout-summary">
                    ${cart.map(item => `
                        <p>${escapeHTML(item.name)} × ${item.quantity}
                        | Size: ${escapeHTML(item.size)}
                        | ${formatPrice(item.price * item.quantity)}</p>
                    `).join("")}
                </div>

                <h2>TOTAL: ${formatPrice(total)}</h2>

                <button class="add-to-cart" id="placeOrderButton" type="submit">
                    PLACE ORDER →
                </button>

                <p id="checkoutMessage" role="status"></p>
            </form>
        </div>
    `;

    document.body.appendChild(checkout);
    document.body.style.overflow = "hidden";

    function closeCheckout() {
        checkout.remove();
        document.body.style.overflow = "";
    }

    checkout.querySelector("#closeCheckout")
        .addEventListener("click", closeCheckout);

    checkout.addEventListener("click", event => {
        if (event.target === checkout) closeCheckout();
    });

    checkout.querySelector("#checkoutForm").addEventListener("submit", async event => {
        event.preventDefault();

        if (!cart.length) {
            alert("Your bag is empty!");
            closeCheckout();
            return;
        }

        const form = new FormData(event.target);

        const customerName = String(form.get("customerName") || "").trim();
        const phone = String(form.get("phone") || "").trim();
        const address = String(form.get("address") || "").trim();
        const city = String(form.get("city") || "").trim();
        const state = String(form.get("state") || "").trim();
        const pincode = String(form.get("pincode") || "").trim();

        const button = checkout.querySelector("#placeOrderButton");
        const messageElement = checkout.querySelector("#checkoutMessage");

        button.disabled = true;
        button.textContent = "PLACING ORDER...";
        messageElement.textContent = "Saving your order securely...";

        // Prepare the exact fields expected by the REDSTREET Edge Function.
        const orderPayload = {
            customer_name: customerName,
            phone,
            address,
            city,
            state,
            pincode,
            items: cart.map(item => ({
                product_id: item.productId,
                name: item.name,
                price: item.price,
                quantity: item.quantity,
                size: item.size
            }))
        };

        try {
            const { data, error } = await supabaseClient.functions.invoke(
                "redstreet-orders",
                {
                    body: orderPayload
                }
            );

            if (error) {
                throw new Error(error.message || "Could not connect to the order service.");
            }

            if (!data || data.success !== true) {
                throw new Error(data?.error || "Your order could not be saved.");
            }

            const orderNumber = data.order_number || "Confirmed";
            const savedTotal = Number(data.total ?? total);

            const whatsappMessage = `
NEW REDSTREET ORDER

Order Number: ${orderNumber}

CUSTOMER
Name: ${customerName}
Phone: ${phone}

DELIVERY ADDRESS
${address}
${city}, ${state}
PIN: ${pincode}

ORDER ITEMS
${cart.map(item =>
    `${item.name} | Size: ${item.size} | Qty: ${item.quantity} | ${formatPrice(item.price * item.quantity)}`
).join("\n")}

TOTAL: ${formatPrice(savedTotal)}

My order has been submitted through the REDSTREET website.
Please confirm the order.
            `.trim();

            const whatsappURL =
                "https://wa.me/919392569960?text=" +
                encodeURIComponent(whatsappMessage);

            // Clear the cart only after the backend confirms success.
            cart = [];
            saveCart();

            checkout.querySelector(".checkout-content").innerHTML = `
                <p class="product-brand">REDSTREET</p>
                <h1>ORDER RECEIVED ✓</h1>
                <p>Your order has been saved successfully.</p>
                <h2>ORDER: ${escapeHTML(orderNumber)}</h2>
                <h2>TOTAL: ${formatPrice(savedTotal)}</h2>
                <p>Thank you for shopping with REDSTREET.</p>
                <button class="add-to-cart" id="whatsappConfirmation">
                    CONTINUE TO WHATSAPP →
                </button>
                <button class="add-to-cart" id="finishCheckout">
                    BACK TO SHOP
                </button>
            `;

            checkout.querySelector("#whatsappConfirmation")
                .addEventListener("click", () => {
                    window.open(whatsappURL, "_blank", "noopener");
                });

            checkout.querySelector("#finishCheckout")
                .addEventListener("click", closeCheckout);

        } catch (error) {
            console.error("REDSTREET checkout error:", error);

            messageElement.textContent =
                "ORDER FAILED: " + (error.message || "Please try again.");

            button.disabled = false;
            button.textContent = "TRY AGAIN";
        }
    });
});

// INITIALIZE
updateCart();
loadProducts();

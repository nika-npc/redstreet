
const productsGrid = document.getElementById("productGrid");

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

        if (!data || data.length === 0) {
            productsGrid.innerHTML =
                "<p>No products available yet.</p>";
            return;
        }

        productsGrid.innerHTML = data.map(product => {
            const images = Array.isArray(product.image_urls)
                ? product.image_urls
                : [];

            const sizes = Array.isArray(product.sizes)
                ? product.sizes
                : [];

            const imageGallery = images.map(url => `
                <img
                    src="${url}"
                    alt="${product.name}"
                    style="width:100px;height:120px;object-fit:cover;border-radius:6px;"
                >
            `).join("");

            return `
                <article style="padding:16px;margin:12px 0;background:#181818;color:white;border-radius:10px;">

                    <div style="display:flex;gap:8px;overflow-x:auto;">
                        ${imageGallery || "No images available"}
                    </div>

                    <h2>${product.name}</h2>

                    <p>${product.description || ""}</p>

                    <h3>₹${product.price}</h3>

                    <p style="text-decoration:line-through;color:gray;">
                        ₹${product.original_price}
                    </p>

                    <p>Sizes: ${sizes.join(", ")}</p>

                    <p>Stock: ${product.stock}</p>

                </article>
            `;
        }).join("");

    } catch (error) {
        console.error("REDSTREET error:", error);

        productsGrid.innerHTML =
            "<p>Unable to load products. Check the browser console.</p>";
    }
}

loadProducts();

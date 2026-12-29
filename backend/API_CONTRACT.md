# Contrat UI/API AURA

Préfixe `/api/v1`, JSON camelCase, UUID, EUR en centimes. Erreurs `{statusCode,code,message}`.

- `GET /products` → `{items,total,page,limit,totalPages}`. Filtres `search,category,material,minPrice,maxPrice,sort,page,limit`; prix en centimes, tri `recent,price-asc,price-desc`.
- Produit : `{id,slug,name,description,material,isActive,category,images,variants,priceCents}`. Image `{id,url,altText,sortOrder}`. Variante `{id,sku,size,finish,priceCents,stockOnHand,stockReserved,availableStock,isActive}`.
- `GET /categories` → tableau `{id,slug,name,isActive}`.
- `POST /auth/register` `{email,password,firstName,lastName}`, `POST /auth/login` `{email,password}`, `POST /auth/refresh` avec cookie → `{accessToken,user}`. Utilisateur `{id,email,firstName,lastName,role}`. Refresh/logout exigent `Origin` autorisée.
- `GET /me/addresses`, `POST /me/addresses`, `PATCH /me/addresses/:id`. Champs `{firstName,lastName,line1,line2?,postalCode,city,countryCode:'FR',phone?,isDefault?}`.
- `GET /cart` → `{id,items,subtotalCents,shippingCents,taxCents,totalCents}`. Ligne `{id,variantId,quantity,variant:{...variante,product:{id,slug,name,images}}}`.
- `POST /cart/items` `{variantId,quantity}` ajoute. `PATCH /cart/items/:id` `{quantity}` remplace. `DELETE /cart/items/:id` supprime. `POST /cart/merge` `{items:[{variantId,quantity}]}` fusionne en plafonnant et retourne le panier avec `adjustments`.
- `POST /checkout/sessions` `{addressId,idempotencyKey}` → `{orderId,url}`. Pas de simulation de paiement dans l'API applicative ; Stripe test doit être configuré.
- `GET /orders` → tableau, `GET /orders/:id` → `{id,orderNumber,status,subtotalCents,shippingCents,taxCents,totalCents,currency,addressSnapshot,createdAt,items,payment,statusHistory}`. Ligne snapshot `{id,variantId,skuSnapshot,productNameSnapshot,quantity,unitPriceCents,totalCents}`.
- Admin : `GET/POST /admin/categories`, `PATCH /admin/categories/:id`; `GET/POST /admin/products`, `PATCH /admin/products/:id`; `POST /admin/products/:id/variants`, `PATCH /admin/products/:id/variants/:variantId`; `PATCH /admin/inventory/:variantId` `{stockOnHand,reason}`.
- Création produit `{name,slug,categoryId,description,material,isActive?,images:[{url,altText}],variants:[{sku,size?,finish?,priceCents,stockOnHand,isActive?}]}`. Modification produit sans `variants`, variantes modifiées séparément.
- `GET /admin/orders` tableau; `GET /admin/orders/:id`; `PATCH /admin/orders/:id/status` `{status}`.
- `POST /webhooks/stripe` : corps brut signé Stripe. `GET /health`. Swagger `/api/docs`.

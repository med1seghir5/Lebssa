-- Renommage de la marque Lebssa en Lebassti dans les données catalogue existantes.
UPDATE "products"
SET
  "name" = replace("name", 'Lebssa', 'Lebassti'),
  "slug" = replace("slug", 'lebssa', 'lebassti'),
  "description" = replace(replace("description", 'Lebssa', 'Lebassti'), 'LEBSSA', 'LEBASSTI')
WHERE
  "name" LIKE '%Lebssa%'
  OR "slug" LIKE '%lebssa%'
  OR "description" LIKE '%Lebssa%'
  OR "description" LIKE '%LEBSSA%';

UPDATE "product_variants"
SET "sku" = replace("sku", 'LEBSSA', 'LEBASSTI')
WHERE "sku" LIKE '%LEBSSA%';

UPDATE "order_items"
SET
  "productName" = replace("productName", 'Lebssa', 'Lebassti'),
  "productSlug" = replace("productSlug", 'lebssa', 'lebassti')
WHERE
  "productName" LIKE '%Lebssa%'
  OR "productSlug" LIKE '%lebssa%';

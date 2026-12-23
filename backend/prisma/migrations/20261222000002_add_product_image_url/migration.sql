-- AlterTable: Add image_url to products
ALTER TABLE `products`
    ADD COLUMN `image_url` VARCHAR(500) NULL AFTER `stock_quantity`;

-- Populate default product photos for existing seeded demo products
UPDATE `products` SET `image_url` = '/products/nuoc-001.jpg' WHERE `sku` = 'NUOC-001' AND `image_url` IS NULL;
UPDATE `products` SET `image_url` = '/products/nuoc-002.jpg' WHERE `sku` = 'NUOC-002' AND `image_url` IS NULL;
UPDATE `products` SET `image_url` = '/products/nuoc-003.jpg' WHERE `sku` = 'NUOC-003' AND `image_url` IS NULL;
UPDATE `products` SET `image_url` = '/products/tpk-001.jpg' WHERE `sku` = 'TPK-001' AND `image_url` IS NULL;
UPDATE `products` SET `image_url` = '/products/tpk-002.jpg' WHERE `sku` = 'TPK-002' AND `image_url` IS NULL;
UPDATE `products` SET `image_url` = '/products/banh-001.jpg' WHERE `sku` = 'BANH-001' AND `image_url` IS NULL;
UPDATE `products` SET `image_url` = '/products/banh-002.jpg' WHERE `sku` = 'BANH-002' AND `image_url` IS NULL;
UPDATE `products` SET `image_url` = '/products/sua-001.jpg' WHERE `sku` = 'SUA-001' AND `image_url` IS NULL;
UPDATE `products` SET `image_url` = '/products/hmp-001.jpg' WHERE `sku` = 'HMP-001' AND `image_url` IS NULL;
UPDATE `products` SET `image_url` = '/products/old-001.jpg' WHERE `sku` = 'OLD-001' AND `image_url` IS NULL;

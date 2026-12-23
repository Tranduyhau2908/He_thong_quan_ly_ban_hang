-- AlterTable: Add monthly_kpi_target to users for Sales KPI reporting
ALTER TABLE `users`
    ADD COLUMN `monthly_kpi_target` DECIMAL(14, 2) NOT NULL DEFAULT 0.00 AFTER `is_active`,
    ADD CONSTRAINT `chk_users_monthly_kpi_target` CHECK (`monthly_kpi_target` >= 0);

-- CreateTable: promotions
CREATE TABLE `promotions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `discount_type` ENUM('PERCENT', 'FIXED') NOT NULL,
    `discount_value` DECIMAL(12, 2) NOT NULL,
    `min_order_amount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `max_discount_amount` DECIMAL(14, 2) NULL,
    `start_date` DATETIME(3) NOT NULL,
    `end_date` DATETIME(3) NOT NULL,
    `usage_limit` INTEGER NULL,
    `used_count` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `promotions_code_key`(`code`),
    INDEX `promotions_is_active_idx`(`is_active`),
    INDEX `promotions_start_date_end_date_idx`(`start_date`, `end_date`),
    PRIMARY KEY (`id`),
    CONSTRAINT `chk_promotions_discount_value` CHECK (`discount_value` > 0),
    CONSTRAINT `chk_promotions_min_order_amount` CHECK (`min_order_amount` >= 0),
    CONSTRAINT `chk_promotions_used_count` CHECK (`used_count` >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable: Add subtotal, discount and promotion fields to orders
ALTER TABLE `orders`
    ADD COLUMN `subtotal_amount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00 AFTER `status`,
    ADD COLUMN `discount_amount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00 AFTER `subtotal_amount`,
    ADD COLUMN `promotion_id` INTEGER NULL AFTER `total_amount`,
    ADD COLUMN `promotion_code` VARCHAR(30) NULL AFTER `promotion_id`,
    ADD INDEX `orders_promotion_id_idx`(`promotion_id`),
    ADD CONSTRAINT `chk_orders_discount_amount` CHECK (`discount_amount` >= 0),
    ADD CONSTRAINT `orders_promotion_id_fkey` FOREIGN KEY (`promotion_id`) REFERENCES `promotions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill existing orders subtotal_amount
UPDATE `orders` SET `subtotal_amount` = `total_amount` WHERE `subtotal_amount` = 0;

-- Seed default KPI targets for demo users
UPDATE `users` SET `monthly_kpi_target` = 10000000 WHERE `username` = 'admin' AND `monthly_kpi_target` = 0;
UPDATE `users` SET `monthly_kpi_target` = 5000000 WHERE `username` = 'staff1' AND `monthly_kpi_target` = 0;
UPDATE `users` SET `monthly_kpi_target` = 3000000 WHERE `username` = 'staff2' AND `monthly_kpi_target` = 0;

-- Seed sample active promotions for immediate demo
INSERT INTO `promotions` (`code`, `name`, `discount_type`, `discount_value`, `min_order_amount`, `max_discount_amount`, `start_date`, `end_date`, `usage_limit`, `used_count`, `is_active`)
VALUES
  ('GIAM10', 'Giảm 10% đơn từ 100.000đ (tối đa 50.000đ)', 'PERCENT', 10.00, 100000.00, 50000.00, '2026-01-01 00:00:00', '2027-12-31 23:59:59', NULL, 0, true),
  ('GIAM20K', 'Giảm trực tiếp 20.000đ cho đơn từ 150.000đ', 'FIXED', 20000.00, 150000.00, NULL, '2026-01-01 00:00:00', '2027-12-31 23:59:59', 100, 0, true),
  ('VIP15', 'Ưu đãi khách quen giảm 15% (tối đa 100.000đ)', 'PERCENT', 15.00, 200000.00, 100000.00, '2026-01-01 00:00:00', '2027-12-31 23:59:59', 50, 0, true);

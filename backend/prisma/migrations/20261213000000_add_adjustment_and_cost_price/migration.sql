-- AlterTable: Add ADJUSTMENT to stock_transactions.transaction_type
ALTER TABLE `stock_transactions`
    MODIFY COLUMN `transaction_type` ENUM('IMPORT', 'SALE', 'CANCEL_RETURN', 'ADJUSTMENT') NOT NULL;

-- AlterTable: Add cost_price snapshot to order_details for gross profit reporting
ALTER TABLE `order_details`
    ADD COLUMN `cost_price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 AFTER `quantity`,
    ADD CONSTRAINT `chk_order_details_cost_price` CHECK (`cost_price` >= 0);

-- Backfill existing order_details with product cost_price so existing demo orders show gross profit
UPDATE `order_details` od
INNER JOIN `products` p ON p.`id` = od.`product_id`
SET od.`cost_price` = p.`cost_price`
WHERE od.`cost_price` = 0;

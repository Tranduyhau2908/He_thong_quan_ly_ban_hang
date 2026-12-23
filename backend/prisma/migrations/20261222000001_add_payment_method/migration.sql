-- AlterTable: Add payment_method to orders (CASH, COD, VIETQR)
ALTER TABLE `orders`
    ADD COLUMN `payment_method` ENUM('CASH', 'COD', 'VIETQR') NOT NULL DEFAULT 'CASH' AFTER `status`;

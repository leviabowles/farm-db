# Database DDL - Farm DB

## TransactionLineItem Table

The `farms_transactionlineitem` table supports field/year-crop per line item via the `field_year_crop_id` foreign key:

```sql
CREATE TABLE `farms_transactionlineitem` (
  `id` int NOT NULL AUTO_INCREMENT,
  `transaction_id` int NOT NULL,
  `account_id` int NOT NULL,
  `field_year_crop_id` int DEFAULT NULL,
  `amount` decimal(15,2) NOT NULL,
  `create_date` datetime NOT NULL,
  `update_date` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_line_tx` (`transaction_id`),
  KEY `fk_line_acc` (`account_id`),
  KEY `fk_line_crop` (`field_year_crop_id`),
  CONSTRAINT `fk_line_acc` FOREIGN KEY (`account_id`) REFERENCES `farms_account` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_line_crop` FOREIGN KEY (`field_year_crop_id`) REFERENCES `field_year_crop` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_line_tx` FOREIGN KEY (`transaction_id`) REFERENCES `field_year_transaction` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
```

## field_year_crop Table

The `field_year_crop` lookup table (referenced by `field_year_crop_id`):

```sql
CREATE TABLE `field_year_crop` (
  `id` int NOT NULL AUTO_INCREMENT,
  `field_key` varchar(10) DEFAULT NULL,
  `year_key` int DEFAULT NULL,
  `crop_key` varchar(10) DEFAULT NULL,
  `create_date` datetime DEFAULT CURRENT_TIMESTAMP,
  `update_date` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  `acres_planted` int DEFAULT NULL,
  `total_bushels` decimal(15,2) DEFAULT NULL,
  `field` int DEFAULT NULL,        -- Foreign key to `field` table
  `crop` int DEFAULT NULL,        -- Foreign key to `crop` table
  `planting_date` date DEFAULT NULL,
  `harvest_date` date DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
```

## Table Relationships

```
TransactionLineItem
    → field_year_crop_id → field_year_crop
                               → field (via `field` column)
                               → crop (via `crop` column)
```

## No DDL Changes Required

The schema already supports:
- `field_year_crop_id` foreign key per line item
- Each line item can have its own field/year-crop or NULL (for non-field-related transactions)

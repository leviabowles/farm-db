# Database DDL - Farm DB

## TransactionLineItem Table

The `farms_transactionlineitem` table already supports field/year-crop per line item:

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

## No DDL Changes Required

The schema already supports:
- `field_year_crop_id` foreign key per line item
- Each line item can have its own field/year-crop or NULL

## Current API Flow

### Creating a Transaction with Line Items

**Request:**
```json
POST /api/transactions/
{
    "trans_type": "debit",
    "account": 297,
    "memo": "Test transaction with line items",
    "field": 346,
    "year_key": 2025,
    "line_items_create": [
        {
            "account": 297,
            "field_year_crop": 1,
            "amount": "100.00"
        },
        {
            "account": 297,
            "field_year_crop": 2,
            "amount": "200.00"
        },
        {
            "account": 297,
            "field_year_crop": null,
            "amount": "50.00"
        }
    ]
}
```

**Response:**
```json
{
    "id": 123,
    "trans_type": "debit",
    "account": {...},
    "line_items": [...],
    "ledger_entries": [...]
}
```

### Ledger Entry Logic

When line items are provided:
- Each line item creates a `TransactionLineItem` record
- Ledger entries are created to balance the transaction:
  - Sum of positive amounts = total debit
  - Sum of negative amounts = total credit
  - Offset account entries are created to balance

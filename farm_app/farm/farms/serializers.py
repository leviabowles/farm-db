from rest_framework import serializers
from .models import Transaction, Field, AnnualCrop, Crop, Account, TransactionLineItem, TransactionAnnualCrop, LedgerEntry, TransactionAttachment
from .models import Farm, Vendor, TransactionObject, FarmNote

class SafeDateField(serializers.DateField):
    """A DateField that gracefully handles datetime objects by coercing them to dates."""
    def to_representation(self, value):
        if value is not None and hasattr(value, 'date'):
            value = value.date()
        return super().to_representation(value)

class FarmNoteSerializer(serializers.ModelSerializer):
    """Serializer for FarmNote model."""
    class Meta:
        model = FarmNote
        fields = ['id', 'note', 'dismissed', 'create_date', 'update_date']
        read_only_fields = ['id', 'create_date', 'update_date']

class AccountSerializer(serializers.ModelSerializer):
    """Serializer for Account model."""
    class Meta:
        model = Account
        fields = ['id', 'name']

class TransactionLineItemSerializer(serializers.ModelSerializer):
    """Serializer for TransactionLineItem model."""
    account = AccountSerializer(read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True)
    account_id = serializers.PrimaryKeyRelatedField(
        queryset=Account.objects.all(),
        source='account',
        write_only=True,
        required=True
    )
    field_year_crop = serializers.PrimaryKeyRelatedField(
        queryset=AnnualCrop.objects.all(),
        required=False,
        allow_null=True
    )
    field_year_crop_name = serializers.CharField(source='field_year_crop', read_only=True)
    field_id = serializers.PrimaryKeyRelatedField(
        queryset=Field.objects.all(),
        source='field',
        required=False,
        allow_null=True,
        write_only=True
    )
    field_name = serializers.CharField(source='field.field_name', read_only=True)
    
    class Meta:
        model = TransactionLineItem
        fields = ['id', 'account', 'account_id', 'account_name', 'field_year_crop', 'field_year_crop_name', 'field_id', 'field_name', 'transaction', 'amount']
        read_only_fields = ['account', 'transaction']
    
    def create(self, validated_data):
        """Override create to set transaction from context if not provided."""
        transaction = self.context.get('transaction')
        if transaction:
            validated_data['transaction'] = transaction
        return super().create(validated_data)

    def validate_amount(self, value):
        """Ensure amount is positive."""
        if value <= 0:
            raise serializers.ValidationError("Amount must be positive.")
        return value
    
    def validate(self, attrs):
        """Ensure at least one of field_id or field_year_crop_id is set."""
        field_id = attrs.get('field_id')
        field_year_crop = attrs.get('field_year_crop')
        
        if not field_id and not field_year_crop:
            raise serializers.ValidationError("At least one of field or field+crop+year must be selected.")
        
        return attrs


class TxSerializer(serializers.ModelSerializer):
    # Make the document upload optional; front‑end can omit it.
    # Changed to allow read operations to show existing doc_file
    doc_file = serializers.FileField(required=False, allow_null=True, write_only=False)
    transaction_object_name = serializers.CharField(source='transaction_object.object_name', read_only=True)
    field_name = serializers.CharField(source='field.field_name', read_only=True)
    vendor_name = serializers.CharField(source='vendor.vendor_name', read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True)
    vendor = serializers.PrimaryKeyRelatedField(queryset=Vendor.objects.all(), required=False, allow_null=True)
    account = serializers.PrimaryKeyRelatedField(queryset=Account.objects.all(), required=False, allow_null=True)
    transaction_object = serializers.PrimaryKeyRelatedField(queryset=TransactionObject.objects.all(), required=False, allow_null=True)
    paid_date = SafeDateField(required=False, allow_null=True)
    invoice_date = SafeDateField(required=False, allow_null=True)
    
    # Handle frontend's transaction_type field (mapped to trans_type during write)
    # This field is write_only so it won't appear in GET responses
    transaction_type = serializers.CharField(required=False, write_only=True)
    
    # Expose trans_type for read operations (the actual model field)
    trans_type = serializers.CharField(required=False, allow_null=True)
    
    # Line items for creation (write-only - for POST requests)
    line_items_create = TransactionLineItemSerializer(many=True, required=False, write_only=True, source='line_items_data')
    
    # Line items for reading (read-only representation)  
    line_items = TransactionLineItemSerializer(many=True, read_only=True)
    
    # Amount field - write_only for creating transactions (uses account for ledger automation)
    amount = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        required=False,
        write_only=True,
        allow_null=True
    )
    
    # Get total amount from line_items for display (read-only)
    display_amount = serializers.SerializerMethodField()
    
    # Crop fields for easier frontend input - supports both crop_ids and annual_crop_ids
    year_key = serializers.IntegerField(required=False, allow_null=True)
    crop_ids = serializers.PrimaryKeyRelatedField(
        queryset=Crop.objects.all(),
        many=True,
        required=False,
        write_only=True,
        source='crop_rel'
    )
    annual_crop_ids = serializers.PrimaryKeyRelatedField(
        queryset=AnnualCrop.objects.all(),
        many=True,
        required=False,
        write_only=True,
        source='annual_crops'
    )
    
    # Handle multiple file attachments (write-only for uploads)
    attachments = serializers.ListField(
        child=serializers.FileField(),
        required=False,
        write_only=True
    )
    
    # Expose attachment info for read operations
    attachment_count = serializers.SerializerMethodField()
    attachment_files = serializers.SerializerMethodField()

    class Meta:
        model = Transaction
        fields = [
            'id', 'field', 'year_key', 'trans_type', 'transaction_type',
            'transaction_object', 'account', 'vendor', 'invoice_date', 'paid_date',
            'memo', 'create_date', 'update_date',
            'annual_crops', 'doc_file', 'transaction_object_name', 'field_name',
            'vendor_name', 'account_name',
            'line_items', 'line_items_create', 'amount', 'display_amount', 'crop_ids', 'annual_crop_ids', 
            'attachments', 'attachment_count', 'attachment_files'
        ]
        read_only_fields = ['create_date', 'update_date', 'line_items', 'annual_crops', 
                          'attachments', 'display_amount', 'attachment_count', 'attachment_files']

    def get_display_amount(self, obj):
        """Calculate total amount from line items for display."""
        line_items = getattr(obj, 'line_items', None)
        if line_items:
            total = sum(item.amount for item in line_items.all())
            return float(total) if total else 0.0
        return 0.0

    def get_attachment_count(self, obj):
        """Get the number of attachments for this transaction."""
        return obj.attachments.count()

    def get_attachment_files(self, obj):
        """Get file info for all attachments."""
        attachments = obj.attachments.all()
        return [
            {
                'id': att.id,
                'file': str(att.doc_file),  # Get the path string
                'name': str(att.doc_file.name.split('/')[-1]) if att.doc_file else 'Unknown'
            }
            for att in attachments
        ]

    def to_internal_value(self, data):
        """Capture line items data before it's consumed by write_only nested serializer."""
        # Get raw line_items_create data before validation consumes it
        self._line_items_create_raw = data.get('line_items_create')
        # Parse JSON string if needed (for multipart/form-data requests)
        if isinstance(self._line_items_create_raw, str):
            import json
            try:
                self._line_items_create_raw = json.loads(self._line_items_create_raw)
            except json.JSONDecodeError:
                pass
        return super().to_internal_value(data)
    
    def create(self, validated_data):
        """Override create to handle crops and line items."""
        # Extract line items for creation (write-only)
        # Also remove line_items_data from validated_data to avoid passing it to Transaction.objects.create
        validated_data.pop('line_items_data', None)
        line_items_data = getattr(self, '_line_items_create_raw', None)
        
        # Handle transaction_type -> trans_type mapping
        transaction_type = validated_data.pop('transaction_type', None)
        if transaction_type:
            validated_data['trans_type'] = transaction_type
        
        # Handle account_id -> account mapping (frontend sends account_id but serializer expects account)
        account_id = validated_data.pop('account_id', None)
        if account_id:
            account = Account.objects.filter(id=account_id).first()
            if account:
                validated_data['account'] = account
        
        # Remove amount field - it's not on the Transaction model (moved to line items)
        validated_data.pop('amount', None)
        
        # Handle annual_crop_ids (preferred - selects from existing AnnualCrop)
        annual_crops = validated_data.pop('annual_crops', [])
        
        # Handle attachments (multiple file uploads)
        attachments = validated_data.pop('attachments', [])
        
        # Fallback: handle crop_ids (creates new AnnualCrop from crop + field + year)
        crops = validated_data.pop('crop_rel', [])
        field = validated_data.pop('field', None)
        year_key = validated_data.pop('year_key', None)
        
        # Add field and year_key back to validated_data for transaction creation
        if field is not None:
            validated_data['field'] = field
        if year_key is not None:
            validated_data['year_key'] = year_key
        
        # Create the transaction
        transaction = Transaction.objects.create(**validated_data)
        
        # Debug logging
        import logging
        logger = logging.getLogger(__name__)
        logger.debug(f"Transaction created: id={transaction.id}, account_id={transaction.account_id}, trans_type={transaction.trans_type}")
        
        # Process attachments and create TransactionAttachment records
        if attachments:
            logger.debug(f"Processing {len(attachments)} attachment(s) for transaction {transaction.id}")
            for attachment_file in attachments:
                TransactionAttachment.objects.create(
                    transaction=transaction,
                    doc_file=attachment_file
                )
            logger.debug(f"Created {len(attachments)} attachment(s)")
        
        # Use annual_crop_ids if provided (selected from existing)
        if annual_crops:
            for annual_crop in annual_crops:
                TransactionAnnualCrop.objects.get_or_create(
                    transaction=transaction,
                    annual_crop=annual_crop
                )
        # Fallback: create AnnualCrop from crop_ids
        elif field and year_key and crops:
            for crop in crops:
                annual_crop, created = AnnualCrop.objects.get_or_create(
                    field=field,
                    year_key=year_key,
                    crop=crop
                )
                # Add to transaction's many-to-many
                TransactionAnnualCrop.objects.get_or_create(
                    transaction=transaction,
                    annual_crop=annual_crop
                )
        
        logger.debug(f"Annual crops after processing: {annual_crops}, field={field}, year_key={year_key}, crops={crops}")
        
        # If line_items_data is provided, create line items with field_year_crop per item
        # line_items_data is the raw dict data with IDs from to_internal_value capture
        if line_items_data:
            logger.debug(f"Creating {len(line_items_data)} line item(s) with field_year_crop")
            logger.debug(f"line_items_data content: {line_items_data}")
            from decimal import Decimal
            for line_item_data in line_items_data:
                # Extract IDs from raw dict data
                account_id = line_item_data.get('account_id')
                field_year_crop_id = line_item_data.get('field_year_crop_id')
                field_id = line_item_data.get('field_id')
                amount = line_item_data.get('amount')
                
                # Get objects from IDs
                account = Account.objects.filter(id=account_id).first() if account_id else None
                field_year_crop = AnnualCrop.objects.filter(id=field_year_crop_id).first() if field_year_crop_id else None
                field = Field.objects.filter(id=field_id).first() if field_id else None
                
                if amount and account:
                    line_item = TransactionLineItem.objects.create(
                        transaction=transaction,
                        account=account,
                        field_year_crop=field_year_crop,
                        field=field,
                        amount=Decimal(str(amount))
                    )
                    logger.debug(f"Created line item: id={line_item.id}, account_id={account.id}, field_year_crop_id={field_year_crop.id if field_year_crop else None}, field_id={field.id if field else None}, amount={amount}")
                else:
                    logger.debug(f"Skipping line item - amount={amount}, account={account}")
            
            # Calculate totals for ledger entries
            line_items = TransactionLineItem.objects.filter(transaction=transaction)
            total_debit = sum(li.amount for li in line_items if li.amount > 0)
            total_credit = sum(li.amount for li in line_items if li.amount < 0)
            
            logger.debug(f"Line items total - Debit: {total_debit}, Credit: {total_credit}")
            
            # Get offset account
            offset_account = Account.objects.first()
            if offset_account:
                # Use transaction.account if available, otherwise use first line item's account
                tx_account = transaction.account or (line_items.first().account if line_items.exists() else None)
                if tx_account:
                    if total_debit > 0:
                        # Debit the transaction's account, credit offset
                        LedgerEntry.objects.create(
                            transaction=transaction,
                            account=tx_account,
                            debit=total_debit,
                            credit=Decimal('0.00')
                        )
                        LedgerEntry.objects.create(
                            transaction=transaction,
                            account=offset_account,
                            debit=Decimal('0.00'),
                            credit=total_debit
                        )
                    if total_credit < 0:
                        # Credit the transaction's account, debit offset
                        LedgerEntry.objects.create(
                            transaction=transaction,
                            account=tx_account,
                            debit=Decimal('0.00'),
                            credit=abs(total_credit)
                        )
                        LedgerEntry.objects.create(
                            transaction=transaction,
                            account=offset_account,
                            debit=abs(total_credit),
                            credit=Decimal('0.00')
                        )
                else:
                    logger.warning("No account found for transaction or line items - skipping ledger entry creation")
        
        return transaction

    def update(self, instance, validated_data):
        """Override update to handle ledger entry updates and crop associations."""
        # Extract amount if provided for ledger automation
        amount = validated_data.pop('amount', None)
        
        # Handle transaction_type -> trans_type mapping
        transaction_type = validated_data.pop('transaction_type', None)
        if transaction_type:
            validated_data['trans_type'] = transaction_type
        
        # Handle annual_crop_ids (preferred - selects from existing AnnualCrop)
        annual_crops = validated_data.pop('annual_crops', [])
        
        # Fallback: handle crop_ids (creates new AnnualCrop from crop + field + year)
        crops = validated_data.pop('crop_rel', [])
        field = validated_data.pop('field', None)
        year_key = validated_data.pop('year_key', None)
        
        # Update the transaction fields
        for field_name, value in validated_data.items():
            setattr(instance, field_name, value)
        instance.save()
        
        # Clear existing crop associations and line items
        TransactionAnnualCrop.objects.filter(transaction=instance).delete()
        TransactionLineItem.objects.filter(transaction=instance).delete()
        LedgerEntry.objects.filter(transaction=instance).delete()
        
        # Re-create crop associations
        if annual_crops:
            for annual_crop in annual_crops:
                TransactionAnnualCrop.objects.get_or_create(
                    transaction=instance,
                    annual_crop=annual_crop
                )
        elif field and year_key and crops:
            for crop in crops:
                annual_crop, created = AnnualCrop.objects.get_or_create(
                    field=field,
                    year_key=year_key,
                    crop=crop
                )
                TransactionAnnualCrop.objects.get_or_create(
                    transaction=instance,
                    annual_crop=annual_crop
                )
        
        # If amount is provided, create new ledger entries (both LineItem and LedgerEntry)
        if amount is not None and instance.account:
            from decimal import Decimal
            amount_decimal = Decimal(str(amount))
            
            if annual_crops:
                for annual_crop in annual_crops:
                    # Create TransactionLineItem
                    TransactionLineItem.objects.create(
                        transaction=instance,
                        account=instance.account,
                        field_year_crop=annual_crop,
                        amount=amount_decimal
                    )
                    # Create LedgerEntry
                    if instance.trans_type == 'debit':
                        LedgerEntry.objects.create(
                            transaction=instance,
                            account=instance.account,
                            debit=amount_decimal,
                            credit=Decimal('0.00')
                        )
                    else:
                        LedgerEntry.objects.create(
                            transaction=instance,
                            account=instance.account,
                            debit=Decimal('0.00'),
                            credit=amount_decimal
                        )
            elif field and year_key and crops:
                for crop in crops:
                    annual_crop, created = AnnualCrop.objects.get_or_create(
                        field=field,
                        year_key=year_key,
                        crop=crop
                    )
                    # Create TransactionLineItem
                    TransactionLineItem.objects.create(
                        transaction=instance,
                        account=instance.account,
                        field_year_crop=annual_crop,
                        amount=amount_decimal
                    )
                    # Create LedgerEntry
                    if instance.trans_type == 'debit':
                        LedgerEntry.objects.create(
                            transaction=instance,
                            account=instance.account,
                            debit=amount_decimal,
                            credit=Decimal('0.00')
                        )
                    else:
                        LedgerEntry.objects.create(
                            transaction=instance,
                            account=instance.account,
                            debit=Decimal('0.00'),
                            credit=amount_decimal
                        )
            else:
                # No crop association - create ledger entry without field_year_crop
                # Create TransactionLineItem
                TransactionLineItem.objects.create(
                    transaction=instance,
                    account=instance.account,
                    field_year_crop=None,
                    amount=amount_decimal
                )
                # Create LedgerEntry
                if instance.trans_type == 'debit':
                    LedgerEntry.objects.create(
                        transaction=instance,
                        account=instance.account,
                        debit=amount_decimal,
                        credit=Decimal('0.00')
                    )
                else:
                    LedgerEntry.objects.create(
                        transaction=instance,
                        account=instance.account,
                        debit=Decimal('0.00'),
                        credit=amount_decimal
                    )
        
        return instance

# Serializer for the Field model – exposes all columns.
class FieldSerializer(serializers.ModelSerializer):
    class Meta:
        model = Field
        fields = '__all__'

class CropSerializer(serializers.ModelSerializer):
    class Meta:
        model = Crop
        fields = '__all__'

# Serializer for linking a field to a specific year and crop.
class AnnualCropSerializer(serializers.ModelSerializer):
    class Meta:
        model = AnnualCrop
        fields = '__all__'

    def to_representation(self, instance):
        """Nest the field and crop serializers for GET requests."""
        representation = super().to_representation(instance)
        representation['field'] = FieldSerializer(instance.field).data if instance.field else None
        # Handle missing crop gracefully - use try/except since instance.crop accessor raises DoesNotExist
        try:
            representation['crop'] = CropSerializer(instance.crop).data if instance.crop_id else None
        except Crop.DoesNotExist:
            representation['crop'] = None
        return representation

# Serializer for the newly added Farm model – exposes all columns.
class FarmSerializer(serializers.ModelSerializer):
    class Meta:
        model = Farm
        fields = '__all__'


# Serializer for the Vendor model – exposes all columns.
class VendorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vendor
        fields = '__all__'


# Serializer for the TransactionObject model – exposes all columns.
class TransactionObjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = TransactionObject
        fields = '__all__'


# Serializer for LedgerEntry model
class LedgerEntrySerializer(serializers.ModelSerializer):
    account_name = serializers.CharField(source='account.name', read_only=True)
    
    class Meta:
        model = LedgerEntry
        fields = ['id', 'transaction', 'year_key', 'trans_type', 'account', 'account_id', 'account_name', 'memo', 'paid_amount', 'create_date', 'update_date']
        read_only_fields = ['create_date', 'update_date']


# Serializer for the Transaction model with all related data
class TransactionDetailSerializer(TxSerializer):
    """Extended transaction serializer with all related data for detail view."""
    line_items = TransactionLineItemSerializer(many=True, read_only=True)
    ledger_entries = LedgerEntrySerializer(many=True, read_only=True)
    annual_crops = AnnualCropSerializer(many=True, read_only=True)

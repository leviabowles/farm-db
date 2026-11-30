import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import api from '../services/api';
import './TransactionForm.css';

// Line Item Component
const LineItem = ({ lineItem, index, fields, annualCrops, accounts, onChange, onRemove }) => {
  // Use a local state for the toggle because we need to manually control it
  // when the radio buttons are clicked
  const [useFieldYearCrop, setUseFieldYearCrop] = useState(!!lineItem.field_year_crop_id);

  // Sync local state with prop changes from parent when editing
  // Only sync if useFieldYearCrop wasn't explicitly set by the user
  useEffect(() => {
    // Only sync if we're in Direct Field Only mode (useFieldYearCrop is false)
    // and the prop has field_year_crop_id set (editing existing data)
    if (!useFieldYearCrop && lineItem.field_year_crop_id) {
      setUseFieldYearCrop(true);
    }
  }, [lineItem.field_year_crop_id]);

  // When field_id is set directly, auto-switch to Direct Field Only mode
  useEffect(() => {
    if (useFieldYearCrop && lineItem.field_id && !lineItem.field_year_crop_id) {
      setUseFieldYearCrop(false);
    }
  }, [lineItem.field_id]);

  const handleFieldChange = (e) => {
    const fieldId = parseInt(e.target.value, 10);
    onChange(index, { ...lineItem, field_id: fieldId, field_year_crop_id: null });
  };

  const handleFieldYearCropChange = (e) => {
    const fyCropId = parseInt(e.target.value, 10);
    // When selecting a field+crop+year, also enable that mode
    setUseFieldYearCrop(true);
    onChange(index, { ...lineItem, field_year_crop_id: fyCropId, field_id: null });
  };

  const handleUseFieldYearCropChange = (enable) => {
    setUseFieldYearCrop(enable);
    if (enable) {
      onChange(index, { ...lineItem, field_id: null });
    } else {
      onChange(index, { ...lineItem, field_year_crop_id: null });
    }
  };

  const handleAccountChange = (e) => {
    const accountId = parseInt(e.target.value, 10);
    onChange(index, { ...lineItem, account_id: accountId });
  };

  const handleAmountChange = (e) => {
    const amount = e.target.value;
    onChange(index, { ...lineItem, amount: amount });
  };

  // Get annual crop options for the selected field
  const getFieldAnnualCropOptions = () => {
    if (!lineItem.field_id) return annualCrops;
    return annualCrops.filter(ac => ac.field?.id === lineItem.field_id);
  };

  return (
    <div className="line-item" style={{ border: '1px solid #ddd', padding: '15px', marginBottom: '15px', borderRadius: '5px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
        <h4 style={{ margin: 0 }}>Line Item {index + 1}</h4>
        {index > 0 && (
          <button type="button" onClick={() => onRemove(index)} style={{ color: 'red', border: 'none', background: 'none', cursor: 'pointer' }}>
            Remove
          </button>
        )}
      </div>

      {/* Toggle between field and field+crop */}
      <div className="form-group" style={{ marginBottom: '10px' }}>
        <label>
          <input
            type="radio"
            name={`useFieldYearCrop_${index}`}
            checked={useFieldYearCrop}
            onChange={() => handleUseFieldYearCropChange(true)}
          />
          Specific Field + Crop + Year
        </label>
        <label style={{ marginLeft: '20px' }}>
          <input
            type="radio"
            name={`useFieldYearCrop_${index}`}
            checked={!useFieldYearCrop}
            onChange={() => handleUseFieldYearCropChange(false)}
          />
          Direct Field Only
        </label>
      </div>

      {/* Field selection (visible when useFieldYearCrop is false) */}
      {!useFieldYearCrop && (
        <div className="form-group">
          <label htmlFor={`line_field_${index}`}>Field: <span className="required">*</span></label>
          <select
            id={`line_field_${index}`}
            value={lineItem.field_id || ''}
            onChange={handleFieldChange}
            required
          >
            <option value="">-- Select a Field --</option>
            {fields.map(field => (
              <option key={field.id} value={field.id}>{field.field_name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Field+Crop selection (only when useFieldYearCrop is true) */}
      {useFieldYearCrop && (
        <div className="form-group">
          <label htmlFor={`line_field_crop_${index}`}>Field + Crop + Year: <span className="required">*</span></label>
          <select
            id={`line_field_crop_${index}`}
            value={lineItem.field_year_crop_id || ''}
            onChange={handleFieldYearCropChange}
            required
          >
            <option value="">-- Select Field + Crop + Year --</option>
            {getFieldAnnualCropOptions().map(crop => (
              <option key={crop.id} value={crop.id}>
                {crop.field?.field_name || 'Unknown Field'} - {crop.crop?.crop_name || 'Unknown Crop'} ({crop.year_key})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Account selection */}
      <div className="form-group">
        <label htmlFor={`line_account_${index}`}>Account: <span className="required">*</span></label>
        <select
          id={`line_account_${index}`}
          value={lineItem.account_id || ''}
          onChange={handleAccountChange}
          required
        >
          <option value="">-- Select an Account --</option>
          {accounts.map(account => (
            <option key={account.id} value={account.id}>
              {account.name} ({account.account_type})
            </option>
          ))}
        </select>
      </div>

      {/* Amount */}
      <div className="form-group">
        <label htmlFor={`line_amount_${index}`}>Amount: <span className="required">*</span></label>
        <input
          type="number"
          step="0.01"
          id={`line_amount_${index}`}
          value={lineItem.amount || ''}
          onChange={handleAmountChange}
          required
          placeholder="Enter amount"
        />
      </div>
    </div>
  );
};

// Line Item List - inline component to ensure it's included in bundle
const LineItemList = ({ lineItems, fields, annualCrops, accounts, onAdd, onRemove, onChange }) => {
  const addLineItem = () => {
    onAdd({
      field_id: null,
      field_year_crop_id: null,
      account_id: null,
      amount: ''
    });
  };

  return (
    <div>
      {lineItems.map((lineItem, index) => (
        <LineItem
          key={index}
          lineItem={lineItem}
          index={index}
          fields={fields}
          annualCrops={annualCrops}
          accounts={accounts}
          onChange={onChange}
          onRemove={onRemove}
        />
      ))}

      <div className="form-group">
        <button
          type="button"
          onClick={addLineItem}
          style={{ backgroundColor: '#28a745', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '5px', cursor: 'pointer' }}
        >
          + Add Another Line Item
        </button>
      </div>
    </div>
  );
};

// Force include LineItemList in bundle
const _forceIncludeLineItemList = () => {
  const dummy = <LineItemList lineItems={[]} fields={[]} annualCrops={[]} accounts={[]} onAdd={() => {}} onChange={() => {}} onRemove={() => {}} />;
  return dummy;
};

const SimpleTransactionForm = () => {
  // State for form data with sensible defaults
  const [formData, setFormData] = useState({
    memo: '',
    field: '',
    year_key: new Date().getFullYear(), // Default to current year (integer)
    trans_type: 'debit', // Default to debit (money out) - must match backend enum
    transaction_type: 'debit', // Synced with trans_type
    vendor: '',
    account: '', // New: account for ledger automation
    invoice_date: '',
    paid_date: new Date().toISOString().split('T')[0], // Default to today
    doc_file: null,
    amount: '' // New: amount for ledger automation
  });

  // State for line items (used when adding line item creation)
  const [lineItems, setLineItems] = useState([]);

  // Dropdown options
  const [fields, setFields] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [annualCrops, setAnnualCrops] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const navigate = useNavigate();
  const { id } = useParams();

  // Fetch fields, vendors, accounts, and annual crops on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [fieldsRes, vendorsRes, accountsRes, annualCropsRes] = await Promise.all([
          api.get('/api/fields/'),
          api.get('/api/vendors/'),
          api.get('/api/accounts/'),
          api.get('/api/annualcrops/')
        ]);
        setFields(fieldsRes.data.results || []);
        setVendors(vendorsRes.data.results || []);
        setAccounts(accountsRes.data.results || []);
        setAnnualCrops(annualCropsRes.data.results || []);
      } catch (err) {
        console.error('Error fetching data:', err);
      }
    };
    fetchData();

    // If editing, fetch transaction data
    if (id) {
      fetchTransaction();
    }
  }, [id]);

  const fetchTransaction = async () => {
    try {
      const response = await api.get(`/api/transactions/${id}/`);
      const data = response.data;
      
      // Map display_amount to amount for the form
      const amount = data.display_amount !== undefined ? data.display_amount : data.amount;
      
      // Map trans_type to transaction_type for the form
      const transaction_type = data.transaction_type || data.trans_type || 'debit';
      
      // Map line_items to the new format for the form
      const mappedLineItems = data.line_items?.map(li => ({
        field_id: li.field_id,
        field_year_crop_id: li.field_year_crop_id,
        account_id: li.account?.id,
        amount: String(li.amount)
      })) || [];

      setFormData({
        ...data,
        amount: amount !== null ? String(amount) : '',
        transaction_type: transaction_type,
        trans_type: transaction_type,
        // Remove fields the form doesn't need
        display_amount: undefined,
        line_items: undefined,
        crop_ids: undefined,
        annual_crop_ids: undefined,
        transaction_object_name: undefined,
        field_name: undefined,
        vendor_name: undefined,
        account_name: undefined,
      });
      
      setLineItems(mappedLineItems);
    } catch (err) {
      setError('Failed to load transaction data');
    }
  };

  // Handle field selection change
  const handleFieldChange = (e) => {
    const fieldId = e.target.value;
    setFormData(prev => ({ ...prev, field: fieldId }));
  };

  // Handle year_key input change
  const handleYearChange = (e) => {
    const year = e.target.value;
    setFormData(prev => ({ ...prev, year_key: year === '' ? '' : parseInt(year, 10) }));
  };

  // Handle line items changes
  const handleLineItemChange = (index, updatedLineItem) => {
    const newLineItems = [...lineItems];
    newLineItems[index] = updatedLineItem;
    setLineItems(newLineItems);
  };

  const handleAddLineItem = (lineItem) => {
    setLineItems([...lineItems, lineItem]);
  };

  const handleRemoveLineItem = (index) => {
    const newLineItems = lineItems.filter((_, i) => i !== index);
    setLineItems(newLineItems);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    // Keep trans_type and transaction_type in sync
    if (name === 'trans_type' || name === 'transaction_type') {
      setFormData(prev => ({ ...prev, trans_type: value, transaction_type: value }));
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0] || null;
    setFormData(prev => ({ ...prev, doc_file: file }));
  };

  // Submit transaction
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (loading) {
      console.log('Already submitting, ignoring duplicate submission');
      return;
    }
    
    setLoading(true);
    setError(null);

    try {
      // Validate line items
      if (lineItems.length === 0) {
        setError('At least one line item is required');
        setLoading(false);
        return;
      }

      // Validate that at least one line item has either field_id or field_year_crop_id
      const hasValidLineItem = lineItems.some(li => li.field_id || li.field_year_crop_id);
      if (!hasValidLineItem) {
        setError('At least one line item must have a field or field+crop selected');
        setLoading(false);
        return;
      }

      // Validate that all line items have account and amount
      const allLineItemsValid = lineItems.every(li => 
        li.account_id != null && 
        li.amount && 
        parseFloat(li.amount) > 0
      );
      if (!allLineItemsValid) {
        setError('All line items must have an account and a valid amount');
        setLoading(false);
        return;
      }

      // Prepare data with transaction-level data
      const payload = {
        memo: formData.memo,
        field: formData.field ? parseInt(formData.field, 10) : null,
        year_key: formData.year_key,
        trans_type: formData.trans_type,
        vendor: formData.vendor ? parseInt(formData.vendor, 10) : null,
        account_id: formData.account ? parseInt(formData.account, 10) : null,
        invoice_date: formData.invoice_date || null,
        paid_date: formData.paid_date || null,
        amount: formData.amount && parseFloat(formData.amount) > 0 ? parseFloat(formData.amount) : null,
        line_items_create: lineItems.map(li => ({
          field_id: li.field_id || null,
          field_year_crop_id: li.field_year_crop_id || null,
          account_id: li.account_id,
          amount: li.amount
        }))
      };

      // Use multipart/form-data if file is present
      if (formData.doc_file) {
        const fd = new FormData();
        Object.entries(payload).forEach(([key, val]) => {
          if (val !== null && key !== 'doc_file') {
            if (Array.isArray(val)) {
              fd.append(key, JSON.stringify(val));
            } else {
              fd.append(key, val);
            }
          }
        });
        fd.append('doc_file', formData.doc_file);
        
        if (id) {
          await api.put(`/api/transactions/${id}/`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        } else {
          await api.post('/api/transactions/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        }
      } else {
        if (id) {
          await api.put(`/api/transactions/${id}/`, payload);
        } else {
          await api.post('/api/transactions/', payload);
        }
      }

      navigate('/transactions');
    } catch (err) {
      console.error('Error saving transaction:', err);
      const msg = err.response?.data?.detail || err.message || 'Failed to save transaction';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Get field name for display
  const getFieldLabel = (fieldId) => {
    const field = fields.find(f => f.id === fieldId);
    return field ? field.field_name : fieldId || 'Select Field';
  };

  // Get vendor name for display
  const getVendorLabel = (vendorId) => {
    const vendor = vendors.find(v => v.id === vendorId);
    return vendor ? vendor.vendor_name : vendorId || 'Select Vendor';
  };

  // Get account name for display
  const getAccountLabel = (accountId) => {
    const account = accounts.find(a => a.id === accountId);
    return account ? account.name : accountId || 'Select Account';
  };

  // Get total of all line items
  const getTotalAmount = () => {
    return lineItems.reduce((total, li) => {
      return total + (parseFloat(li.amount) || 0);
    }, 0);
  };

  return (
    <div className="transaction-form">
      <h2>{id ? 'Edit Transaction' : 'Record New Transaction'}</h2>

      {error && <div className="form-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        {/* Transaction Context Section */}
        <div className="form-section">
          <h3>Transaction Context</h3>

          {/* Field Selection */}
          <div className="form-group">
            <label htmlFor="field">Which Field? <span className="required">*</span></label>
            <select
              id="field"
              name="field"
              value={formData.field}
              onChange={handleFieldChange}
              required
            >
              <option value="">-- Select a Field --</option>
              {fields.map(field => (
                <option key={field.id} value={field.id}>{field.field_name}</option>
              ))}
            </select>
            {formData.field && (
              <small className="field-hint">Selected: {getFieldLabel(formData.field)}</small>
            )}
          </div>

          {/* Year Input */}
          <div className="form-group">
            <label htmlFor="year_key">Which Year? <span className="required">*</span></label>
            <input
              type="number"
              id="year_key"
              name="year_key"
              value={formData.year_key}
              onChange={handleYearChange}
              required
              placeholder="e.g., 2026"
              min="2000"
              max="2100"
            />
          </div>
        </div>

        {/* Transaction Type Section */}
        <div className="form-section">
          <h3>Transaction Type</h3>

          <div className="form-group">
            <label htmlFor="transaction_type">What happened? <span className="required">*</span></label>
            <select
              id="transaction_type"
              name="transaction_type"
              value={formData.transaction_type}
              onChange={handleChange}
              required
            >
              <option value="debit">💸 Debit (Money Going Out)</option>
              <option value="credit">💰 Credit (Money Coming In)</option>
            </select>
            <small className="field-hint">
              {formData.transaction_type === 'debit'
                ? 'Payment made to a vendor (e.g., seed purchase, equipment rental, supplies)'
                : 'Payment received from a vendor (e.g., crop sales, loan repayments, payments)'}
            </small>
          </div>

          {/* Vendor Selection */}
          <div className="form-group">
            <label htmlFor="vendor">Who is this with? <span className="required">*</span></label>
            <select
              id="vendor"
              name="vendor"
              value={formData.vendor}
              onChange={handleChange}
              required
            >
              <option value="">-- Select a Vendor --</option>
              {vendors.map(vendor => (
                <option key={vendor.id} value={vendor.id}>{vendor.vendor_name}</option>
              ))}
            </select>
            {formData.vendor && (
              <small className="field-hint">Vendor: {getVendorLabel(formData.vendor)}</small>
            )}
          </div>
        </div>

        {/* Line Items Section */}
        <div className="form-section">
          <h3>Line Items</h3>
          <p className="form-hint">
            Add one or more line items, each with a field/field+crop, account, and amount.
            This replaces the single-account, single-amount approach.
          </p>

          <LineItemList
            lineItems={lineItems}
            fields={fields}
            annualCrops={annualCrops}
            accounts={accounts}
            onAdd={handleAddLineItem}
            onRemove={handleRemoveLineItem}
            onChange={handleLineItemChange}
          />

          {lineItems.length > 0 && (
            <div style={{ backgroundColor: '#f0f0f0', padding: '15px', borderRadius: '5px', marginTop: '15px' }}>
              <strong>Total Amount: ${getTotalAmount().toFixed(2)}</strong>
            </div>
          )}
        </div>

        {/* Ledger Automation Section (kept for backward compatibility) */}
        <div className="form-section">
          <h3>Accounting (Auto-Ledger)</h3>
          
          <p className="form-hint">
            Transaction-level account and amount (if provided) will be used if no line items are added.
            Line items take precedence and create ledger entries per line item.
          </p>

          {/* Account Selection */}
          <div className="form-group">
            <label htmlFor="account">Transaction Account (optional)</label>
            <select
              id="account"
              name="account"
              value={formData.account}
              onChange={handleChange}
            >
              <option value="">-- Select an Account --</option>
              {accounts.map(account => (
                <option key={account.id} value={account.id}>
                  {account.name} ({account.account_type})
                </option>
              ))}
            </select>
          </div>

          {/* Amount Input */}
          <div className="form-group">
            <label htmlFor="amount">Transaction Amount (optional)</label>
            <input
              type="number"
              step="0.01"
              id="amount"
              name="amount"
              value={formData.amount}
              onChange={handleChange}
              placeholder="Enter the transaction amount"
            />
            <small className="field-hint">
              If provided and no line items, this will create a single ledger entry
            </small>
          </div>
        </div>

        {/* Financial Details Section */}
        <div className="form-section">
          <h3>Transaction Details</h3>

          <div className="form-group">
            <label htmlFor="memo">Notes / Description</label>
            <textarea
              id="memo"
              name="memo"
              value={formData.memo}
              onChange={handleChange}
              rows={3}
              placeholder="Describe what this transaction is for... e.g., 'Corn harvest sale', 'Seed purchase from XYZ Co.', 'Equipment rental payment'"
            />
          </div>
        </div>

        {/* Dates Section */}
        <div className="form-section">
          <h3>Important Dates</h3>

          <div className="form-group">
            <label htmlFor="invoice_date">Invoice/Bill Date</label>
            <input
              type="date"
              id="invoice_date"
              name="invoice_date"
              value={formData.invoice_date}
              onChange={handleChange}
            />
            <small className="field-hint">When was the bill/invoice issued?</small>
          </div>

          <div className="form-group">
            <label htmlFor="paid_date">Payment Date <span className="required">*</span></label>
            <input
              type="date"
              id="paid_date"
              name="paid_date"
              value={formData.paid_date}
              onChange={handleChange}
              required
            />
            <small className="field-hint">When did the money actually change hands?</small>
          </div>
        </div>

        {/* Attachments */}
        <div className="form-section">
          <h3>Attachments</h3>

          <div className="form-group">
            <label htmlFor="doc_file">Supporting Document</label>
            <input
              type="file"
              id="doc_file"
              name="doc_file"
              onChange={handleFileChange}
            />
            <small className="field-hint">Upload receipts, invoices, or other documentation</small>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="form-actions">
          <button type="submit" disabled={loading}>
            {loading ? 'Saving...' : 'Save Transaction'}
          </button>
          <button type="button" onClick={() => navigate('/transactions')} disabled={loading}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

export default SimpleTransactionForm;

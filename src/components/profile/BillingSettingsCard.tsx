import React, { useEffect, useState } from 'react';
import { ReceiptText } from 'lucide-react';
import { profileApi } from '@/api';
import { Button, Card, CardContent, FileUploadButton, Input, SelectInput, Textarea } from '@/components/ui';
import { DEFAULT_USER_NOTIFICATION_PREFS } from '@/constants';
import { toast } from '@/hooks/useToast';
import { INDIAN_STATES, resolveGstState } from '@/lib/domain';
import { getCurrencySymbol } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { getErrorMessage } from '@/types/api';

export function BillingSettingsCard() {
  const { user, updateUser } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);

  const [taxEnabled, setTaxEnabled] = useState(Boolean(user?.billing?.taxEnabled));
  const [taxName, setTaxName] = useState(user?.billing?.taxName || 'GST');
  const [taxRate, setTaxRate] = useState(String(user?.billing?.taxRate ?? 0));
  const [taxId, setTaxId] = useState(user?.billing?.taxId || '');
  const [businessState, setBusinessState] = useState(user?.billing?.businessState || '');
  const [businessEmail, setBusinessEmail] = useState(user?.billing?.businessEmail || '');
  const [sacCode, setSacCode] = useState(user?.billing?.sacCode || '');
  const [businessAddress, setBusinessAddress] = useState(user?.billing?.businessAddress || '');
  const [invoicePrefix, setInvoicePrefix] = useState(user?.billing?.invoicePrefix || 'INV');
  const [invoiceTerms, setInvoiceTerms] = useState(user?.billing?.invoiceTerms || '');
  const [logoUrl, setLogoUrl] = useState(user?.billing?.logoUrl || '');
  const [deliveryFee, setDeliveryFee] = useState(String(user?.billing?.defaultDeliveryFee ?? 50));
  const [securityDeposit, setSecurityDeposit] = useState(
    String(user?.billing?.defaultSecurityDeposit ?? 500),
  );
  const [basicRate, setBasicRate] = useState(String(user?.billing?.insuranceBasicRate ?? 10));
  const [premiumRate, setPremiumRate] = useState(String(user?.billing?.insurancePremiumRate ?? 25));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.billing) return;
    setTaxEnabled(Boolean(user.billing.taxEnabled));
    setTaxName(user.billing.taxName || 'GST');
    setTaxRate(String(user.billing.taxRate ?? 0));
    setTaxId(user.billing.taxId || '');
    setBusinessState(user.billing.businessState || '');
    setBusinessEmail(user.billing.businessEmail || '');
    setSacCode(user.billing.sacCode || '');
    setBusinessAddress(user.billing.businessAddress || '');
    setInvoicePrefix(user.billing.invoicePrefix || 'INV');
    setInvoiceTerms(user.billing.invoiceTerms || '');
    setLogoUrl(user.billing.logoUrl || '');
    setDeliveryFee(String(user.billing.defaultDeliveryFee ?? 50));
    setSecurityDeposit(String(user.billing.defaultSecurityDeposit ?? 500));
    setBasicRate(String(user.billing.insuranceBasicRate ?? 10));
    setPremiumRate(String(user.billing.insurancePremiumRate ?? 25));
  }, [user?.billing]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const trimmedSac = sacCode.trim();
    if (trimmedSac && !/^\d{1,10}$/.test(trimmedSac)) {
      toast.error('SAC code must contain digits only (up to 10 digits).');
      return;
    }

    const parsedTaxRate = Math.max(0, Math.min(100, Number(taxRate) || 0));
    const parsedDeliveryFee = Math.max(0, Number(deliveryFee) || 0);
    const parsedDeposit = Math.max(0, Number(securityDeposit) || 0);
    const parsedBasic = Math.max(0, Number(basicRate) || 0);
    const parsedPremium = Math.max(0, Number(premiumRate) || 0);

    setSaving(true);
    try {
      const nextBilling = {
        taxEnabled,
        taxName: taxName.trim() || 'GST',
        taxRate: parsedTaxRate,
        taxId: taxId.trim(),
        businessState: businessState.trim(),
        businessEmail: businessEmail.trim(),
        sacCode: trimmedSac,
        businessAddress: businessAddress.trim(),
        invoicePrefix: invoicePrefix.trim().toUpperCase() || 'INV',
        invoiceTerms: invoiceTerms.trim(),
        logoUrl: logoUrl.trim(),
        defaultDeliveryFee: parsedDeliveryFee,
        defaultSecurityDeposit: parsedDeposit,
        insuranceBasicRate: parsedBasic,
        insurancePremiumRate: parsedPremium,
      };

      await profileApi.updateProfile({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        company: user.businessName || '',
        currency: user.currency || 'INR',
        ...(user.timezone && user.timezone !== 'PST' && user.timezone !== 'EST' && user.timezone !== 'GMT' && user.timezone !== 'GST' && user.timezone !== 'SGT'
          ? { timezone: user.timezone }
          : {}),
        avatarUrl: user.avatar || '',
        notifications: user.notifications || { ...DEFAULT_USER_NOTIFICATION_PREFS },
        ...nextBilling,
      });

      updateUser({ billing: nextBilling });
      toast.success('Tax & invoice settings saved!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save tax & invoice settings.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-4 md:p-5">
        <div className="border-edge flex items-center justify-between gap-2 border-b pb-2">
          <div className="flex items-center gap-2">
            <ReceiptText className="text-brand h-4.5 w-4.5" />
            <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Tax, GST &amp; Invoice Settings
            </h3>
          </div>
          <span
            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
              taxEnabled
                ? 'bg-success-tint text-success border-success-border'
                : 'bg-neutral-status-tint text-neutral-status border-neutral-status-border'
            }`}
          >
            {taxEnabled ? `${taxName || 'GST'} ${taxRate}% On` : 'Tax Off'}
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {/* Tax Enable Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={taxEnabled}
            onClick={() => setTaxEnabled((prev) => !prev)}
            className="bg-surface-field border-edge hover:border-edge-strong flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border p-3.5 text-left transition-colors"
          >
            <div>
              <span className="text-ink block text-sm font-semibold">Apply Tax / GST on Bookings</span>
              <span className="text-ink-muted text-xs">
                Rental rates are GST-exclusive — when enabled, tax is added on top of the subtotal
                and itemized on PDF invoices.
              </span>
            </div>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                taxEnabled ? 'bg-brand' : 'bg-edge-strong'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  taxEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <Input
              label="Tax Label"
              placeholder="e.g. GST, VAT, Tax"
              value={taxName}
              onChange={(e) => setTaxName(e.target.value)}
            />
            <Input
              label="Tax Rate (%)"
              type="number"
              min="0"
              max="100"
              step="any"
              placeholder="e.g. 18"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
            />
            <Input
              label="GSTIN / Tax ID (Optional)"
              placeholder="e.g. 22AAAAA0000A1Z5"
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <SelectInput
              label="Shop State (for GST split)"
              value={businessState}
              onChange={(e) => setBusinessState(e.target.value)}
              options={[
                { value: '', label: 'Not set' },
                ...INDIAN_STATES.map((s) => ({
                  value: s.name,
                  label: `${s.name} (${s.code})`,
                })),
              ]}
            />
            <div>
              <Input
                label="SAC Code (Optional)"
                placeholder="Enter code from your CA"
                value={sacCode}
                onChange={(e) => setSacCode(e.target.value.replace(/\s+/g, ''))}
              />
              <p className="text-ink-muted mt-1 text-[11px]">
                Digits only. Shown on GST invoices only when set.
              </p>
            </div>
            <div>
              <Input
                label="Invoice Contact Email (Optional)"
                type="email"
                placeholder="billing@yourshop.com"
                value={businessEmail}
                onChange={(e) => setBusinessEmail(e.target.value)}
              />
              <p className="text-ink-muted mt-1 text-[11px]">
                Shown on customer invoices. Leave blank to omit email.
              </p>
            </div>
          </div>

          {taxEnabled && !resolveGstState(businessState, taxId) && (
            <div
              role="status"
              className="border-warning-border bg-warning-tint text-warning rounded-xl border px-3.5 py-2.5 text-xs"
            >
              Set <strong>Shop State</strong> to split GST into CGST + SGST (intra-state) or IGST
              (inter-state) on invoices. Until set, invoices show a single GST line.
            </div>
          )}

          <div className="border-edge grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2 md:grid-cols-4">
            <Input
              label={`Delivery Fee (${currencySymbol})`}
              type="number"
              min="0"
              step="any"
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
            />
            <Input
              label={`Default Deposit (${currencySymbol})`}
              type="number"
              min="0"
              step="any"
              value={securityDeposit}
              onChange={(e) => setSecurityDeposit(e.target.value)}
            />
            <Input
              label={`Basic Protection (${currencySymbol}/d)`}
              type="number"
              min="0"
              step="any"
              value={basicRate}
              onChange={(e) => setBasicRate(e.target.value)}
            />
            <Input
              label={`Premium Protection (${currencySymbol}/d)`}
              type="number"
              min="0"
              step="any"
              value={premiumRate}
              onChange={(e) => setPremiumRate(e.target.value)}
            />
          </div>

          <div className="border-edge grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-3">
            <Input
              label="Invoice Prefix"
              placeholder="INV"
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value)}
            />
            <Input
              label="Business Address (for PDF)"
              placeholder="Street, City, State, PIN"
              className="sm:col-span-2"
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <Input
                label="Business Logo URL (for PDF & Live Invoices)"
                placeholder="https://... or upload a logo"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
              />
            </div>
            <FileUploadButton
              bucket="avatars"
              label="Upload Logo"
              onUploaded={(url) => setLogoUrl(url)}
            />
            {logoUrl && (
              <img
                src={logoUrl}
                alt="Business logo preview"
                className="border-edge bg-surface h-[42px] w-[42px] rounded-xl border object-contain p-1"
              />
            )}
          </div>

          <Textarea
            label="Invoice Footer Terms (Optional)"
            rows={2}
            placeholder="e.g. Security deposit refunded within 24 hours of safe return. Late returns charged at daily rate."
            value={invoiceTerms}
            onChange={(e) => setInvoiceTerms(e.target.value)}
          />

          <div className="flex justify-end">
            <Button type="submit" variant="primary" loading={saving} className="w-full sm:w-auto">
              Save Billing &amp; Tax Settings
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

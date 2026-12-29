/**
 * Config-driven legal & operator identity details.
 * Owner sets VITE_* env vars in Vercel/hosting once confirmed — never invent legal facts.
 */
function readEnv(key: string): string {
  const val = (import.meta.env as Record<string, string | undefined>)[key];
  return typeof val === 'string' ? val.trim() : '';
}

export const LEGAL_CONFIG = {
  /** Custom production domain (falls back to current Vercel URL until custom domain is live). */
  siteUrl: readEnv('VITE_SITE_URL') || 'https://rentive-phi.vercel.app',
  /** Verified business support email (falls back to current inbox until domain email is live). */
  supportEmail: readEnv('VITE_SUPPORT_EMAIL') || 'rentive.hub@gmail.com',
  /** Registered legal entity / proprietor name — must be supplied by owner. */
  entityName: readEnv('VITE_LEGAL_ENTITY_NAME') || '[OWNER TO CONFIRM: Legal Entity Name]',
  /** Registered business address — must be supplied by owner. */
  businessAddress:
    readEnv('VITE_LEGAL_ADDRESS') || '[OWNER TO CONFIRM: Registered Business Address]',
  /** GSTIN (or mark not registered) — must be confirmed with CA/owner. */
  gstin: readEnv('VITE_LEGAL_GSTIN') || '[OWNER TO CONFIRM: GSTIN / Registration Status]',
  /** Governing law & jurisdiction — must be confirmed by legal counsel/owner. */
  jurisdiction:
    readEnv('VITE_LEGAL_JURISDICTION') || '[OWNER TO CONFIRM: Governing Law & Jurisdiction]',
  /** True when any required legal placeholder has not been supplied yet. */
  hasPendingPlaceholders:
    !readEnv('VITE_LEGAL_ENTITY_NAME') ||
    !readEnv('VITE_LEGAL_ADDRESS') ||
    !readEnv('VITE_LEGAL_GSTIN') ||
    !readEnv('VITE_LEGAL_JURISDICTION'),
} as const;

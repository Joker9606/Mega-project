export interface SiteConfig {
  brandName: string;
  contactEmail: string;
  contactPhone: string;
  copyrightYear: number;
}

export const SITE_CONFIG: SiteConfig = {
  brandName: 'Smart Neighborhood Help Network',
  // Leave empty until a real support email and business phone number are provided.
  contactEmail: '',
  contactPhone: '',
  copyrightYear: 2026,
};

import type { CategoryId } from '../data/servicesData';

interface CategoryIconProps {
  categoryId: CategoryId;
  className?: string;
}

/**
 * Multi-tone illustrative SVG icons for each Smart Neighborhood Help Network category.
 */
export function CategoryIcon({
  categoryId,
  className = 'h-10 w-10',
}: CategoryIconProps) {
  switch (categoryId) {
    case 'plumbing':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M12 22h16a6 6 0 0 1 6 6v4h-6v-4H12v-6Z" fill="#0284C7" />
          <rect x="17" y="13" width="6" height="9" rx="2" fill="#38BDF8" />
          <rect x="13" y="11" width="14" height="4" rx="2" fill="#0369A1" />
          <path
            d="M31 35c2 2.5 3 4.3 3 5.8a3 3 0 0 1-6 0c0-1.5 1-3.3 3-5.8Z"
            fill="#7DD3FC"
          />
        </svg>
      );

    case 'electrical':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="14" fill="#FEF3C7" />
          <path
            d="M26 10 15 26h8l-2 12 12-16h-8l1-12Z"
            fill="#F59E0B"
            stroke="#D97706"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'carpentry':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M15 14h18l3 6H12l3-6Z" fill="#EA580C" />
          <rect x="21" y="20" width="6" height="18" rx="2" fill="#9A3412" />
          <path d="M12 31h24v5a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2v-5Z" fill="#FDBA74" />
          <circle cx="18" cy="34.5" r="1.5" fill="#7C2D12" />
          <circle cx="30" cy="34.5" r="1.5" fill="#7C2D12" />
        </svg>
      );

    case 'painting':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="11" y="10" width="22" height="10" rx="3" fill="#4F46E5" />
          <path
            d="M33 15h3a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H24a2 2 0 0 0-2 2v4"
            stroke="#475569"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect x="19" y="29" width="6" height="11" rx="2" fill="#F59E0B" />
          <path d="M11 20h22v3H11z" fill="#A5B4FC" />
        </svg>
      );

    case 'cleaning':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="14" y="21" width="16" height="17" rx="5" fill="#0D9488" />
          <circle cx="22" cy="30" r="4.2" fill="#CCFBF1" />
          <path
            d="M28 24h5c2 0 3.5-1.5 3.5-3.5V12"
            stroke="#115E59"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect x="31" y="9" width="10" height="4" rx="1.5" fill="#5EEAD4" />
          <path
            d="m14 11 1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5 1.5-3Z"
            fill="#2DD4BF"
          />
        </svg>
      );

    case 'cooking':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M11 24h26v7a8 8 0 0 1-8 8H19a8 8 0 0 1-8-8v-7Z" fill="#E11D48" />
          <rect x="9" y="21" width="30" height="4" rx="2" fill="#9F1239" />
          <path
            d="M18 16c0-2 2-3 2-5M24 16c0-2 2-3 2-5M30 16c0-2 2-3 2-5"
            stroke="#FB7185"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M16 29h16" stroke="#FFE4E6" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'ac-appliance':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="12" width="32" height="15" rx="3.5" fill="#2563EB" />
          <rect x="12" y="21" width="24" height="3" rx="1.5" fill="#DBEAFE" />
          <circle cx="34" cy="16.5" r="1.5" fill="#93C5FD" />
          <path
            d="M16 31c0 2.5-2 3.5-2 6M24 31c0 2.5-2 3.5-2 6M32 31c0 2.5-2 3.5-2 6"
            stroke="#38BDF8"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'masonry':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="9" y="28" width="14" height="8" rx="1.5" fill="#78716C" />
          <rect x="25" y="28" width="14" height="8" rx="1.5" fill="#A8A29E" />
          <rect x="17" y="18" width="14" height="8" rx="1.5" fill="#57534E" />
          <path d="M11 13h26" stroke="#D6D3D1" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'driver':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="14" stroke="#334155" strokeWidth="3.5" fill="#F1F5F9" />
          <circle cx="24" cy="24" r="4" fill="#1E293B" />
          <path d="M11 22h26M24 28v10" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'gardening':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M15 28h18l-2.5 11h-13L15 28Z" fill="#B45309" />
          <rect x="13" y="25" width="22" height="4" rx="1.5" fill="#D97706" />
          <path
            d="M24 25V14M24 18c-5.5 0-9-3.2-9-8 5.2 0 9 3 9 8ZM24 21c5.5 0 9-3.2 9-8-5.2 0-9 3-9 8Z"
            fill="#10B981"
            stroke="#047857"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'elder-care':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="14" fill="#FCE7F3" />
          <path
            d="M24 34s-9-5.4-9-11.4a5.1 5.1 0 0 1 9-3.2 5.1 5.1 0 0 1 9 3.2C33 28.6 24 34 24 34Z"
            fill="#DB2777"
          />
          <path d="M24 21v6M21 24h6" stroke="#FDF2F8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'vehicle-care':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M10 26l4-9h20l4 9v8H10v-8Z" fill="#0891B2" />
          <rect x="15" y="19" width="18" height="6" rx="1.5" fill="#CFFAFE" />
          <circle cx="16" cy="34" r="4" fill="#1E293B" />
          <circle cx="32" cy="34" r="4" fill="#1E293B" />
          <circle cx="16" cy="34" r="1.6" fill="#E2E8F0" />
          <circle cx="32" cy="34" r="1.6" fill="#E2E8F0" />
        </svg>
      );

    case 'tailoring':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="33" r="5" stroke="#9333EA" strokeWidth="2.5" fill="#F3E8FF" />
          <circle cx="32" cy="33" r="5" stroke="#9333EA" strokeWidth="2.5" fill="#F3E8FF" />
          <path
            d="M19 29 31 12M29 29 17 12"
            stroke="#7E22CE"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="24" cy="21.5" r="1.8" fill="#A855F7" />
        </svg>
      );

    case 'laundry':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M14 14h20l3 7-5 2v13H16V23l-5-2 3-7Z"
            fill="#65A30D"
          />
          <path d="M20 14a4 4 0 0 0 8 0" stroke="#ECFCCB" strokeWidth="2.2" />
        </svg>
      );

    case 'pest-control':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M24 9 36 14v9c0 8.5-5.2 14.2-12 16-6.8-1.8-12-7.5-12-16v-9L24 9Z"
            fill="#7C3AED"
          />
          <path
            d="M24 14v20M18 22h12M19 27h10"
            stroke="#EDE9FE"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="24" cy="18" r="2.5" fill="#DDD6FE" />
        </svg>
      );

    case 'moving-help':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="18" width="22" height="17" rx="3" fill="#C026D3" />
          <path d="M16 18v-4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v4" stroke="#701A75" strokeWidth="2.5" />
          <rect x="14" y="24" width="14" height="3" rx="1.5" fill="#F5D0FE" />
          <circle cx="16" cy="38" r="3" fill="#334155" />
          <circle cx="28" cy="38" r="3" fill="#334155" />
          <path d="M32 28h6l2 7h-8v-7Z" fill="#E879F9" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="9" y="9" width="30" height="30" rx="8" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="2" />
          <path d="M17 24h14M24 17v14" stroke="#2563EB" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
  }
}

interface PromoArtworkProps {
  promoId: string;
}

/**
 * Clean decorative visual motif displayed on the right side of each promo card.
 */
export function PromoArtwork({ promoId }: PromoArtworkProps) {
  switch (promoId) {
    case 'promo-plumbing':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <path d="M40 58h36a10 10 0 0 1 10 10v8H74v-8H40V58Z" fill="#BAE6FD" />
          <rect x="50" y="38" width="12" height="20" rx="3" fill="#7DD3FC" />
          <rect x="42" y="34" width="28" height="7" rx="3" fill="white" fillOpacity="0.9" />
          <path d="M80 82c4 5 6 8.5 6 11.5a6 6 0 0 1-12 0c0-3 2-6.5 6-11.5Z" fill="#E0F2FE" />
        </svg>
      );
    case 'promo-electrical':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <path
            d="M74 26 48 64h18l-4 30 30-38H74V26Z"
            fill="#FDE68A"
            stroke="white"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'promo-carpenter':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <path d="M46 42h44l7 13H39l7-13Z" fill="#FED7AA" />
          <rect x="61" y="55" width="14" height="36" rx="4" fill="#FDBA74" />
          <rect x="40" y="76" width="56" height="14" rx="4" fill="white" fillOpacity="0.9" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <rect x="44" y="42" width="52" height="44" rx="8" fill="#CCFBF1" fillOpacity="0.92" />
          <path d="M52 54h36M52 64h24" stroke="#0F766E" strokeWidth="3.5" strokeLinecap="round" />
          <path d="m88 26 2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5 2.5-5.5Z" fill="#FDE047" />
        </svg>
      );
  }
}

interface ServiceCardArtworkProps {
  categoryId: CategoryId;
  serviceId?: string;
}

/**
 * Service-specific circular artwork displayed on the bottom-right of every service card.
 */
export function ServiceCardArtwork({
  categoryId,
  serviceId,
}: ServiceCardArtworkProps) {
  // Specialized artwork for distinct sub-services sharing a category
  if (serviceId === 'svc-locksmith') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
        <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
        <path
          d="M57 52v-8a13 13 0 0 1 26 0v8"
          stroke="#FED7AA"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <rect x="48" y="52" width="44" height="34" rx="8" fill="#FFEDD5" fillOpacity="0.95" />
        <circle cx="70" cy="66" r="5" fill="#9A3412" />
        <rect x="67.5" y="68" width="5" height="9" rx="2" fill="#9A3412" />
      </svg>
    );
  }

  if (serviceId === 'svc-ro-technician') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
        <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
        <path
          d="M70 28c11 14 20 26 20 37a20 20 0 0 1-40 0c0-11 9-23 20-37Z"
          fill="#BAE6FD"
          fillOpacity="0.95"
        />
        <path
          d="M62 67a9 9 0 0 0 9 9"
          stroke="#0369A1"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path d="m88 30 2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4Z" fill="#E0F2FE" />
      </svg>
    );
  }

  if (serviceId === 'svc-gas-stove') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
        <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
        <rect x="42" y="66" width="56" height="16" rx="5" fill="#DBEAFE" fillOpacity="0.95" />
        <circle cx="56" cy="74" r="3" fill="#1D4ED8" />
        <circle cx="84" cy="74" r="3" fill="#1D4ED8" />
        <path
          d="M70 33c6 7 10 13 10 19a10 10 0 0 1-20 0c0-6 4-12 10-19Z"
          fill="#FDE68A"
        />
        <path
          d="M70 43c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10Z"
          fill="#F97316"
        />
      </svg>
    );
  }

  if (serviceId === 'svc-welder') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
        <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
        <rect x="44" y="40" width="52" height="40" rx="5" stroke="#E2E8F0" strokeWidth="4" />
        <path d="M57 40v40M70 40v40M83 40v40" stroke="#CBD5E1" strokeWidth="3.5" />
        <path d="M44 60h52" stroke="#F8FAFC" strokeWidth="3.5" />
        <path d="m88 28 2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5 2.5-5Z" fill="#FDE047" />
      </svg>
    );
  }

  if (serviceId === 'svc-babysitter') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
        <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
        <circle cx="70" cy="54" r="16" fill="#FCE7F3" fillOpacity="0.95" />
        <circle cx="64.5" cy="53" r="2" fill="#9D174D" />
        <circle cx="75.5" cy="53" r="2" fill="#9D174D" />
        <path d="M65 59c2.5 2.5 7.5 2.5 10 0" stroke="#9D174D" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M67 38c0-3 3-5 5-3 2-2 5 0 4 3" stroke="#FBCFE8" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M50 84c3-9 10-13 20-13s17 4 20 13" fill="#FBCFE8" fillOpacity="0.9" />
      </svg>
    );
  }

  if (serviceId === 'svc-errand-runner') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
        <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
        <path
          d="M46 48h48l-5 36H51l-5-36Z"
          fill="#F3E8FF"
          fillOpacity="0.95"
        />
        <path
          d="M58 48v-6a12 12 0 0 1 24 0v6"
          stroke="#E9D5FF"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <circle cx="62" cy="64" r="3" fill="#7E22CE" />
        <circle cx="78" cy="64" r="3" fill="#7E22CE" />
      </svg>
    );
  }

  switch (categoryId) {
    case 'plumbing':
      return <PromoArtwork promoId="promo-plumbing" />;
    case 'electrical':
      return <PromoArtwork promoId="promo-electrical" />;
    case 'carpentry':
      return <PromoArtwork promoId="promo-carpenter" />;
    case 'cleaning':
      return <PromoArtwork promoId="promo-cleaner" />;

    case 'painting':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <rect x="44" y="34" width="44" height="18" rx="5" fill="#E0E7FF" fillOpacity="0.95" />
          <path
            d="M88 43h6a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4H70a4 4 0 0 0-4 4v8"
            stroke="#C7D2FE"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <rect x="60" y="70" width="12" height="20" rx="4" fill="#FDE68A" />
        </svg>
      );

    case 'cooking':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <path d="M44 58h52v14a16 16 0 0 1-16 16H60a16 16 0 0 1-16-16V58Z" fill="#FFE4E6" fillOpacity="0.95" />
          <rect x="40" y="52" width="60" height="7" rx="3.5" fill="#FECDD3" />
          <path
            d="M58 43c0-4 4-6 4-10M70 43c0-4 4-6 4-10M82 43c0-4 4-6 4-10"
            stroke="#FDA4AF"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'ac-appliance':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <rect x="40" y="38" width="60" height="28" rx="6" fill="#DBEAFE" fillOpacity="0.95" />
          <rect x="48" y="55" width="44" height="5" rx="2.5" fill="#1D4ED8" />
          <circle cx="88" cy="46" r="2.5" fill="#2563EB" />
          <path
            d="M55 73c0 5-4 7-4 12M70 73c0 5-4 7-4 12M85 73c0 5-4 7-4 12"
            stroke="#BAE6FD"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'masonry':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <rect x="42" y="64" width="26" height="16" rx="3" fill="#E7E5E4" fillOpacity="0.95" />
          <rect x="72" y="64" width="26" height="16" rx="3" fill="#D6D3D1" fillOpacity="0.95" />
          <rect x="57" y="44" width="26" height="16" rx="3" fill="#F5F5F4" fillOpacity="0.95" />
          <path d="M44 34h52" stroke="#D6D3D1" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case 'driver':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <circle cx="70" cy="60" r="26" stroke="#E2E8F0" strokeWidth="6" fill="#F8FAFC" fillOpacity="0.18" />
          <circle cx="70" cy="60" r="7" fill="#F8FAFC" />
          <path d="M46 56h48M70 67v20" stroke="#E2E8F0" strokeWidth="5.5" strokeLinecap="round" />
        </svg>
      );

    case 'gardening':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <path d="M52 66h36l-5 22H57l-5-22Z" fill="#FDE68A" fillOpacity="0.95" />
          <rect x="48" y="60" width="44" height="7" rx="3" fill="#FCD34D" />
          <path
            d="M70 60V40M70 46c-10 0-17-6-17-15 10 0 17 5.5 17 15ZM70 52c10 0 17-6 17-15-10 0-17 5.5-17 15Z"
            fill="#A7F3D0"
            stroke="#ECFDF5"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'elder-care':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <path
            d="M70 84s-21-12.5-21-26.5a12 12 0 0 1 21-7.5 12 12 0 0 1 21 7.5C91 71.5 70 84 70 84Z"
            fill="#FBCFE8"
            fillOpacity="0.95"
          />
          <path d="M70 54v14M63 61h14" stroke="#9D174D" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case 'vehicle-care':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <path d="M42 63l8-17h40l8 17v15H42V63Z" fill="#CFFAFE" fillOpacity="0.95" />
          <rect x="52" y="50" width="36" height="11" rx="3" fill="#0E7490" />
          <circle cx="54" cy="78" r="7.5" fill="#0F172A" />
          <circle cx="86" cy="78" r="7.5" fill="#0F172A" />
          <circle cx="54" cy="78" r="3" fill="#E2E8F0" />
          <circle cx="86" cy="78" r="3" fill="#E2E8F0" />
        </svg>
      );

    case 'tailoring':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <circle cx="54" cy="76" r="10" stroke="#F3E8FF" strokeWidth="4.5" fill="white" fillOpacity="0.2" />
          <circle cx="86" cy="76" r="10" stroke="#F3E8FF" strokeWidth="4.5" fill="white" fillOpacity="0.2" />
          <path
            d="M60 68 83 34M80 68 57 34"
            stroke="#E9D5FF"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="70" cy="53" r="3.5" fill="#FDE047" />
        </svg>
      );

    case 'laundry':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <path
            d="M50 38h40l6 13-10 4v29H54V55l-10-4 6-13Z"
            fill="#ECFCCB"
            fillOpacity="0.95"
          />
          <path d="M62 38a8 8 0 0 0 16 0" stroke="#4D7C0F" strokeWidth="4" />
        </svg>
      );

    case 'pest-control':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <path
            d="M70 30 94 40v18c0 16-10 27-24 31-14-4-24-15-24-31V40l24-10Z"
            fill="#EDE9FE"
            fillOpacity="0.95"
          />
          <path
            d="M70 43v34M58 56h24M60 66h20"
            stroke="#5B21B6"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'moving-help':
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <rect x="44" y="46" width="42" height="32" rx="6" fill="#FAE8FF" fillOpacity="0.95" />
          <path d="M56 46v-7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v7" stroke="#F0ABFC" strokeWidth="4.5" />
          <rect x="52" y="58" width="26" height="5" rx="2.5" fill="#86198F" />
          <circle cx="55" cy="83" r="5.5" fill="#F5D0FE" />
          <circle cx="77" cy="83" r="5.5" fill="#F5D0FE" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
          <circle cx="70" cy="60" r="44" fill="white" fillOpacity="0.14" />
          <rect x="42" y="34" width="52" height="52" rx="14" fill="white" fillOpacity="0.92" />
          <path d="M56 60h24M68 48v24" stroke="#2563EB" strokeWidth="6" strokeLinecap="round" />
        </svg>
      );
  }
}

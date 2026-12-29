// The product and the organisation behind it, shared with the admin console and the mobile app.

/** The product's name, the same in every interface language. */
export const PRODUCT = 'Daily Vedic Life';
export const ORG = { bn: 'বাংলাদেশ অগ্নিবীর', en: 'Bangladesh Agniveer', hi: 'बांग्लादेश अग्निवीर' } as const;
/** Bangladesh Agniveer's own wording (Bangla on its logo and site, English on its YouTube). */
export const ORG_TAGLINE = { bn: 'সত্য প্রকাশে নির্ভীক সৈনিক', en: 'Fearless Knights of Truth' } as const;

export const BRAND = {
  logo: '/logo.svg',
  orgLogo: '/agniveer-logo.jpg',
  orgUrl: 'https://agniveerbangla.org',
  title: `${PRODUCT} · ${ORG.en}`,
  description: `${PRODUCT} by ${ORG.en}: daily upasona, sandhya, pranayam, Gita, Sanskrit and panjika. ${ORG_TAGLINE.bn} · ${ORG_TAGLINE.en}.`,
} as const;

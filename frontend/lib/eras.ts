export const ERAS = ["Ancient", "Medieval", "Renaissance", "Enlightenment", "Modern", "Contemporary", "Eastern"];

/** Scraped eras include noise such as "Master Kong"; show only ones we can browse. */
export const knownEra = (era: string | null) => (era && ERAS.includes(era) ? era : null);

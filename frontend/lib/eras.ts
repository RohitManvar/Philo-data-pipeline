export const ERAS = ["Ancient", "Medieval", "Renaissance", "Early Modern", "Modern", "Contemporary"];

/** Scraped eras include noise such as "Master Kong"; show only ones we can browse. */
export const knownEra = (era: string | null) => (era && ERAS.includes(era) ? era : null);

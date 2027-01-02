/** Rules for the hardware news list (`newHardwareWatchlist`) that `sync-ai-data.mjs` fills from Google News. */

const RENTAL = /대여|임대|렌탈|\brent(?:al|als|ing)?\b/i;
const HOURLY_PRICE = /(?:[$₩€]\s?[\d.,]+|[\d.,]+\s?(?:원|달러))\s?(?:\/|per |an? )\s?(?:시간|hours?|hr)|시간당\s?[$₩€\d]/i;

/** "RTX 5090 대여, $0.66/시간부터" is a seller's offer. News about the rental market has no hourly price tag. */
export function isRentalAd(title) {
  return RENTAL.test(title) && HOURLY_PRICE.test(title);
}

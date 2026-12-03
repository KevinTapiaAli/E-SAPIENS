import type { CoursePlanOffer } from "@esapiens/contracts";
import { isRecord } from "@/shared/api/public-api";

const amount = new Intl.NumberFormat("es-BO", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(price: string, currency: string) {
  return `${amount.format(Number(price))} ${currency}`;
}

export function offerPrice(offers: readonly CoursePlanOffer[] = []) {
  if (!offers.length) return "Precio no disponible";
  if (offers.length === 1 && Number(offers[0].price) === 0) return "Gratis";
  const minimums = new Map<string, string>();
  for (const offer of offers) {
    const prior = minimums.get(offer.currency);
    if (prior === undefined || Number(offer.price) < Number(prior)) {
      minimums.set(offer.currency, offer.price);
    }
  }
  const prices = [...minimums].map(([currency, price]) =>
    formatPrice(price, currency),
  );
  return offers.length > 1 ? `Desde ${prices.join(" · ")}` : prices[0];
}

export function validOffers(
  value: unknown,
): value is CoursePlanOffer[] | undefined {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.every(
        (offer: unknown) =>
          isRecord(offer) &&
          typeof offer.id === "string" &&
          typeof offer.name === "string" &&
          typeof offer.price === "string" &&
          /^\d+\.\d{2}$/.test(offer.price) &&
          (offer.currency === "BOB" || offer.currency === "USD") &&
          typeof offer.days === "number",
      ))
  );
}

export const setupServicePriceUsd: number | null = null;

export const formatSetupServicePrice = (amountUsd: number): string =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(amountUsd) ? 0 : 2,
    maximumFractionDigits: Number.isInteger(amountUsd) ? 0 : 2,
  }).format(amountUsd);

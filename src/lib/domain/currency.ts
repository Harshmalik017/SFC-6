export const CRORE_UNIT = "₹ Cr.";
export const MONEY_SCALE: Readonly<Record<string, number>> = {
  "₹": 1,
  "₹ thousand": 1000,
  "₹ lakh": 100000,
  [CRORE_UNIT]: 10000000,
};

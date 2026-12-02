import { BadgeIndianRupee, Building2, Construction, Hourglass, Landmark, Layers, Percent, Scale, ShieldCheck, UserCog, Users, Wallet } from "lucide-react";
import type { Cat } from "../model";

export const CATEGORY_ICONS: Record<Cat, typeof Users> = { "Demography & Profile": Users, "Revenue & Receipts": BadgeIndianRupee, "Expenditure & Utilisation": Wallet, "Key Percentages": Percent, "Grants (SFC / CFC)": Landmark, "Government Schemes": Layers, "Infrastructure & Services": Construction, "Human Resources": UserCog, "Liabilities & Assets": Scale, Liabilities: Scale, Assets: Building2, Dues: Hourglass, "Audit & Governance": ShieldCheck };
export const CATEGORY_LABELS: Record<Cat, string> = {
  "Demography & Profile": "Population and basic details",
  "Revenue & Receipts": "Income and funds received",
  "Expenditure & Utilisation": "Spending and use of funds",
  "Key Percentages": "Key financial percentages",
  "Grants (SFC / CFC)": "State and Central Finance Commission grants",
  "Government Schemes": "Government schemes",
  "Infrastructure & Services": "Infrastructure and services",
  "Human Resources": "Staff and administration",
  "Liabilities & Assets": "Outstanding payments and assets",
  Liabilities: "Liabilities",
  Assets: "Assets",
  Dues: "Dues",
  "Audit & Governance": "Audit and accountability",
};

import { BadgeIndianRupee, Building2, Construction, Hourglass, Landmark, Layers, Percent, Scale, ShieldCheck, UserCog, Users, Wallet } from "lucide-react";
import type { SectionCategory } from "../summary-model";

export const CATEGORY_ICONS: Record<SectionCategory, typeof Users> = { "Demography & Profile": Users, "Revenue & Receipts": BadgeIndianRupee, "Expenditure & Utilisation": Wallet, "Income & Spending": BadgeIndianRupee, "Key Percentages": Percent, "Grants (SFC / CFC)": Landmark, "Government Schemes": Layers, "Infrastructure & Services": Construction, "Human Resources": UserCog, "Liabilities & Assets": Scale, Liabilities: Scale, Assets: Building2, Dues: Hourglass, "Audit & Governance": ShieldCheck };
export { CATEGORY_LABELS } from "../headings";

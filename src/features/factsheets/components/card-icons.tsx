import {
  Baby, Bath, BadgeIndianRupee, BriefcaseBusiness, Building2, Droplets, Factory, GraduationCap, Hammer, HeartPulse, Hospital, House, Landmark, Lightbulb,
  Map, PawPrint, Percent, Pill, RadioTower, Recycle, Route, Ruler, School, Stethoscope, Store, TreePine, User, UserCheck, UserRound,
  Users, UsersRound, Utensils, Wallet, Hash,
} from "lucide-react";

const ICONS = {
  baby: Baby, bath: Bath, rupee: BadgeIndianRupee, building: Building2, water: Droplets, factory: Factory, education: GraduationCap,
  health: HeartPulse, hospital: Hospital, house: House, landmark: Landmark, light: Lightbulb, map: Map, animal: PawPrint, percent: Percent,
  pill: Pill, tower: RadioTower, waste: Recycle, route: Route, ruler: Ruler, school: School, doctor: Stethoscope, store: Store, tree: TreePine,
  male: User, member: UserCheck, female: UserRound, people: Users, groups: UsersRound, wallet: Wallet, count: Hash,
  work: Hammer, livelihood: BriefcaseBusiness, meal: Utensils,
} as const;
type IconKey = keyof typeof ICONS;

// The first matching rule wins; the card label is tried before its section title (English or Hindi).
const RULES: [RegExp, IconKey][] = [
  [/female|महिला|स्त्री/i, "female"],
  [/\bmale\b|पुरु?ष/i, "male"],
  [/mgnrega|nrega|मनरेगा/i, "work"],
  [/awas|housing|आवास/i, "house"],
  [/livelihood|nrlm|आजीविका/i, "livelihood"],
  [/mid.?day|meal|पोषण|भोजन/i, "meal"],
  [/medical college|nursing|चिकित्सा महाविद्यालय/i, "doctor"],
  [/hospital|अस्पताल/i, "hospital"],
  [/health cent|anm|चिकित्सा|स्वास्थ्य/i, "health"],
  [/pharmac|medicine|दवा/i, "pill"],
  [/school|पाठशाला|विद्यालय|intermediate|इण्टर/i, "school"],
  [/college|degree|institute|महाविद्यालय|शिक्षण|education/i, "education"],
  [/toilet|sanitation|शौचालय|स्वच्छता/i, "bath"],
  [/waste|sewage|कचरा|अपशिष्ट|\bstp\b/i, "waste"],
  [/street.?light|मार्ग प्रकाश|lamp/i, "light"],
  [/hand.?pump|pipeline|water|पेयजल/i, "water"],
  [/\broad\b|bridge|सड़क|पुल|\bkm\b/i, "route"],
  [/mobile tower|टावर/i, "tower"],
  [/shop|market|haat|दुकान|हाट|बाजार/i, "store"],
  [/enterprise|industr|उद्योग/i, "factory"],
  [/veterinary|livestock|animal|पशु/i, "animal"],
  [/building|bhawan|secretariat|barat|भवन/i, "building"],
  [/household|families|परिवार|slum|मलिन/i, "house"],
  [/elected|member|सदस्य/i, "member"],
  [/\bwards?\b|constituenc|वार्ड|निर्वाचन/i, "landmark"],
  [/panchayats?\b|villages?|ग्राम/i, "tree"],
  [/child|baby|बच्च/i, "baby"],
  [/\barea\b|\bland\b|hectare|क्षेत्रफल|भूमि/i, "map"],
  [/scheduled|\bsc\b|\bst\b|obc|caste|tribe|backward|अनुसूचित|पिछड़ा/i, "groups"],
  [/population|जनसंख्या/i, "people"],
  [/salary|grant|fund|income|receipt|expenditure|amount|धनराशि|अनुदान/i, "rupee"],
];

function iconKey(label: string, title: string | undefined, unit: string): IconKey {
  const found = RULES.find(([pattern]) => pattern.test(label)) ?? RULES.find(([pattern]) => pattern.test(title ?? ""));
  if (found) return found[1];
  if (unit === "%") return "percent";
  if (unit === "₹") return "rupee";
  if (unit.startsWith("₹")) return "wallet";
  if (unit === "km") return "route";
  if (unit === "hectare" || unit === "sq m") return "ruler";
  if (unit === "sq km") return "map";
  return "count";
}

export function CardIcon({ label, title, unit, className }: { label: string; title?: string; unit: string; className?: string }) {
  const Icon = ICONS[iconKey(label, title, unit)];
  return <Icon aria-hidden="true" className={className} />;
}

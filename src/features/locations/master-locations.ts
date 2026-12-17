import "server-only";
import { PrapatraApiError } from "@/lib/api/errors";
import type { NikayType, PrapatraEntity } from "@/lib/api/prapatra-types";
import { apiEntityPath, apiIdentity, districtLocationKey, locationSlug, nikayLabel } from "./api-locations";
import type { DistrictDirectory } from "./district-directory";
import master from "./master-directory.json";

export type MasterLocationType = "kshetra-panchayat" | "gram-panchayat" | "nagar-nikay";
type MasterLocation = { type: MasterLocationType; name: string; district: string; ambiguous: boolean; nikayType?: NikayType };

const districts = new Map(master.map((entry) => [districtLocationKey(entry.district[1]), entry]));
export const masterDistrictNames = master.map(({ district }) => district[1]).sort((a, b) => a.localeCompare(b, "en-IN"));
export const masterDistrictName = (name: string) => districts.get(districtLocationKey(name))?.district[1];
const sorted = <T extends { name: string }>(options: T[]) => options.sort((a, b) => a.name.localeCompare(b.name, "en-IN"));
const masterPath = (type: MasterLocationType, code: string, district: string) => `${apiEntityPath(type, code, district)}&directory=master`;

function requireDistrict(district: string) {
  const entry = districts.get(districtLocationKey(district));
  if (!entry) throw new PrapatraApiError(404, "DIRECTORY_NOT_FOUND", "This district is not in the location directory.");
  return entry;
}

const urbanTypes = new Map<string, NikayType>([
  ["np", "NAGAR_PANCHAYAT"], ["nagarpanchayat", "NAGAR_PANCHAYAT"], ["nagarpanchyat", "NAGAR_PANCHAYAT"],
  ["npp", "NAGAR_PALIKA_PARISHAD"], ["nagarpalikaparishad", "NAGAR_PALIKA_PARISHAD"],
  ["nn", "NAGAR_NIGAM"], ["mcorp", "NAGAR_NIGAM"], ["mco", "NAGAR_NIGAM"], ["nagarnigam", "NAGAR_NIGAM"],
]);

function urbanName(value: string, district: string) {
  const normalizeType = (type: string) => urbanTypes.get(type.toLowerCase().replace(/[\s.]/g, ""));
  let name = value;
  const suffix = /^(.*?)\s*(?:\(([^()]+)\)|\s+(NPP|NP|NN))$/i.exec(name);
  const suffixType = suffix && normalizeType(suffix[2] ?? suffix[3]);
  if (suffix && suffixType) return { name: suffix[1], nikayType: suffixType };
  const prefix = /^(?:ULB\s+)?(NPP|N\s*P|NN|Nagar Panch(?:ayat|yat)|Nagar Palika Parishad|Nagar Nigam|Municipal Council)[\s,.:/-]+(.+)$/i.exec(name)
    ?? /^(NPP)([A-Z].+)$/.exec(name);
  if (prefix) name = prefix[2].replace(/^(?:N\d{2}|N(?=\s))\s+/, "");
  const districtSuffix = /^(.*?)\s+-\s+(.+)$/.exec(name);
  if (districtSuffix && districtLocationKey(districtSuffix[2]) === districtLocationKey(district)) name = districtSuffix[1];
  return { name, nikayType: prefix ? normalizeType(prefix[1]) : undefined };
}

function urbanLabel(value: string, district: string) {
  const { name, nikayType } = urbanName(value, district);
  return nikayType ? `${name} (${nikayLabel(nikayType)})` : name;
}

export function loadDistrictDirectory(district: string): DistrictDirectory {
  const entry = requireDistrict(district);
  const districtName = entry.district[1];
  return {
    blocks: sorted(entry.blocks.map(({ location: [, name, code] }) => ({ name, slug: masterPath("kshetra-panchayat", code, districtName) }))),
    villages: sorted(entry.blocks.flatMap(({ location: [, , blockCode], villages }) =>
      villages.map(([, name, code]) => ({
        name,
        slug: masterPath("gram-panchayat", code, districtName),
        block: masterPath("kshetra-panchayat", blockCode, districtName),
      })))),
    urban: sorted(entry.urban.map(([name, code]) => ({ name: urbanLabel(name, districtName), slug: masterPath("nagar-nikay", code, districtName) }))),
  };
}

export function resolveMasterLocation(path: string): MasterLocation | undefined {
  if (new URLSearchParams(path.split("?")[1]).get("directory") !== "master") return undefined;
  const identity = apiIdentity(path);
  if (!identity?.district || identity.entityType === "jila-panchayat") {
    throw new PrapatraApiError(400, "BAD_REQUEST", "Select a local body from the location directory.");
  }
  const { entityType: type, entityId: code } = identity;
  const entry = requireDistrict(identity.district);
  const district = entry.district[1];
  if (type === "nagar-nikay") {
    const body = entry.urban.find(([, bodyCode]) => bodyCode === code);
    if (body) {
      const { name, nikayType } = urbanName(body[0], district);
      const ambiguous = entry.urban.filter(([raw]) => {
        const other = urbanName(raw, district);
        return locationSlug(other.name) === locationSlug(name) && (!other.nikayType || !nikayType || other.nikayType === nikayType);
      }).length !== 1;
      return { type, name, district, nikayType, ambiguous };
    }
  } else {
    const records = type === "kshetra-panchayat" ? entry.blocks.map(({ location }) => location)
      : entry.blocks.flatMap(({ villages }) => villages);
    const match = records.find(([, , recordCode]) => recordCode === code);
    if (match) return {
      type, name: match[1], district,
      ambiguous: records.filter(([, name]) => locationSlug(name) === locationSlug(match[1])).length !== 1,
    };
  }
  throw new PrapatraApiError(404, "DIRECTORY_NOT_FOUND", "This local body is not in the selected district. Select it again from the location directory.");
}

export function matchesMasterUrbanBody(location: MasterLocation, entity: PrapatraEntity) {
  const { name, nikayType } = urbanName(entity.name, location.district);
  const expectedType = location.nikayType ?? nikayType;
  return entity.entityType === location.type && locationSlug(name) === locationSlug(location.name) &&
    (!expectedType || entity.nikayType === expectedType) &&
    (!location.nikayType || !nikayType || nikayType === location.nikayType);
}

import type { SelectOption } from "@/components/ui/themed-select";

export type DistrictDirectory = {
  blocks: SelectOption[];
  villages: (SelectOption & { block: string })[];
  urban: SelectOption[];
};

function isOption(value: unknown): value is SelectOption {
  return typeof value === "object" && value !== null && "name" in value && typeof value.name === "string" &&
    "slug" in value && typeof value.slug === "string" && value.slug.startsWith("/factsheet/");
}

export function isDistrictDirectory(value: unknown): value is DistrictDirectory {
  return typeof value === "object" && value !== null &&
    "blocks" in value && Array.isArray(value.blocks) && value.blocks.every(isOption) &&
    "villages" in value && Array.isArray(value.villages) && value.villages.every((entry: unknown) =>
      isOption(entry) && "block" in entry && typeof entry.block === "string") &&
    "urban" in value && Array.isArray(value.urban) && value.urban.every(isOption);
}

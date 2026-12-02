import { ENTITY_DOMAINS } from "@/lib/domain/entity-domain";
import type {
  PrapatraEntityData,
  PrapatraResponse,
} from "@/lib/api/prapatra-types";

export type PrapatraQualityCheck = {
  id: string;
  status: "pass" | "warning";
  message: string;
};

export type PrapatraEntityQuality = {
  expectedForms: number;
  receivedForms: number;
  reportedValues: number;
  missingValues: number;
  notApplicableValues: number;
  checks: PrapatraQualityCheck[];
};

export function analysePrapatraEntity(data: PrapatraEntityData, requestedForms?: number[]): PrapatraEntityQuality {
  const expectedNumbers = requestedForms ?? Array.from({ length: ENTITY_DOMAINS[data.entity.entityType].formCount }, (_, index) => index + 1);
  const expectedForms = new Set(expectedNumbers).size;
  let reportedValues = 0;
  let missingValues = 0;
  let notApplicableValues = 0;
  const checks: PrapatraQualityCheck[] = [];

  if (data.forms.length === expectedForms && expectedNumbers.every((number) => data.forms.some((form) => form.formNo === number))) {
    checks.push({ id: "forms-complete", status: "pass", message: `All ${expectedForms} expected forms are present.` });
  } else {
    checks.push({
      id: "forms-complete",
      status: "warning",
      message: `${data.forms.length} of ${expectedForms} expected forms are present.`,
    });
  }

  const formNumbers = new Set<number>();
  let duplicateForm = false;
  let duplicateColumns = false;
  let unexpectedColumns = 0;
  for (const form of data.forms) {
    if (formNumbers.has(form.formNo)) duplicateForm = true;
    formNumbers.add(form.formNo);
    const columnKeys = new Set(form.columns.map((column) => column.key));
    if (columnKeys.size !== form.columns.length) duplicateColumns = true;
    for (const item of form.items) {
      if (!item.values) {
        missingValues += form.columns.length;
        continue;
      }
      unexpectedColumns += Object.keys(item.values).filter((key) => !columnKeys.has(key)).length;
      for (const column of form.columns) {
        if (!(column.key in item.values)) {
          notApplicableValues += 1;
        } else if (item.values[column.key] === null) {
          missingValues += 1;
        } else {
          reportedValues += 1;
        }
      }
    }
  }

  checks.push(
    duplicateForm
      ? { id: "duplicate-forms", status: "warning", message: "A form number appears more than once." }
      : { id: "duplicate-forms", status: "pass", message: "No repeated form numbers." },
  );
  checks.push(
    missingValues > 0
      ? { id: "missing-values", status: "warning", message: `${missingValues} ${missingValues === 1 ? "value is" : "values are"} missing.` }
      : { id: "missing-values", status: "pass", message: "No missing values found in the fields checked." },
  );
  checks.push(
    duplicateColumns
      ? { id: "duplicate-columns", status: "warning", message: "Some form fields are repeated." }
      : { id: "duplicate-columns", status: "pass", message: "No repeated form fields found." },
  );
  checks.push(
    unexpectedColumns > 0
      ? { id: "unexpected-value-keys", status: "warning", message: `${unexpectedColumns} ${unexpectedColumns === 1 ? "value does" : "values do"} not match the form's fields. Contact the portal administrator.` }
      : { id: "unexpected-value-keys", status: "pass", message: "All values match the form's fields." },
  );

  return {
    expectedForms,
    receivedForms: data.forms.length,
    reportedValues,
    missingValues,
    notApplicableValues,
    checks,
  };
}

export function analysePrapatraPage(response: PrapatraResponse) {
  const ids = response.data.map((entry) => entry.entity.entityId);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  return {
    duplicateEntityIds: [...new Set(duplicates)],
    entities: response.data.map((entry) => ({
      entityId: entry.entity.entityId,
      quality: analysePrapatraEntity(entry),
    })),
  };
}

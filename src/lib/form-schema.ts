// Shared definitions for the customizable lead-capture Form Builder.
//
// A form is an ordered list of FormFields stored as JSON on LeadForm.fields.
// Each field's `key` maps to a canonical lead field understood by the ingestion
// pipeline (see WEB_FORM fieldMap in source-normalizer.ts), so a form is purely
// a presentation + validation layer over the existing capture flow — no new
// storage columns per field.

export type FormFieldType = "text" | "email" | "tel" | "textarea" | "url";

export interface FormField {
  // Canonical lead key this field feeds (must be in ALLOWED_FIELD_KEYS).
  key: string;
  label: string;
  type: FormFieldType;
  placeholder?: string;
  required?: boolean;
}

// The canonical lead fields a form is allowed to collect. `message` is an alias
// that the submit route maps onto `notes` (the WEB_FORM map has no `message`).
// Each entry declares the input type it must render as, so the builder and the
// public form agree without a per-field type toggle for the fixed keys.
export const ALLOWED_FIELDS: Record<
  string,
  { label: string; type: FormFieldType; ingestKey: string }
> = {
  name: { label: "Name", type: "text", ingestKey: "name" },
  email: { label: "Email", type: "email", ingestKey: "email" },
  phone: { label: "Phone", type: "tel", ingestKey: "phone" },
  company: { label: "Company", type: "text", ingestKey: "company" },
  title: { label: "Job Title", type: "text", ingestKey: "title" },
  companyWebsite: { label: "Website", type: "url", ingestKey: "companyWebsite" },
  location: { label: "Location", type: "text", ingestKey: "location" },
  industry: { label: "Industry", type: "text", ingestKey: "industry" },
  message: { label: "Message", type: "textarea", ingestKey: "notes" },
};

export const ALLOWED_FIELD_KEYS = Object.keys(ALLOWED_FIELDS);

// Email is mandatory: the ingestion pipeline rejects a lead without one, so
// every form must collect it. We enforce this server-side on save.
export const REQUIRED_FIELD_KEY = "email";

// Sensible starting point for a new form.
export const DEFAULT_FIELDS: FormField[] = [
  { key: "name", label: "Name", type: "text", placeholder: "Jane Doe", required: false },
  { key: "email", label: "Email", type: "email", placeholder: "jane@example.com", required: true },
  { key: "phone", label: "Phone", type: "tel", placeholder: "+1 555 000 0000", required: false },
  { key: "message", label: "Message", type: "textarea", placeholder: "How can we help?", required: false },
];

export interface ValidatedForm {
  fields: FormField[];
  error?: string;
}

/**
 * Validate + normalize a submitted field list against the allowed keys. Returns
 * a cleaned FormField[] or an error string. Shared by create + update routes.
 */
export function validateFields(input: unknown): ValidatedForm {
  if (!Array.isArray(input)) {
    return { fields: [], error: "fields must be an array" };
  }
  if (input.length === 0) {
    return { fields: [], error: "A form needs at least one field" };
  }
  if (input.length > 15) {
    return { fields: [], error: "A form can have at most 15 fields" };
  }

  const seen = new Set<string>();
  const fields: FormField[] = [];

  for (const raw of input) {
    if (!raw || typeof raw !== "object") {
      return { fields: [], error: "Invalid field entry" };
    }
    const key = String((raw as any).key || "");
    const def = ALLOWED_FIELDS[key];
    if (!def) {
      return { fields: [], error: `Unknown field: ${key || "(empty)"}` };
    }
    if (seen.has(key)) {
      return { fields: [], error: `Duplicate field: ${key}` };
    }
    seen.add(key);

    const label = String((raw as any).label || def.label).slice(0, 60).trim() || def.label;
    const placeholder = (raw as any).placeholder
      ? String((raw as any).placeholder).slice(0, 100)
      : undefined;

    fields.push({
      key,
      label,
      // Type is fixed per canonical key — never trust a client-supplied type.
      type: def.type,
      placeholder,
      // Email is always required regardless of what the client sends.
      required: key === REQUIRED_FIELD_KEY ? true : Boolean((raw as any).required),
    });
  }

  if (!seen.has(REQUIRED_FIELD_KEY)) {
    return { fields: [], error: "A form must include an Email field" };
  }

  return { fields };
}

// URL-safe slug from a form name; caller must still ensure uniqueness.
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

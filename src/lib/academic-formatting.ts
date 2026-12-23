export const academicFontFamilies = [
  { value: "Arial, sans-serif", label: "Arial" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "\"Times New Roman\", serif", label: "Times New Roman" },
  { value: "Verdana, sans-serif", label: "Verdana" },
  { value: "Tahoma, sans-serif", label: "Tahoma" },
  { value: "\"Courier New\", monospace", label: "Courier New" },
  { value: "system-ui, sans-serif", label: "System UI" },
] as const;

export const academicFontSizes = [
  "12px",
  "14px",
  "16px",
  "18px",
  "20px",
  "24px",
  "28px",
  "32px",
  "36px",
] as const;

export type AcademicFontFamily = (typeof academicFontFamilies)[number]["value"];
export type AcademicFontSize = (typeof academicFontSizes)[number];

const fontFamilyValues = new Set<string>(academicFontFamilies.map(({ value }) => value));
const fontSizeValues = new Set<string>(academicFontSizes);

export function isAcademicFontFamily(value: unknown): value is AcademicFontFamily {
  return typeof value === "string" && fontFamilyValues.has(value);
}

export function isAcademicFontSize(value: unknown): value is AcademicFontSize {
  return typeof value === "string" && fontSizeValues.has(value);
}

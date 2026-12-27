export function fillUi(template: string, fields: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (token, key: string) =>
    Object.prototype.hasOwnProperty.call(fields, key) ? String(fields[key]) : token
  );
}

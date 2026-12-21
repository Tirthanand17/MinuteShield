type Row = Record<string, unknown>;
const MAX_ROWS = 256;

function isLiteral(value: unknown): boolean {
  return typeof value === 'number' || typeof value === 'boolean'
    || (typeof value === 'string' && !value.includes('${{'));
}

// Only expand literal axes. Never evaluate Actions expressions in workflow data.
export function expandMatrix(job: Record<string, any>): { rows: Row[]; dynamic: boolean } {
  const matrix = job.strategy?.matrix;
  if (matrix === undefined) return { rows: [{}], dynamic: false };
  if (!matrix || typeof matrix !== 'object' || Array.isArray(matrix)) {
    return { rows: [{}], dynamic: true };
  }

  let dynamic = false;
  const axes = Object.keys(matrix).filter(k => k !== 'include' && k !== 'exclude');
  let rows: Row[] = axes.length ? [{}] : [];
  for (const key of axes) {
    const values = matrix[key];
    if (!Array.isArray(values) || !values.length) {
      dynamic = true;
      continue;
    }
    const next: Row[] = [];
    expand: for (const row of rows) {
      for (const value of values) {
        if (next.length === MAX_ROWS) {
          dynamic = true;
          break expand;
        }
        if (!isLiteral(value)) dynamic = true;
        next.push({ ...row, [key]: value });
      }
    }
    rows = next;
  }

  function rules(value: unknown): Row[] {
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      dynamic = true;
      return [];
    }
    return value.filter(rule => {
      const valid = rule && typeof rule === 'object' && !Array.isArray(rule);
      if (!valid || !Object.values(rule).every(isLiteral)) dynamic = true;
      return valid;
    });
  }

  const exclusions = rules(matrix.exclude);
  rows = rows.filter(row => !exclusions.some(rule =>
    Object.entries(rule).every(([key, value]) => isLiteral(value) && row[key] === value)
  ));

  // Includes may replace fields added by earlier includes, but never an
  // original axis. Additional rows are not candidates for later merges.
  const originalCount = rows.length;
  for (const rule of rules(matrix.include)) {
    let merged = false;
    for (let i = 0; i < originalCount; i++) {
      const row = rows[i]!;
      if (axes.some(key => Object.hasOwn(rule, key) && rule[key] !== row[key])) continue;
      rows[i] = { ...row, ...rule };
      merged = true;
    }
    if (!merged) {
      if (rows.length === MAX_ROWS) dynamic = true;
      else rows.push(rule);
    }
  }
  return { rows, dynamic };
}

export function resolveRunner(runsOn: unknown, row: Row, dynamic = false): unknown {
  function substitute(label: unknown): unknown {
    if (typeof label !== 'string') return label;
    // Support a literal default in include-only matrices. A runtime matrix
    // may supply a label that is absent here, so leave that case unresolved.
    const fallback = /^\s*\$\{\{\s*matrix\.([a-zA-Z_][\w-]*)\s*\|\|\s*'([\w.-]+)'\s*\}\}\s*$/.exec(label);
    if (fallback) {
      const [, key, defaultLabel] = fallback;
      if (!Object.hasOwn(row, key!)) return dynamic ? label : defaultLabel;
      const value = row[key!];
      return isLiteral(value) ? String(value || defaultLabel) : label;
    }
    return label.replace(/\$\{\{\s*matrix\.([a-zA-Z_][\w-]*)\s*\}\}/g, (expression, key) =>
      Object.hasOwn(row, key) && isLiteral(row[key]) ? String(row[key]) : expression
    );
  }
  return Array.isArray(runsOn) ? runsOn.map(substitute) : substitute(runsOn);
}

// Shared normalization and one-edit matching for typed game input.

export function normalizeInput(value) {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^the\s+/, "")
    .trim();

  return normalized.replace(/^ls a(?=\s|$)/, "ls -a");
}

export function isWithinOneEdit(left, right) {
  if (Math.abs(left.length - right.length) > 1) return false;

  let leftIndex = 0;
  let rightIndex = 0;
  let edits = 0;

  while (leftIndex < left.length && rightIndex < right.length) {
    if (left[leftIndex] === right[rightIndex]) {
      leftIndex += 1;
      rightIndex += 1;
      continue;
    }

    edits += 1;
    if (edits > 1) return false;
    if (left.length > right.length) leftIndex += 1;
    else if (right.length > left.length) rightIndex += 1;
    else {
      leftIndex += 1;
      rightIndex += 1;
    }
  }

  return edits + (leftIndex < left.length || rightIndex < right.length ? 1 : 0) <= 1;
}

// Fixed scatter points and pure line-accuracy checks for the classifier lesson.

export const GATE_D_SOLUTION_LINE = Object.freeze({
  x1: 50,
  y1: 0,
  x2: 50,
  y2: 100,
});

export const GATE_D_TRAINING_POINTS = Object.freeze(
  Array.from({ length: 60 }, (_, index) => {
    const classIndex = index < 30 ? index : index - 30;
    const isRed = index >= 30;
    const columns = isRed ? [62, 70, 78, 88] : [12, 22, 30, 38];
    let x = columns[classIndex % columns.length];
    if (!isRed && classIndex < 2) x = 52;
    if (isRed && classIndex === 0) x = 48;
    return Object.freeze({
      x,
      y: 8 + ((classIndex * 17) % 84),
      label: isRed ? "red" : "blue",
      shape: "circle",
    });
  }),
);

export const GATE_D_TEST_POINTS = Object.freeze(
  Array.from({ length: 20 }, (_, index) => {
    const isRed = index >= 10;
    const pointIndex = index % 10;
    const x = isRed ? 62 + (pointIndex % 3) * 10 : 18 + (pointIndex % 3) * 10;
    return Object.freeze({
      x,
      y: 12 + ((pointIndex * 23) % 76),
      label: isRed ? "red" : "blue",
      shape: "square",
    });
  }),
);

export const GATE_D_LESSON = Object.freeze({
  term: "Test data",
  lesson: "A classifier [a model that sorts examples into classes] draws a boundary between classes. Check it on examples it did not train on.",
});

export function getLineAccuracy(points, line) {
  if (!Array.isArray(points) || !line ||
      ![line.x1, line.y1, line.x2, line.y2].every(Number.isFinite) ||
      (line.x1 === line.x2 && line.y1 === line.y2) ||
      !points.every((point) =>
        Number.isFinite(point.x) &&
        Number.isFinite(point.y) &&
        ["blue", "red"].includes(point.label),
      )) {
    return 0;
  }
  const correct = points.reduce((total, point) => {
    const side = (line.x2 - line.x1) * (point.y - line.y1) -
      (line.y2 - line.y1) * (point.x - line.x1);
    const predicted = side >= 0 ? "blue" : "red";
    return total + Number(predicted === point.label);
  }, 0);
  return points.length ? (correct / points.length) * 100 : 0;
}

export function checkGateD(line, points = GATE_D_TRAINING_POINTS) {
  return getLineAccuracy(points, line) >= 90;
}

// Small, fact-based puzzles for the four resume directories.

export const HOUR_OF_CODE_LINES = [
  "computers = find_working_computers()",
  "groups = split_students(size=3_or_4)",
  "if computers_are_unavailable:",
  "    end_the_activity()",
  "else:",
  "    teach_AI_and_algorithmics()",
];

export const ROBOT_GRID = [
  [".", ".", "#", "E"],
  ["#", ".", ".", "."],
  ["S", ".", "#", "."],
  [".", ".", ".", "."],
];

export const INITIAL_ROBOT = {
  row: 2,
  column: 0,
  direction: "east",
  solved: false,
};

export const ROBOT_ROUTE = [
  "forward",
  "left",
  "forward",
  "right",
  "forward",
  "forward",
  "left",
  "forward",
];

const DIRECTIONS = ["north", "east", "south", "west"];
const VECTORS = {
  north: [-1, 0],
  east: [0, 1],
  south: [1, 0],
  west: [0, -1],
};

export function moveRobot(robot, command) {
  const position = (current) =>
    `row ${current.row + 1}, column ${current.column + 1}`;
  if (robot.solved) {
    return {
      robot,
      message: `The robot is already at the exit and remains at ${position(robot)}.`,
    };
  }

  if (command === "left" || command === "right") {
    const currentIndex = DIRECTIONS.indexOf(robot.direction);
    const turn = command === "left" ? -1 : 1;
    const nextIndex = (currentIndex + turn + DIRECTIONS.length) % DIRECTIONS.length;
    const nextRobot = { ...robot, direction: DIRECTIONS[nextIndex] };
    return {
      robot: nextRobot,
      message: `Turned ${command}. Robot is now at ${position(nextRobot)}, facing ${nextRobot.direction}.`,
    };
  }

  if (command !== "forward") {
    return {
      robot,
      error: true,
      message: "Move not recognized. Choose Forward, Turn left, or Turn right.",
    };
  }

  const [rowDelta, columnDelta] = VECTORS[robot.direction];
  const row = robot.row + rowDelta;
  const column = robot.column + columnDelta;
  const cell = ROBOT_GRID[row]?.[column];

  if (cell === undefined) {
    return {
      robot,
      error: true,
      message: `The grid edge is in the way. Robot stays at ${position(robot)}. Turn before moving forward.`,
    };
  }

  if (cell === "#") {
    return {
      robot,
      error: true,
      message: `A wall is in the way. Robot stays at ${position(robot)}. Try turning.`,
    };
  }

  const nextRobot = { ...robot, row, column, solved: cell === "E" };
  return {
    robot: nextRobot,
    message: nextRobot.solved
      ? `Moved forward. Robot is now at ${position(nextRobot)} and has reached the exit.`
      : `Moved forward. Robot is now at ${position(nextRobot)}.`,
  };
}

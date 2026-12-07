// Small, fact-based puzzles for the four resume directories.

export const TRUTH_STATEMENTS = [
  "I started studying at ADA University in 2021.",
  "I am a first-year BSIT student at ADA University.",
  "I am a member of the AI Club at ADA University.",
];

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

const DIRECTIONS = ["north", "east", "south", "west"];
const VECTORS = {
  north: [-1, 0],
  east: [0, 1],
  south: [1, 0],
  west: [0, -1],
};

function normalize(value) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function checkEducationAnswer(answer) {
  return normalize(answer) === "bsit";
}

export function checkTruthAnswer(answer) {
  return answer.trim() === "1";
}

export function checkBugLine(answer) {
  return answer.trim() === "4";
}

export function moveRobot(robot, command) {
  if (robot.solved) {
    return { robot, message: "The robot has already reached the exit." };
  }

  if (command === "left" || command === "right") {
    const currentIndex = DIRECTIONS.indexOf(robot.direction);
    const turn = command === "left" ? -1 : 1;
    const nextIndex = (currentIndex + turn + DIRECTIONS.length) % DIRECTIONS.length;
    const nextRobot = { ...robot, direction: DIRECTIONS[nextIndex] };
    return { robot: nextRobot, message: `Robot turned ${command}; now facing ${nextRobot.direction}.` };
  }

  if (command !== "forward") {
    return { robot, message: "Use forward, left, or right." };
  }

  const [rowDelta, columnDelta] = VECTORS[robot.direction];
  const row = robot.row + rowDelta;
  const column = robot.column + columnDelta;
  const cell = ROBOT_GRID[row]?.[column];

  if (cell === undefined || cell === "#") {
    return { robot, message: "Blocked. The robot stays where it is." };
  }

  const nextRobot = { ...robot, row, column, solved: cell === "E" };
  return {
    robot: nextRobot,
    message: nextRobot.solved ? "Exit reached. Project key recovered." : "Robot moved forward.",
  };
}

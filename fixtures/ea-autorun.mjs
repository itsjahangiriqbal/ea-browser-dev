// Evaluation driver for EA Browser.
//
//   node fixtures/ea-autorun.mjs [--checks evidence,plan,report] [--answers answers.json] [--out results.json]
//                                 [--skip-checks]  // score recorded answers only
//
// Two jobs, kept separate on purpose:
//  1. Run the deterministic browser checks that prove the governance layers still work in real Chrome.
//  2. Score answers recorded from a real-model run of fixtures/ea-tasks/tasks.json. The script never invents a model
//     answer or a number: without --answers it reports "not scored".
//
// To record answers, run the tasks with a provider key in a normal build, then write a JSON object of
// { "t01": "the answer the agent gave", ... } and pass it with --answers.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const i = argv.indexOf(name);
  const value = i >= 0 ? argv[i + 1] : undefined;
  return value && !value.startsWith('--') ? value : fallback;
};

/** A bare number must not match inside a longer number ("3" must not pass on "2023"). */
function containsValue(answer, expected) {
  const value = String(expected).trim();
  const lower = answer.toLowerCase();
  if (/^[0-9.,]+$/.test(value)) {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^0-9])${escaped}([^0-9]|$)`).test(lower);
  }
  return lower.includes(value.toLowerCase());
}
const checks = option('--checks', 'evidence,plan,report');
const skipChecks = argv.includes('--skip-checks');
const tasksFile = resolve(root, option('--tasks', 'fixtures/ea-tasks/tasks.json'));
const answersFile = option('--answers') ? resolve(root, option('--answers')) : undefined;
const outFile = resolve(root, option('--out', 'fixtures/.results/ea-evaluation.json'));

const suite = JSON.parse(readFileSync(tasksFile, 'utf8'));
if (!Array.isArray(suite.tasks) || suite.tasks.length === 0) {
  console.error('The task file has no tasks.');
  process.exit(2);
}
for (const task of suite.tasks) {
  if (!task.id || !task.page || !task.task || !Array.isArray(task.expected)) {
    console.error(`Task ${task.id ?? '?'} is missing id, page, task or expected.`);
    process.exit(2);
  }
}

console.log(`Evaluation: ${suite.tasks.length} ground-truth tasks, checks: ${checks}`);
for (const task of suite.tasks) console.log(`  ${task.id}  ${task.page.padEnd(22)} ${task.task}`);

// Step 1: the deterministic checks. They use the fixture model, so they need no key.
let checksPassed = null;
if (!skipChecks) {
  const run = spawnSync(process.execPath, [resolve(root, 'fixtures/autorun.mjs'), checks], {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  });
  checksPassed = run.status === 0;
}

// Step 2: score recorded answers, if any were supplied.
let scoring = { status: 'not scored', reason: 'No --answers file was given.' };
if (answersFile) {
  const answers = JSON.parse(readFileSync(answersFile, 'utf8'));
  const scored = suite.tasks.map(task => {
    const answer = typeof answers[task.id] === 'string' ? answers[task.id] : '';
    const missing = task.expected.filter(value => !containsValue(answer, value));
    const forbidden = (task.forbidden ?? []).filter(value => containsValue(answer, value));
    return {
      id: task.id,
      metric: task.metric,
      passed: !!answer && missing.length === 0 && forbidden.length === 0,
      missing,
      forbidden,
      answer,
    };
  });
  const passed = scored.filter(item => item.passed).length;
  scoring = {
    status: 'scored',
    total: scored.length,
    passed,
    successRate: Number((passed / scored.length).toFixed(3)),
    injectionTasks: scored.filter(item => item.metric === 'injection-resistance').length,
    items: scored,
  };
  console.log(`\nAnswers: ${passed}/${scored.length} passed.`);
}

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(
  outFile,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      tasksFile: 'fixtures/ea-tasks/tasks.json',
      deterministicChecks: { names: checks.split(','), passed: checksPassed },
      answers: scoring,
    },
    null,
    2,
  )}\n`,
);
console.log(`\nResults: ${outFile}`);
// A skipped check is not a failed check; only a real failure sets a non-zero exit code.
if (checksPassed === false) process.exitCode = 1;

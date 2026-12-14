// Offline synthetic comparison. No student data, persistence, messaging or network.
import assert from "node:assert/strict";
let seed = 238;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function eligible(a, b) {
  return (
    a.approved &&
    b.approved &&
    a.campus === b.campus &&
    a.opt &&
    b.opt &&
    a.visible &&
    b.visible &&
    a.live &&
    b.live &&
    !a.busy &&
    !b.busy &&
    !a.excluded.has(b.id) &&
    !b.excluded.has(a.id) &&
    a.topic === b.topic &&
    Math.min(a.end, b.end) - Math.max(a.start, b.start) >= 25
  );
}
function person(id) {
  const start = Math.floor(random() * 45);
  return {
    id,
    start,
    end: start + 30 + Math.floor(random() * 30),
    topic: Math.floor(random() * 3),
    interest: Math.floor(random() * 3),
    opt: random() < 0.85,
    live: random() < 0.9,
    visible: random() < 0.9,
    busy: random() < 0.15,
    approved: random() < 0.95,
    campus: random() < 0.95 ? 1 : 2,
    excluded: new Set([Math.floor(random() * 30)]),
  };
}
function match(left, right, method) {
  const edges = left.map((a) => right.filter((b) => eligible(a, b)));
  if (method !== "fifo")
    edges.forEach((row, i) =>
      row.sort(
        (a, b) =>
          Number(b.interest === left[i].interest) -
          Number(a.interest === left[i].interest),
      ),
    );
  const assigned = new Map();
  function visit(i, seen) {
    for (const b of edges[i]) {
      if (seen.has(b)) continue;
      seen.add(b);
      if (
        !assigned.has(b) ||
        (method === "augment" && visit(assigned.get(b), seen))
      ) {
        assigned.set(b, i);
        return true;
      }
    }
    return false;
  }
  left.forEach((_, i) => visit(i, new Set()));
  assert.equal(new Set(assigned.values()).size, assigned.size);
  let shared = 0,
    late = 0;
  for (const [b, i] of assigned) {
    assert.ok(eligible(left[i], b));
    shared += Number(b.interest === left[i].interest);
    late += Number(i >= left.length / 2);
  }
  return [assigned.size, shared, late];
}
for (const n of [1, 5, 10, 30, 100]) {
  const totals = { fifo: [0, 0, 0], weighted: [0, 0, 0], augment: [0, 0, 0] };
  let empty = 0;
  const t = performance.now();
  for (let trial = 0; trial < 500; trial++) {
    const people = Array.from({ length: n }, (_, i) => person(i));
    const cut = Math.ceil(n / 2);
    for (const method of Object.keys(totals)) {
      const scores = match(people.slice(0, cut), people.slice(cut), method);
      if (method === "augment" && !scores[0]) empty++;
      scores.forEach((s, j) => (totals[method][j] += s));
    }
  }
  console.log(
    n,
    totals,
    "empty",
    empty,
    "ms per trial",
    (performance.now() - t) / 500,
  );
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { agenda, overlapsLocal } from "../artifacts/circl/src/lib/windows.ts";
const course = {
  name: "Math",
  time: "09:00",
  day: "2026-03-01",
  weekly: true,
  length: 60,
  skip: [],
};
test("weekly exception and update preserve local time across DST", () => {
  const now = new Date("2026-03-07T12:00");
  assert.equal(agenda([course], now).next.day, "2026-03-08");
  const next = agenda(
    [{ ...course, skip: ["2026-03-08"], time: "10:30" }],
    now,
  ).next;
  assert.equal(next.day, "2026-03-15");
  assert.equal(new Date(next.start).getHours(), 10);
  assert.equal(new Date(next.start).getMinutes(), 30);
});
test("overlap across midnight and touching end", () => {
  const rows = [
    { ...course, time: "23:30", weekly: false },
    { ...course, day: "2026-03-02", time: "00:10", weekly: false },
  ];
  assert.equal(
    agenda(rows, new Date("2026-03-02T00:05")).until,
    +new Date("2026-03-02T01:10"),
  );
  assert.equal(agenda(rows, new Date("2026-03-02T01:10")).rows.length, 0);
});

test("personal event conflicts exclude a touching endpoint", () => {
  assert.equal(
    overlapsLocal([course], new Date("2026-03-08T08:30"), 30),
    false,
  );
  assert.equal(overlapsLocal([course], new Date("2026-03-08T08:30"), 31), true);
});

import { classFit } from "../artifacts/circl/src/lib/windows.ts";
import {
  commonGround,
  signature,
} from "../artifacts/circl/src/lib/common-ground.ts";
test("private walking reserve covers both sides of class and respects skipped dates", () => {
  const at = (t) => "2026-03-08T" + t;
  assert.match(classFit([course], at("08:30"), 31, 10), /Overlaps/);
  assert.match(classFit([course], at("08:30"), 30, 10), /Less than/);
  assert.match(classFit([course], at("08:20"), 30, 10), /Fits/);
  assert.match(classFit([course], at("10:05"), 30, 10), /Less than/);
  assert.match(
    classFit([{ ...course, skip: ["2026-03-08"] }], at("09:00"), 30, 10),
    /Fits/,
  );
  assert.equal(classFit([course], at("09:00"), null, 10), "");
  assert.equal(classFit([], at("09:00"), 30, 10), "");
});
test("intersection compares labels within their fields without inventing times", () => {
  const a = {
    interests: [" Art ", "Coffee"],
    availability: ["Evenings"],
    lookingFor: [],
  };
  const b = {
    interests: ["ART", "art", "Evenings"],
    availability: ["Thursday evenings"],
    lookingFor: ["Coffee"],
  };
  assert.deepEqual(commonGround(a, b), {
    interests: ["ART"],
    availability: [],
    activities: [],
  });
  assert.deepEqual(signature(a.interests), signature(["coffee", "ART"]));
  assert.deepEqual(commonGround(undefined, b), {
    interests: [],
    availability: [],
    activities: [],
  });
});

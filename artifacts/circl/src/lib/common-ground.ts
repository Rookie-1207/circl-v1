import type { UserProfile } from "@workspace/api-client-react";
function normalize(tag: string) {
  return tag.trim().normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
}
export function commonGround(a: UserProfile | undefined, b: UserProfile) {
  function shared(field: "interests" | "availability" | "lookingFor") {
    const mine = new Set(a?.[field]?.map(normalize));
    return (b[field] ?? []).filter(
      (tag) => normalize(tag) && mine.delete(normalize(tag)),
    );
  }
  return {
    interests: shared("interests"),
    availability: shared("availability"),
    activities: shared("lookingFor"),
  };
}
export function signature(items: string[]) {
  const input = items.map(normalize).sort().join("|");
  let seed = 7;
  for (const ch of input) seed = (seed * 31 + ch.charCodeAt(0)) % 65521;
  const pose: [number, number, number] = [
    22 + (seed % 45),
    30 + (seed % 19),
    (seed % 23) - 11,
  ];
  return { seed, pose };
}

import { useQuery, useMutation } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
type Row = {
  id: number;
  status: string;
  own: boolean;
  subject?: boolean;
  reason?: string;
  description?: string;
  targetType?: string;
  targetId?: number;
  history?: { state: string; note: string }[];
};
const actions: Record<string, string[]> = {
  pending: ["review", "urgent"],
  review: ["urgent", "dismissed", "restricted"],
  urgent: ["dismissed", "restricted"],
  restricted: ["lifted"],
  appealed: ["upheld", "lifted"],
  upheld: ["lifted"],
};
export function Cases() {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const q = useQuery({
    queryKey: ["safety-cases", page],
    enabled: open,
    gcTime: 0,
    queryFn: () =>
      customFetch<{ moderator: boolean; more: boolean; rows: Row[] }>(
        "/api/cases?page=" + page,
      ),
  });
  const change = useMutation({
    mutationFn: ({
      id,
      state,
      note,
    }: {
      id: number;
      state: string;
      note: string;
    }) =>
      customFetch("/api/cases/" + id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state, note }),
      }),
    onSuccess: () => q.refetch(),
  });
  return (
    <details
      className="rounded-2xl border bg-card p-5"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">Safety cases</summary>
      <p className="text-sm my-3">
        Restrictions pause new posts, requests and messages. Appeals go to
        reviewers. No response time is guaranteed.
      </p>
      {q.isLoading ? (
        "Loading…"
      ) : q.isError ? (
        <Button onClick={() => q.refetch()}>Retry</Button>
      ) : q.data?.moderator ? (
        "Review queue"
      ) : !q.data?.rows.length ? (
        "No cases to show."
      ) : null}
      {change.isError && (
        <p role="alert">Decision unavailable. Refresh and check the case.</p>
      )}
      {q.data?.rows.map((r) => {
        const choices =
          q.data.moderator && !r.own && !r.subject
            ? actions[r.status]
            : !r.own && r.status === "restricted"
              ? ["appealed"]
              : [];
        return (
          <article key={r.id + r.status} className="py-4 border-t break-words">
            <b>
              #{r.id} ·{" "}
              {r.own
                ? "Your report"
                : q.data.moderator
                  ? r.targetType + " " + r.targetId
                  : "Account decision"}{" "}
              · {r.status}
            </b>
            <p>
              {r.reason} {r.description}
            </p>
            {r.history?.map((h, i) => (
              <p key={i}>
                {h.state} · {h.note}
              </p>
            ))}
            {!!choices?.length && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  change.mutate({
                    id: r.id,
                    note: String(new FormData(e.currentTarget).get("note")),
                    state: (
                      e.nativeEvent as SubmitEvent
                    ).submitter!.getAttribute("value")!,
                  });
                }}
              >
                <textarea
                  name="note"
                  aria-label="Reason"
                  placeholder="Explain your decision or appeal"
                  required
                  minLength={3}
                  maxLength={600}
                  className="w-full p-3 border rounded-xl bg-background my-2"
                />
                <div className="flex gap-2 flex-wrap">
                  {choices.map((state) => (
                    <Button
                      key={state}
                      disabled={change.isPending}
                      type="submit"
                      value={state}
                    >
                      {state === "appealed" ? "Submit appeal" : state}
                    </Button>
                  ))}
                </div>
              </form>
            )}
          </article>
        );
      })}
      <div className="flex justify-between gap-2">
        {page > 0 && (
          <Button variant="outline" onClick={() => setPage(page - 1)}>
            Previous cases
          </Button>
        )}
        {q.data?.more && (
          <Button onClick={() => setPage(page + 1)}>More cases</Button>
        )}
      </div>
    </details>
  );
}

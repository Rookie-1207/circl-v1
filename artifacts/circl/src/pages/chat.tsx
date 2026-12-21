import { useVisit, useRemember } from "@/hooks/visit";
import { useChatInput, useReplySwipe } from "@/hooks/use-chat-input";
import { Reply } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { getMessages } from "@workspace/api-client-react";
import type { Message } from "@workspace/api-client-react";
import { useState, useRef, useLayoutEffect } from "react";
import { useParams, Link } from "wouter";
import {
  getGetMessagesQueryKey,
  useSendMessage,
  useGetUserProfile,
  getGetUserProfileQueryKey,
  useListConversations,
  useGetMyProfile,
  useCreateReport,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import {
  AlertCircle,
  ArrowLeft,
  ArrowDown,
  Send,
  Check,
  Loader2,
  Info,
  Flag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

const REPORT_REASONS = [
  "Harassment or threats",
  "Spam",
  "Inappropriate content",
  "Hate speech",
  "Other",
];

export default function Chat() {
  const { id } = useParams<{ id: string }>();
  const conversationId = Number(id);
  const [proposal, propose] = useState(() =>
    new URLSearchParams(location.search).has("suggest"),
  );
  const visit = useVisit();
  const key = "chat.draft." + conversationId;
  const [content, setContent] = useRemember(key, "");
  const swipe = useReplySwipe();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // We need the other user's profile. We can get it from the conversation list
  const { data: conversations } = useListConversations();
  const conversation = conversations?.find((c) => c.id === conversationId);
  const otherUserId = conversation?.otherUser.id;
  const { data: currentUser } = useGetMyProfile();

  const {
    data: history,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: [...getGetMessagesQueryKey(conversationId), "history"],
    initialPageParam: 0,
    queryFn: ({ pageParam }): Promise<Message[]> =>
      getMessages(
        conversationId,
        pageParam ? { before: pageParam } : undefined,
      ),
    getNextPageParam: (page) => (page.length === 50 ? page[0].id : undefined),
    refetchInterval: 5000,
  });
  const messages = history?.pages.slice().reverse().flat();
  const { data: otherUser } = useGetUserProfile(otherUserId as number, {
    query: {
      enabled: !!otherUserId,
      queryKey: getGetUserProfileQueryKey(otherUserId as number),
    },
  });

  const composer = useChatInput(
    content,
    !isLoading && !isError && !!conversation,
  );
  function reply(text: string) {
    const chars = Array.from(text.trim().replace(/\s+/g, " "));
    const quote =
      "› " +
      chars.slice(0, 92).join("") +
      (chars.length > 92 ? "…" : "") +
      "\n";
    if (quote.length + content.length > 4000) {
      toast({ title: "Shorten your draft before quoting." });
      return;
    }
    setContent(quote + content);
    composer.current?.focus();
  }
  const sendMessage = useSendMessage({
    mutation: {
      onSuccess: (_, variables) => {
        const saved = visit.get(key);
        if (
          typeof saved === "string" &&
          saved.trim() === variables.data.content
        )
          visit.delete(key);
      },
    },
  });
  const createReport = useCreateReport();

  // Report message state
  const [reportingMessageId, setReportingMessageId] = useState<number | null>(
    null,
  );
  const [reportReason, setReportReason] = useState("");
  const [reportDescription, setReportDescription] = useState("");

  const followLatest = useRef(true);
  const [unseen, setUnseen] = useState(false);
  const latest = messages?.at(-1);
  function jumpToLatest() {
    const area = scrollRef.current;
    if (!area) return;
    followLatest.current = true;
    area.scrollTop = area.scrollHeight;
    setUnseen(false);
  }
  useLayoutEffect(() => {
    if (!latest) return;
    if (followLatest.current || latest.senderId === currentUser?.id)
      jumpToLatest();
    else setUnseen(true);
  }, [latest?.id]);
  useLayoutEffect(() => {
    const area = scrollRef.current;
    if (!area || !window.ResizeObserver) return;
    const observer = new ResizeObserver(() => {
      if (followLatest.current) area.scrollTop = area.scrollHeight;
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, [isLoading, isError]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || content.length > 4000 || sendMessage.isPending)
      return;

    sendMessage.mutate(
      { id: conversationId, data: { content: content.trim() } },
      {
        onSuccess: () => {
          setContent((draft) => (draft === content ? "" : draft));
          refetch();
        },
        onError: () =>
          toast({
            title: "Message failed. Try again.",
            variant: "destructive",
          }),
      },
    );
  };

  const handleReport = () => {
    if (!reportingMessageId || !reportReason) {
      toast({
        title: "Please select a reason for your report.",
        variant: "destructive",
      });
      return;
    }
    createReport.mutate(
      {
        data: {
          targetType: "message",
          targetId: reportingMessageId,
          reason: reportReason,
          description: reportDescription.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          toast({
            title: "Report submitted",
            description: "Your report has been saved.",
          });
          setReportingMessageId(null);
          setReportReason("");
          setReportDescription("");
        },
        onError: () => {
          toast({
            title: "Failed to submit report. Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  if (isLoading && !messages) {
    return (
      <div className="flex flex-col h-[calc(100dvh-163px)] lg:h-[calc(100dvh-122px)]">
        <div className="flex items-center gap-4 p-4 border-b bg-card">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-6 w-32" />
        </div>
        <div className="flex-1 p-4 space-y-4">
          <Skeleton className="h-12 w-2/3 rounded-2xl rounded-tl-sm" />
          <Skeleton className="h-12 w-1/2 rounded-2xl rounded-tr-sm ml-auto" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col h-[calc(100dvh-163px)] lg:h-[calc(100dvh-122px)] bg-card rounded-2xl border shadow-sm overflow-hidden">
        <div className="flex items-center gap-4 p-4 border-b bg-card">
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 rounded-full"
          >
            <Link href="/conversations" aria-label="Back to messages">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
          <div className="h-16 w-16 bg-secondary rounded-full flex items-center justify-center mb-4">
            <AlertCircle className="h-6 w-6 text-muted-foreground" />
          </div>
          <h2 className="font-display font-bold text-lg">
            Could not load conversation
          </h2>
          <p className="text-muted-foreground text-sm mt-2">
            Try again in a moment.
          </p>
          <Button
            variant="outline"
            className="mt-6 rounded-full"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="chat-frame flex flex-col h-[calc(100dvh-163px)] lg:h-[calc(100dvh-122px)] bg-card rounded-2xl border shadow-sm overflow-hidden">
        {/* Chat Header */}
        <div className="flex items-center justify-between p-3 sm:p-4 border-b bg-card/80 backdrop-blur z-10">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="size-11 shrink-0 rounded-full"
            >
              <Link href="/conversations" aria-label="Back to messages">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>

            {otherUser ? (
              <Link
                href={`/profile/${otherUser.id}`}
                className="flex min-w-0 items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer"
              >
                <UserAvatar
                  user={otherUser}
                  className="h-10 w-10"
                  showOnlineStatus
                />
                <div className="min-w-0">
                  <h2 className="truncate font-display font-bold text-sm sm:text-base leading-tight">
                    {otherUser.name}
                  </h2>
                  <p className="truncate text-[10px] sm:text-xs text-muted-foreground font-medium">
                    {otherUser.university}
                  </p>
                </div>
              </Link>
            ) : (
              <Skeleton className="h-10 w-48" />
            )}
          </div>

          {otherUser && (
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="size-11 shrink-0 rounded-full"
            >
              <Link
                href={`/profile/${otherUser.id}`}
                aria-label={`View ${otherUser.name}'s profile`}
              >
                <Info className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>

        {/* Messages Area */}
        <div
          className="flex-1 overflow-y-auto p-4 space-y-4 chat-wall"
          ref={scrollRef}
          onScroll={({ currentTarget: area }) => {
            followLatest.current =
              area.scrollHeight - area.scrollTop - area.clientHeight < 48;
            if (followLatest.current) setUnseen(false);
          }}
        >
          {hasNextPage && (
            <Button
              disabled={isFetchingNextPage}
              variant="outline"
              onClick={async () => {
                const area = scrollRef.current;
                const height = area?.scrollHeight ?? 0;
                await fetchNextPage();
                requestAnimationFrame(() => {
                  if (area) area.scrollTop += area.scrollHeight - height;
                });
              }}
            >
              Earlier messages
            </Button>
          )}
          {!messages || messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground text-sm">
              <div className="h-16 w-16 bg-secondary rounded-full flex items-center justify-center mb-4">
                <Send className="h-6 w-6 opacity-50" />
              </div>
              <p>Say hi to {otherUser?.name.split(" ")[0] || "them"}!</p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isMe = msg.senderId === currentUser?.id;
              const showTime =
                idx === 0 ||
                new Date(msg.createdAt).getTime() -
                  new Date(messages[idx - 1].createdAt).getTime() >
                  5 * 60000;

              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex flex-col",
                    isMe ? "items-end" : "items-start",
                  )}
                >
                  {showTime && (
                    <span className="text-[10px] font-medium text-muted-foreground/70 mb-2 mt-2 px-2">
                      {format(new Date(msg.createdAt), "MMM d, h:mm a")}
                    </span>
                  )}
                  <div
                    className={cn(
                      "flex w-full min-w-0 items-end gap-1.5 group",
                      isMe ? "flex-row-reverse" : "flex-row",
                    )}
                  >
                    <div
                      {...(!isMe ? swipe(() => reply(msg.content)) : {})}
                      className={cn(
                        !isMe && "reply-bubble",
                        "min-w-0 max-w-[84%] px-4 py-3 text-sm animate-in fade-in slide-in-from-bottom-2",
                        isMe
                          ? "bg-primary text-primary-foreground rounded-2xl rounded-tr-sm"
                          : "bg-card border shadow-sm text-foreground rounded-2xl rounded-tl-sm",
                      )}
                    >
                      <p className="[overflow-wrap:anywhere] whitespace-pre-wrap">
                        {msg.content}
                      </p>
                    </div>
                    {!isMe && (
                      <button
                        aria-label="Quote message"
                        title="Quote message"
                        className="shrink-0 text-muted-foreground size-8 grid place-items-center"
                        onClick={() => reply(msg.content)}
                      >
                        <Reply size={15} />
                      </button>
                    )}
                    {!isMe && (
                      <button
                        type="button"
                        aria-label="Report message"
                        onClick={() => setReportingMessageId(msg.id)}
                        className="opacity-100 transition-opacity h-8 w-8 flex items-center justify-center rounded-full text-muted-foreground hover:text-muted-foreground hover:bg-secondary shrink-0 touch-manipulation"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {unseen && (
          <button type="button" onClick={jumpToLatest} className="new-messages">
            <ArrowDown size={16} aria-hidden /> New messages
          </button>
        )}
        <div className="suggest">
          <button aria-expanded={proposal} onClick={() => propose(!proposal)}>
            Suggest a plan
          </button>{" "}
          <Link href="/happening-now?create=1">Create plan ↗</Link>
          {proposal && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                if (Date.parse(String(data.get("time"))) <= Date.now()) {
                  toast({ title: "Choose a future time." });
                  return;
                }
                setContent(
                  (old) =>
                    old +
                    " How about " +
                    data.get("place") +
                    " on " +
                    new Date(String(data.get("time"))).toLocaleString() +
                    "?",
                );
                propose(false);
              }}
            >
              <input
                required
                name="place"
                placeholder="Public meeting place"
                aria-label="Public meeting place"
                maxLength={70}
              />
              <input
                required
                type="datetime-local"
                name="time"
                aria-label="Proposed time"
              />
              <button>Add to draft</button>
            </form>
          )}
        </div>
        {content.length > 3900 && (
          <p role="status" className="text-xs px-3 text-muted-foreground">
            {content.length} / 4000 characters
          </p>
        )}
        <form onSubmit={handleSend} className="p-3 bg-card border-t flex gap-2">
          <textarea
            ref={composer}
            rows={1}
            maxLength={4000}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                matchMedia("(pointer:fine)").matches
              ) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Type a message…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="chat-compose min-w-0 flex-1 resize-none rounded-[22px] border px-4 py-2.5 bg-secondary/50 border-transparent focus-visible:ring-1 focus-visible:ring-primary focus-visible:bg-background"
            autoComplete="off"
            aria-label="Message"
          />
          <Button
            type="submit"
            size="icon"
            className="rounded-full shrink-0 size-11"
            disabled={
              !content.trim() || content.length > 4000 || sendMessage.isPending
            }
          >
            {sendMessage.isPending ? (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            ) : sendMessage.isSuccess && !content ? (
              <Check aria-hidden className="confirmation-mark size-4" />
            ) : (
              <Send aria-hidden className="size-4" />
            )}
            <span className="sr-only">Send</span>
          </Button>
          <span className="sr-only" role="status">
            {sendMessage.isPending
              ? "Sending…"
              : sendMessage.isSuccess
                ? "Message sent"
                : ""}
          </span>
        </form>
      </div>

      {/* Report message dialog */}
      <Dialog
        open={reportingMessageId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setReportingMessageId(null);
            setReportReason("");
            setReportDescription("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report message</DialogTitle>
            <DialogDescription>
              Circl saves your account ID with the report. The sender does not
              receive your report.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="msg-report-reason">
                Reason <span className="text-destructive">*</span>
              </Label>
              <Select value={reportReason} onValueChange={setReportReason}>
                <SelectTrigger id="msg-report-reason">
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_REASONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="msg-report-description">
                Additional details (optional)
              </Label>
              <Textarea
                id="msg-report-description"
                placeholder="Describe what happened…"
                value={reportDescription}
                onChange={(e) => setReportDescription(e.target.value)}
                rows={3}
                maxLength={1000}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setReportingMessageId(null)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleReport}
              disabled={createReport.isPending || !reportReason}
            >
              {createReport.isPending ? "Submitting…" : "Submit report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

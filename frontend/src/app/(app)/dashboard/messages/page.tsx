import type { Metadata } from "next";
import ChatView from "@/components/app/ChatView";

export const metadata: Metadata = { title: "Messages" };

export default function MessagesPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <ChatView />
    </div>
  );
}

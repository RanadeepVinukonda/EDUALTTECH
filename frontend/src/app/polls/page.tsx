import { redirect } from "next/navigation";

export default function PollsRedirectPage() {
  redirect("/dashboard/community");
}

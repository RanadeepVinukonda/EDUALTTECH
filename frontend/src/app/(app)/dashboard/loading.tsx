import Spinner from "@/components/ui/Spinner";

export default function DashboardLoading() {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] w-full items-center justify-center px-4">
      <Spinner label="Loading your dashboard…" />
    </div>
  );
}

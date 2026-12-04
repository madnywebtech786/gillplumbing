import { TableSkeleton } from "@/components/ui/States";

export default function Loading() {
  return <TableSkeleton columns={8} withFilters />;
}

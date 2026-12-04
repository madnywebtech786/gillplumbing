import { TableSkeleton } from "@/components/ui/States";

export default function Loading() {
  return <TableSkeleton columns={7} withFilters />;
}

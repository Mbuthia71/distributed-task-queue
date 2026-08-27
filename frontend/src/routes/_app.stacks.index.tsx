import { createFileRoute, Link } from "@tanstack/react-router";
import { Server, Plus } from "lucide-react";
import { useApiData } from "@/hooks/useApiData";
import { listStacks, type StackData } from "@/lib/services";

export const Route = createFileRoute("/_app/stacks/")({
  component: StacksPage,
});

const emptyStacks: StackData[] = [];

function StacksPage() {
  const { data: stacks } = useApiData(listStacks, emptyStacks, []);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Stacks</h1>
          <p className="text-sm text-muted-foreground">Multi-service Docker Compose deployments.</p>
        </div>
        <Link
          to="/stacks/new"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
        >
          <Plus className="size-4" /> New stack
        </Link>
      </div>

      <div className="neu-raised p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foreground text-left text-[11px] uppercase tracking-wider text-background">
                <th className="px-6 py-3 font-medium">Stack</th>
                <th className="px-6 py-3 font-medium">Slug</th>
                <th className="px-6 py-3 font-medium">Network</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Services</th>
              </tr>
            </thead>
            <tbody>
              {stacks.map((s) => (
                <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-6 py-4">
                    <Link
                      to="/stacks/$id"
                      params={{ id: s.id }}
                      className="font-medium text-foreground hover:text-primary"
                    >
                      {s.name}
                    </Link>
                  </td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{s.slug}</td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{s.network_name}</td>
                  <td className="px-6 py-4">
                    <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
                      {s.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{s.services?.length ?? 0}</td>
                </tr>
              ))}
              {stacks.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-sm text-muted-foreground">
                    No stacks yet. Create one to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

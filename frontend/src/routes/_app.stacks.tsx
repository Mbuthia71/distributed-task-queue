import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/stacks")({
  component: StacksLayout,
});

function StacksLayout() {
  return <Outlet />;
}

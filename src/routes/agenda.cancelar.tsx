import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { GoogleCancelPage } from "@/features/shop/agenda/GoogleCancelPage";

export const Route = createFileRoute("/agenda/cancelar")({
  ssr: false,
  head: () => ({
    meta: [
      { name: "robots", content: "noindex,nofollow,noarchive" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: CancelRoute,
});

function CancelRoute() {
  const access = useRouterState({ select: (s) => s.location.hash }).replace(/^#/, "");
  return <GoogleCancelPage key={access} access={access} />;
}

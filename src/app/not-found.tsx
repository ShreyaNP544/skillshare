import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";

export default function NotFound() {
  return (
    <section className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="text-md font-semibold text-brand-secondary">404</p>
      <h1 className="text-display-md font-semibold text-primary">
        We can't find that page
      </h1>
      <p className="max-w-md text-lg text-tertiary">
        It may have been removed, or you may not have access to it.
      </p>
      <Button size="lg" href={ROUTES.dashboard}>
        Go to dashboard
      </Button>
    </section>
  );
}

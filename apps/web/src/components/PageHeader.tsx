import Link from "next/link";
import { IconBack } from "./icons";

/** One header for inner pages: a small back link, the title, an optional action on the right. */
export function PageHeader({
  back,
  title,
  sub,
  action,
}: {
  back?: { href: string; label: string };
  title: React.ReactNode;
  sub?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-1">
      {back && (
        <Link
          href={back.href}
          className="-ml-1 flex min-h-11 items-center gap-1 self-start pr-2 text-[15px] font-bold text-action"
        >
          <IconBack width={20} height={20} />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-40">
          <h1 className="break-words text-[1.75rem] font-extrabold leading-tight">
            {title}
          </h1>
          {sub && (
            <p className="mt-0.5 text-[15px] leading-snug text-muted">{sub}</p>
          )}
        </div>
        {action}
      </div>
    </header>
  );
}

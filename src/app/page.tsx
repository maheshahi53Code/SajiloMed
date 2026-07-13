import Link from "next/link";

// TODO(marketplace): replaced by the full customer marketplace in deliverable 5.
export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-paper p-8">
      <div className="flex items-center gap-3">
        <div className="flex size-[46px] items-center justify-center rounded-full bg-primary text-[22px] font-bold text-white">
          S
        </div>
        <div className="text-[26px] font-bold">SajiloMed</div>
      </div>
      <p className="text-body">Customer marketplace coming up — surfaces:</p>
      <div className="flex gap-4 text-[15px] font-semibold">
        <Link href="/portal">Pharmacy ERP</Link>
        <Link href="/supplier">Supplier portal</Link>
        <Link href="/login">Sign in</Link>
      </div>
    </div>
  );
}

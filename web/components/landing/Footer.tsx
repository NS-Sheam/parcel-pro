export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2 text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold">
                P
              </span>
              <span className="text-base font-bold tracking-tight">ParcelPro</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Branch-to-branch courier platform for Bangla Express Courier Ltd. Simple booking,
              verified payments, and transparent tracking.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Navigation
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#tracking" className="transition-colors hover:text-white">
                  Track Parcel
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="transition-colors hover:text-white">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#rates" className="transition-colors hover:text-white">
                  Delivery Rates
                </a>
              </li>
              <li>
                <a href="#branches" className="transition-colors hover:text-white">
                  Branch Network
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Operations
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>Origin branch drop-off</li>
              <li>Prepaid via SSLCommerz (BDT)</li>
              <li>Full-amount COD at delivery</li>
              <li>Up to 3 delivery attempts</li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Support
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li className="font-mono text-slate-200">+880 9600-000123</li>
              <li>support@banglaexpress.example</li>
              <li>Sat – Thu, 9:00 AM – 8:00 PM BST</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© 2026 ParcelPro — Bangla Express Courier Ltd.</p>
          <p>English • BDT (৳) • Asia/Dhaka</p>
        </div>
      </div>
    </footer>
  );
}

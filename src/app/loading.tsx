export default function Loading() {
  return (
    <>
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-[130] h-[3px] bg-white/25 overflow-hidden pointer-events-none no-print"
      >
        <div className="h-full w-2/3 bg-[#F9C823] animate-pulse rounded-r-full" />
      </div>
      <div
        aria-busy="true"
        aria-label="Loading page"
        className="min-h-[62vh] flex flex-col items-center justify-center px-4 py-16 bg-white"
      >
        <div className="w-10 h-10 rounded-full border-[3px] border-[#F1DCE6] border-t-[#D70F64] animate-spin" />
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-[#D70F64]">
          STYLEORA
        </p>
      </div>
    </>
  );
}

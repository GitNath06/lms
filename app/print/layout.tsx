import React from 'react'

export default function PrintDocumentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div
      data-theme="light"
      data-print-root="true" className="light min-h-screen w-full bg-slate-100 text-zinc-950 py-5 px-3 sm:px-6 print:bg-white print:text-black print:p-0 print:m-0 print:min-h-0 overflow-y-auto"
    >
      {children}
    </div>
  )
}

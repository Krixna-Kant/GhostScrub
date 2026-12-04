// Vitest global setup

// Suppress noisy console errors from pdf-lib in test environment
const originalConsoleError = console.error
console.error = (...args: unknown[]) => {
  const msg = String(args[0])
  if (msg.includes('pdf-lib') || msg.includes('PDFDocument')) return
  originalConsoleError(...args)
}

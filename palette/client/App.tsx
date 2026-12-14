import { lazy, Suspense, useEffect, type ReactNode } from "react"
import { ThemeProvider } from "next-themes"
import { BrowserRouter, Route, Routes } from "./lib/router"
import Index from "./pages/Index"
import BrandPalette from "./pages/BrandPalette"
import TypePalette from "./pages/TypePalette"
import NotFound from "./pages/NotFound"
import { RequireAccess } from "./components/RequireAccess"
import { installSqueeze } from "./lib/squeeze"

// Shader Palette carries its own GPU engine, so it loads only when opened.
const ShaderPalette = lazy(() => import("./pages/ShaderPalette"))

/** Names the browser tab after the tool that is open. */
function Titled({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} — MBD Studio`
  }, [title])
  return <>{children}</>
}

export default function App() {
  useEffect(() => installSqueeze(), [])
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Routes>
          {/* Art Palette is the free tool and the front door. */}
          <Route path="/" element={<Titled title="Art Palette"><Index view="vocabulary" /></Titled>} />
          {/* Type Palette is free too: no purchase check. */}
          <Route path="/type" element={<Titled title="Type Palette"><TypePalette /></Titled>} />
          <Route path="/remix" element={<Titled title="Creative Remix"><RequireAccess><Index view="remix" /></RequireAccess></Titled>} />
          <Route path="/brand" element={<Titled title="Brand Palette"><RequireAccess tone="olive"><BrandPalette /></RequireAccess></Titled>} />
          {/* Shader Palette is free while it is new. */}
          <Route path="/shader" element={<Titled title="Shader Palette"><Suspense fallback={<main className="min-h-screen bg-[#A16C59]" />}><ShaderPalette /></Suspense></Titled>} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  )
}

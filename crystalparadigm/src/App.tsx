import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import BatteriesPage from "./pages/domains/Batteries";
import SupercapacitorsPage from "./pages/domains/Supercapacitors";
import RareEarthMagnetsPage from "./pages/domains/RareEarthMagnets";
import SolarCellsPage from "./pages/domains/SolarCells";
import AIGeneratorPage from "./pages/AIGenerator";
// import ResearchIntelligencePage from "./pages/ResearchIntelligence";
import AboutPage from "./pages/About";
import ContactPage from "./pages/Contact";
import BlogPage from "./pages/Blog";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/domains/batteries" element={<BatteriesPage />} />
          <Route path="/domains/supercapacitors" element={<SupercapacitorsPage />} />
          <Route path="/domains/rare-earth-magnets" element={<RareEarthMagnetsPage />} />
          <Route path="/domains/solar-cells" element={<SolarCellsPage />} />
          <Route path="/ai-generator" element={<AIGeneratorPage />} />
          {/* <Route path="/research-intelligence" element={<ResearchIntelligencePage />} /> */}
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

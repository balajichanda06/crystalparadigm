import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import BatteriesPage from "./pages/domains/Batteries";
import SupercapacitorsPage from "./pages/domains/Supercapacitors";
import RareEarthMagnetsPage from "./pages/domains/RareEarthMagnets";
import SolarCellsPage from "./pages/domains/SolarCells";
import AIGeneratorPage from "./pages/AIGenerator";
import AboutPage from "./pages/About";
import ContactPage from "./pages/Contact";
import BlogPage from "./pages/Blog";
import ProfilePage from "./pages/ProfilePage";
import HistoryPage from "./pages/HistoryPage";
import ProtectedRoute from "./components/ProtectedRoute";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes — no login required */}
            <Route path="/" element={<Index />} />
            <Route path="/domains/batteries" element={<BatteriesPage />} />
            <Route path="/domains/supercapacitors" element={<SupercapacitorsPage />} />
            <Route path="/domains/rare-earth-magnets" element={<RareEarthMagnetsPage />} />
            <Route path="/domains/solar-cells" element={<SolarCellsPage />} />
            <Route path="/ai-generator" element={<AIGeneratorPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/blog" element={<BlogPage />} />

            {/* Protected routes — require login */}
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

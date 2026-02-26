import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { SettingsPage } from "@/components/SettingsDialog";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import Report from "./pages/Report";
import Messages from "./pages/Messages";
import Diligence from "./pages/Diligence";
import AdminProfile from "./pages/admin/AdminProfile";
import AdminCompanies from "./pages/admin/AdminCompanies";
import AdminUserDetail from "./pages/admin/AdminUserDetail";
import AdminBranding from "./pages/admin/AdminBranding";
import AdminIntegrations from "./pages/admin/AdminIntegrations";
import AdminDeck from "./pages/admin/AdminDeck";
import AdminErrors from "./pages/admin/AdminErrors";
import AdminDatapoints from "./pages/admin/AdminDatapoints";
import AdminCanvasOverview from "./pages/admin/AdminCanvasOverview";
import AdminSystems from "./pages/admin/AdminSystems";
import AdminAgents from "./pages/admin/AdminAgents";
import AdminGates from "./pages/admin/AdminGates";
import AdminForms from "./pages/admin/AdminForms";
import AdminFormBuilder from "./pages/admin/AdminFormBuilder";
import AdminCommunications from "./pages/admin/AdminCommunications";
import AdminTiers from "./pages/admin/AdminTiers";
import AdminAccess from "./pages/admin/AdminAccess";
import Deck from "./pages/Deck";
import Onboarding from "./pages/Onboarding";

import Workload from "./pages/Workload";
import CalendarPage from "./pages/CalendarPage";
import AbiChat from "./pages/AbiChat";
import Relationships from "./pages/Relationships";
import { AppLayout } from "./components/AppLayout";
import NotFound from "./pages/NotFound";
import PublicPage from "./pages/PublicPage";
import FormPreview from "./pages/FormPreview";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            {/* Settings dialog removed - now rendered as a normal route */}

            <Routes>
              {/* Public share routes */}
              <Route path="/view/dashboard" element={<PublicPage />} />
              <Route path="/view/report" element={<PublicPage />} />
              <Route path="/view/deck" element={<PublicPage />} />
              <Route path="/forms/:formId/preview" element={<FormPreview />} />
              
              <Route path="/" element={<Navigate to="/report" replace />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<SignUp />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/report" element={<ProtectedRoute><Report /></ProtectedRoute>} />
              <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />

              {/* Settings routes - rendered by SettingsDialog overlay, but need route entries to prevent 404 */}
              <Route path="/settings" element={<Navigate to="/settings/profile" replace />} />
              <Route path="/settings/*" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

              {/* Admin Settings */}
              <Route path="/admin" element={<Navigate to="/admin/profile" replace />} />
              <Route path="/admin/profile" element={<ProtectedRoute requireAdmin><AdminProfile /></ProtectedRoute>} />
              <Route path="/admin/companies" element={<ProtectedRoute requireAdmin><AdminCompanies /></ProtectedRoute>} />
              <Route path="/admin/users/:userId" element={<ProtectedRoute requireAdmin><AdminUserDetail /></ProtectedRoute>} />
              <Route path="/admin/branding" element={<ProtectedRoute requireAdmin><AdminBranding /></ProtectedRoute>} />
              <Route path="/admin/integrations" element={<ProtectedRoute requireAdmin><AdminIntegrations /></ProtectedRoute>} />
              <Route path="/admin/deck" element={<ProtectedRoute requireAdmin><AdminDeck /></ProtectedRoute>} />
              <Route path="/admin/errors" element={<ProtectedRoute requireAdmin><AdminErrors /></ProtectedRoute>} />
              <Route path="/admin/canvas" element={<ProtectedRoute requireAdmin><AdminCanvasOverview /></ProtectedRoute>} />
              <Route path="/admin/datapoints" element={<ProtectedRoute requireAdmin><AdminDatapoints /></ProtectedRoute>} />
              <Route path="/admin/systems" element={<ProtectedRoute requireAdmin><AdminSystems /></ProtectedRoute>} />
              <Route path="/admin/agents" element={<ProtectedRoute requireAdmin><AdminAgents /></ProtectedRoute>} />
              <Route path="/admin/gates" element={<ProtectedRoute requireAdmin><AdminGates /></ProtectedRoute>} />
              <Route path="/admin/forms" element={<ProtectedRoute requireAdmin><AdminForms /></ProtectedRoute>} />
              <Route path="/admin/forms/:formId" element={<ProtectedRoute requireAdmin><AdminFormBuilder /></ProtectedRoute>} />
              <Route path="/admin/communications" element={<ProtectedRoute requireAdmin><AdminCommunications /></ProtectedRoute>} />
              <Route path="/admin/tiers" element={<Navigate to="/admin/access" replace />} />
              <Route path="/admin/access" element={<ProtectedRoute requireAdmin><AdminAccess /></ProtectedRoute>} />
              <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
              
              <Route path="/deck" element={<ProtectedRoute><Deck /></ProtectedRoute>} />
              <Route path="/workload" element={<ProtectedRoute><Workload /></ProtectedRoute>} />
              <Route path="/diligence" element={<ProtectedRoute><Diligence /></ProtectedRoute>} />
              <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
              <Route path="/relationships" element={<ProtectedRoute><Relationships /></ProtectedRoute>} />
              <Route path="/abi" element={<ProtectedRoute><AppLayout><AbiChat /></AppLayout></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;

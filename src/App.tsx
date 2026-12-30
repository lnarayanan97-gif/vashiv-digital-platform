import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppCatalogProvider } from './context/AppCatalogContext.tsx';
import { Layout } from './components/Layout.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AppsMarketplacePage } from './pages/AppsMarketplacePage.tsx';
import { AppDetailPage } from './pages/AppDetailPage.tsx';
import { DownloadsPage } from './pages/DownloadsPage.tsx';
import { ServicesPage } from './pages/ServicesPage.tsx';
import { ProjectsPage } from './pages/ProjectsPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import {
  AppPrivacyPage,
  AppSupportPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/LegalPages.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';

export default function App() {
  return (
    <AppCatalogProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/apps" element={<AppsMarketplacePage />} />
            <Route path="/apps/:slug" element={<AppDetailPage />} />
            <Route path="/downloads" element={<DownloadsPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/app-privacy" element={<AppPrivacyPage />} />
            <Route path="/app-support" element={<AppSupportPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppCatalogProvider>
  );
}

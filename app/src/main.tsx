import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import './index.css'
import { AppShell } from './layout/AppShell'
import Dashboard from './pages/Dashboard'
import Calendar from './pages/Calendar'
import Discussions from './pages/Discussions'
import Leads from './pages/Leads'
import Bookings from './pages/Bookings'
import Events from './pages/Events'
import Tasks from './pages/Tasks'
import Directory from './pages/Directory'
import Reports from './pages/Reports'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import { AccountDetail, BookingDetail, ContactDetail, EventDetail, LeadDetail } from './pages/Details'
import Placeholder from './pages/Placeholder'
import { CustomFields, DirectBookCapacity, DirectBookConfigure, DirectBookForms, DirectBookHours, Locations, PromoCodes, Users } from './pages/settings/Setup'
import { Automations, Billings, DiscussionGroups, DiscussionNotifications, EmailTemplates, FileLibrary, LeadForms, LineItemCategories, Menus, Picklists } from './pages/settings/Lists'
import { NotificationCenter, PublicListings, SalesGoals, TemplateCategories, TemplateDocuments } from './pages/settings/Docs'
import { AccountForm, BookingForm, ContactForm, EventForm, LeadForm } from './pages/Forms'

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'calendar', element: <Calendar /> },
      { path: 'discussion_center', element: <Discussions /> },
      { path: 'leads', element: <Leads /> },
      { path: 'leads/new', element: <LeadForm /> },
      { path: 'leads/:id/edit', element: <LeadForm edit /> },
      { path: 'bookings/:id/edit', element: <BookingForm /> },
      // The reference user may not edit contacts or accounts: the site sends them to the dashboard with a flash.
      { path: 'contacts/:id/edit', element: <Navigate to="/" replace state={{ flash: "You don't have permission to complete that action." }} /> },
      { path: 'accounts/:id/edit', element: <Navigate to="/" replace state={{ flash: "You don't have permission to complete that action." }} /> },
      { path: 'events/new', element: <EventForm /> },
      { path: 'events/:id/edit', element: <EventForm edit /> },
      { path: 'contacts/new', element: <ContactForm /> },
      { path: 'accounts/new', element: <AccountForm /> },
      { path: 'leads/:id', element: <LeadDetail /> },
      { path: 'bookings', element: <Bookings /> },
      { path: 'bookings/:id', element: <BookingDetail /> },
      { path: 'events', element: <Events /> },
      { path: 'events/:id', element: <EventDetail /> },
      { path: 'tasks', element: <Tasks /> },
      { path: 'contacts', element: <Directory tab="contacts" /> },
      { path: 'contacts/:id', element: <ContactDetail /> },
      { path: 'accounts', element: <Directory tab="accounts" /> },
      { path: 'accounts/:id', element: <AccountDetail /> },
      { path: 'reports', element: <Reports /> },
      { path: 'profile', element: <Profile /> },
      { path: 'settings', element: <Settings /> },
      { path: 'settings/users', element: <Users /> },
      { path: 'settings/locations', element: <Locations /> },
      { path: 'settings/custom_fields', element: <CustomFields /> },
      { path: 'settings/direct_bookings/configure', element: <DirectBookConfigure /> },
      { path: 'settings/direct_bookings/hours', element: <DirectBookHours /> },
      { path: 'settings/direct_bookings/capacity', element: <DirectBookCapacity /> },
      { path: 'settings/promo_codes', element: <PromoCodes /> },
      { path: 'settings/direct_booking_forms', element: <DirectBookForms /> },
      { path: 'settings/discussion_groups', element: <DiscussionGroups /> },
      { path: 'settings/billings', element: <Billings /> },
      { path: 'settings/automations', element: <Automations /> },
      { path: 'settings/picklist_categories', element: <Picklists /> },
      { path: 'settings/notifications', element: <DiscussionNotifications /> },
      { path: 'settings/menus', element: <Menus /> },
      { path: 'settings/packages', element: <Menus initial="Packages" key="p" /> },
      { path: 'settings/menu_items', element: <Menus initial="Items" key="i" /> },
      { path: 'settings/line_item_categories', element: <LineItemCategories /> },
      { path: 'settings/lead_forms', element: <LeadForms /> },
      { path: 'settings/file_library', element: <FileLibrary /> },
      { path: 'settings/email_templates', element: <EmailTemplates /> },
      { path: 'settings/template_documents', element: <TemplateDocuments /> },
      { path: 'settings/template_categories', element: <TemplateCategories /> },
      { path: 'settings/sales_goals', element: <SalesGoals /> },
      { path: 'settings/public_listings', element: <PublicListings /> },
      { path: 'notification_center', element: <NotificationCenter /> },
      { path: '*', element: <Placeholder title="Page not found" /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import {
  faHouse, faSquareCheck, faFolderOpen, faWrench, faClock, faTag,
  faEnvelope, faUsers, faPaste, faSackDollar, faSitemap, faServer, faTable, faBowlFood, faUtensils,
} from '@fortawesome/free-solid-svg-icons'
import { faRectangleList, faClone, faCommentDots } from '@fortawesome/free-regular-svg-icons'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui'
import { BRAND } from '../brand'

type Item = [IconDefinition, string, string, string]
const GROUPS: [string, Item[]][] = [
  ['General', [
    [faUsers, 'Users', '/settings/users', `Create and Edit Users who have access to your ${BRAND.name} site.`],
    [faHouse, 'Locations', '/settings/locations', 'Edit the Locations you are managing.'],
    [faRectangleList, 'Custom Fields', '/settings/custom_fields', 'Create and edit custom fields for your events, accounts and contacts.'],
    [faSquareCheck, 'Automations', '/settings/automations', 'Create or modify the automatic creation of tasks and discussions after various actions occur.'],
    [faUsers, 'Sales Performance Goals and Reporting', '/settings/sales_goals', 'Set sales goals for your event sales staff by month and view their progress.'],
    [faFolderOpen, 'File Library', '/settings/file_library', 'Manage your shared File Library.'],
  ]],
  ['Direct Book', [
    [faWrench, 'Configuration', '/settings/direct_bookings/configure', 'Configure Direct Book settings and preferences.'],
    [faClock, 'Location Hours', '/settings/direct_bookings/hours', 'Configure the hours that Direct Book events should be available for each location.'],
    [faClone, 'Direct Book Forms', '/settings/direct_booking_forms', 'Customize your Direct Book forms.'],
    [faTag, 'Promo Codes', '/settings/promo_codes', 'Manage promo codes for Direct Book bookings.'],
  ]],
  ['Discussions', [
    [faCommentDots, 'Discussion Email Notifications', '/settings/notifications', 'Set up the default email notification settings for events and documents.'],
    [faEnvelope, 'Discussion Email Templates', '/settings/email_templates', 'Edit and add email templates for event discussions that will show up for all users.'],
    [faUsers, 'Discussion Groups', '/settings/discussion_groups', 'Set up groups to easily manage users in a discussion.'],
  ]],
  ['Documents and Menus', [
    [faClone, 'Documents', '/settings/template_documents', 'Create and Edit Documents for your Events.'],
    [faSackDollar, 'Billing Details', '/settings/billings', 'Create and Edit your default Taxes and other Billing Details'],
    [faPaste, 'Content Templates', '/settings/template_categories', 'Create and Edit Content Templates. Templates allow you to easily insert predefined package/event setup details into your documents.'],
    [faSitemap, 'Menu Item Categories', '/settings/line_item_categories', 'Create and Edit Menu Item Categories for your documents'],
    [faServer, 'Picklists', '/settings/picklist_categories', 'Create and edit picklist items.'],
    [faRectangleList, 'Menus', '/settings/menus', 'Create and manage menus, packages, items, and options.'],
    [faBowlFood, 'Food Items', '/settings/food-items', 'The Excel food table and the rules that turn a guest count into trays, quarts and pieces.'],
    [faUtensils, 'Serviceware', '/settings/serviceware', 'Serviceware templates and the rules that count each (X) from the guest count.'],
  ]],
  ['Leads & Venue Marketplace', [
    [faRectangleList, 'Lead Forms', '/settings/lead_forms', 'Customize the way your Lead Form pages look. You can customize a form for each of your locations.'],
    [faTable, 'Venue Marketplace', '/settings/public_listings', "Add or Edit your venues' public listing on Venue Marketplace."],
  ]],
]

export default function Settings() {
  return (
    <div className="pb-[40px]">
      <PageHeader title="Settings" />
      <div className="space-y-[25px] px-[15px] pt-[20px]">
        {GROUPS.map(([g, items]) => (
          <section key={g} className="@container border-t border-line bg-white">
            <h2 className="border-b border-line px-[15px] py-[12px] text-[20px] leading-[22px]">{g}</h2>
            <div className="grid grid-cols-1 gap-x-[30px] gap-y-[20px] px-[24px] pt-[26px] pb-[36px] @min-[640px]:grid-cols-2">
              {items.map(([icon, title, to, desc]) => (
                <Link key={title} to={to} className="flex gap-[12px] hover:no-underline">
                  <FontAwesomeIcon icon={icon} className="mt-[2px] w-[30px] text-[24px] text-[#4b5563]" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="block text-[16px] leading-[20px] font-medium text-primary">{title}</span>
                    <span className="block text-[14px] leading-[20px] text-heading">{desc}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

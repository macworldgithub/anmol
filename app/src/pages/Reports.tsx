import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChartColumn, faLightbulb } from '@fortawesome/free-solid-svg-icons'
import { Button } from '../components/ui'
import { InfoAlert } from '../components/kit'

interface Report { title: string; desc: string; ranges: string[]; saved?: { name: string; by: string }[] }
const SECTIONS: { name: string; reports: Report[] }[] = [
  { name: 'Events', reports: [
    { title: 'Event Details Report', desc: 'View detailed event information filtered by date, status, room, and more. This report is useful for all manner of financial analysis.', ranges: ['This week', 'Next week', 'Next 3 months', 'MTD', 'YTD', 'Custom'] },
    { title: 'Event Picklist & Billing Items Report', desc: "View a breakdown of your events' menu and billing items. This report is useful for viewing menu items on a per-event basis.", ranges: ['This week', 'Next week', 'Next 3 months', 'Custom'], saved: [{ name: "Menu Items & Description Report - What's Cooking?", by: 'Ali Raza' }] },
    { title: 'Menu Items & Menu Package Report', desc: "View a breakdown of your events' menu and billing items. This report is useful for viewing menu items on a per-event basis.", ranges: ['This week', 'Next week', 'Next 3 months', 'Direct Book Events', 'Custom'] },
    { title: 'Event Financial Report', desc: 'See event financial information rolled up by year, quarter, or month and compare it to last quarter or year. This is a great high-level financial report.', ranges: ['By quarter', 'By week', 'By month', 'By year', 'Custom'] },
    { title: 'Event Sales Summary Report', desc: 'View event sales (Actual Sales for Definite and Closed events) by Location or Manager for an entire year, grouped by month, quarter, etc.', ranges: ['By quarter', 'By week', 'By month', 'Custom'] },
    { title: 'Event Payments Report', desc: 'Quickly determine which Events have outstanding or overdue payments. Also, see which Events have been paid and how much revenue they brought in.', ranges: ['Outstanding', 'Overdue', 'Paid', 'Custom'], saved: [{ name: 'AR Aging Report', by: 'Ali Raza' }] },
  ] },
  { name: 'Bookings', reports: [
    { title: 'Booking Details Report', desc: 'View detailed booking information filtered by date, status, and more. This report is useful for all manner of financial analysis.', ranges: ['This week', 'Next week', 'Next 3 months', 'MTD', 'YTD', 'Custom'] },
    { title: 'Booking Payments Report', desc: 'Quickly determine which Bookings have outstanding or overdue payments. Also, see which Bookings have been paid and how much revenue they brought in.', ranges: ['Outstanding', 'Overdue', 'Paid', 'All', 'Custom'] },
  ] },
  { name: 'Transaction Reports', reports: [
    { title: 'Refund Transaction Report', desc: 'This report offers insights into refund activities, facilitating efficient tracking and analysis of financial transactions within the system.', ranges: ['Last week', 'Last month', 'MTD', 'Custom'] },
    { title: 'Credit Card Transaction Report', desc: 'This report serves as a streamlined ledger, providing users with essential data for reconciliation purposes.', ranges: ['Last week', 'Last month', 'MTD', 'Custom'] },
  ] },
  { name: 'Direct Book', reports: [
    { title: 'Direct Book Details Report', desc: 'View detailed Direct Book Event information filtered by date submitted, conversion status, event style, and more.', ranges: ['This week', 'Next week', 'Next 3 months', 'MTD', 'YTD', 'Custom'] },
    { title: 'Direct Book Submissions Report', desc: 'See all detailed information for Direct Book Form submissions including how many were submitted, accepted, and rejected.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
  ] },
  { name: 'Email Deliverability', reports: [
    { title: 'Bounced Email Report', desc: "See which of your recipients' email addresses are bouncing and why, and clear an address once the problem on their end is fixed.", ranges: ['Last 30 days', 'Last year', 'Custom'] },
  ] },
  { name: 'Accounts and Contacts', reports: [
    { title: 'Accounts Report', desc: 'List all of your Accounts and their detailed information. Filter and group by city, state, and zipcode and more.', ranges: ['General Export', 'By zipcode', 'Custom'] },
    { title: 'Contacts Report', desc: 'List all of your Contacts and their detailed information. Filter and group by city, state, and zipcode and more.', ranges: ['General Export', 'By account', 'By zipcode', 'Custom'] },
    { title: 'Most Booked Contacts Report', desc: 'View your biggest accounts and contacts, ordered by number of Events and revenues earned.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
  ] },
  { name: 'Leads', reports: [
    { title: 'Lead Details Report', desc: 'View all detailed lead information. This is a good way to see a list of the leads you received over a period of time.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
    { title: 'Lead Conversions Report', desc: 'See a daily breakdown of the number of leads received daily and how many were converted to Events, contacts, or lost.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
  ] },
  { name: 'Additional Reports', reports: [
    { title: 'Activity Report', desc: 'View a list of activity that has happened across your site. Filter by user and the type of action.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
    { title: 'Task Report', desc: 'View a list of tasks that have been created or completed across your site. Filter by user and the type of task.', ranges: ['YTD', 'Last 6 months', 'Last 2 years', 'Custom'] },
  ] },
]

export default function Reports() {
  return (
    <div className="px-[15px] pb-[40px]">
      <h1 className="pt-[30px] pb-[20px] text-[30px] leading-[33px]">Reports<FontAwesomeIcon icon={faLightbulb} className="ml-[3px] -translate-y-[6px] text-[22px] text-avatar" /></h1>
      <InfoAlert className="py-[15px]">When exporting or sharing report data, please exercise caution to ensure that Guest or Client Personally Identifiable Information (PII) is not inadvertently disclosed.</InfoAlert>
      <div className="mt-[30px] flex justify-end"><Button size="sm" className="py-[6px]"><FontAwesomeIcon icon={faChartColumn} />My Exported Reports</Button></div>
      {SECTIONS.map(s => (
        <section key={s.name}>
          <h2 className="mt-[30px] mb-[10px] text-[20px] leading-[22px]">{s.name}</h2>
          <div className="space-y-[25px]">
            {s.reports.map(r => (
              <div key={r.title} className="grid grid-cols-2 gap-[30px]">
                <div className="border-t border-line bg-white p-[10px] pt-[20px]">
                  <h3 className="text-[16px] leading-[17.6px]"><a href="#" className="text-primary">{r.title}</a></h3>
                  <p className="mt-[30px] text-[14px]">{r.desc}</p>
                  <div className="mt-[30px] mb-[10px] flex flex-wrap gap-[4px]">
                    {r.ranges.map(x => <Button key={x} variant="white" className="border-line text-body">{x}</Button>)}
                  </div>
                </div>
                <div className="self-start border-t border-line bg-white p-[10px] pt-[20px]">
                  <h3 className="text-[16px] leading-[17.6px]">Saved Reports</h3>
                  {r.saved ? (
                    <table className="mt-[15px] w-full text-[14px]">
                      <thead><tr className="text-left font-bold text-heading"><th className="border-b border-line p-2">Report Name</th><th className="w-[160px] border-b border-line p-2">Schedule Status</th><th className="w-[80px] border-b border-line p-2 text-right">Actions</th></tr></thead>
                      <tbody>{r.saved.map(x => <tr key={x.name} className="bg-[#f9f9f9]"><td className="p-2"><a href="#">{x.name}</a><small className="block text-body">by {x.by}</small></td><td /><td /></tr>)}</tbody>
                    </table>
                  ) : <p className="mt-[12px] mb-[4px] text-[14px]">You do not have any saved reports for this type of report. To create one, start with one of the base reports listed to the left.</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChartColumn, faLightbulb } from '@fortawesome/free-solid-svg-icons'
import { Button } from '../components/ui'
import { InfoAlert } from '../components/kit'

interface Report { title: string; desc: string; ranges: string[]; saved?: { name: string; by: string }[] }
const SECTIONS: { name: string; reports: Report[] }[] = [
  { name: 'Events', reports: [
    { title: 'Event Details Report', desc: 'View detailed event information filtered by date, status, room, and more. This report is useful for all manner of financial analysis.', ranges: ['This week', 'Next week', 'Next 3 months', 'MTD', 'YTD', 'Custom'] },
    { title: 'Event Picklist & Billing Items Report', desc: "View a breakdown of your events' menu and billing items. This report is useful for viewing menu items on a per-event basis.", ranges: ['This week', 'Next week', 'Next 3 months', 'Custom'], saved: [{ name: 'Menu Items & Description Report - What\'s Cooking?', by: 'Ali Raza' }] },
    { title: 'Menu Items & Menu Package Report', desc: 'See which menu items and packages were sold across your events, with quantities and totals.', ranges: ['This week', 'Next week', 'Direct Book Events', 'Custom'] },
    { title: 'Event Financial Report', desc: 'Summarize event revenue by category over a period of time.', ranges: ['By quarter', 'By week', 'By month', 'By year'] },
    { title: 'Event Sales Summary Report', desc: 'Compare booked event sales across owners, locations and event styles.', ranges: ['This week', 'MTD', 'YTD', 'Custom'] },
    { title: 'Event Payments Report', desc: 'Track payments made on events, as well as outstanding and overdue balances.', ranges: ['Outstanding', 'Overdue', 'Paid', 'Custom'] },
  ] },
  { name: 'Bookings', reports: [
    { title: 'Booking Details Report', desc: 'View detailed booking information including deposits, totals and status.', ranges: ['This week', 'Next week', 'Next 3 months', 'Custom'] },
    { title: 'Booking Payments Report', desc: 'Track payments made on bookings.', ranges: ['All', 'Outstanding', 'Overdue', 'Paid'] },
  ] },
  { name: 'Transaction Reports', reports: [
    { title: 'Refund Transaction Report', desc: 'View all refunds processed through the payment gateway.', ranges: ['Last week', 'Last month', 'Custom'] },
    { title: 'Credit Card Transaction Report', desc: 'View all credit card transactions processed through the payment gateway.', ranges: ['Last week', 'Last month', 'Custom'] },
  ] },
  { name: 'Direct Book', reports: [
    { title: 'Direct Book Details Report', desc: 'View events booked online through Direct Book.', ranges: ['This week', 'Next week', 'Custom'] },
    { title: 'Direct Book Submissions Report', desc: 'See Direct Book submissions and how many converted to events.', ranges: ['Last 6 months', 'Last 2 years', 'Custom'] },
  ] },
  { name: 'Email Deliverability', reports: [
    { title: 'Bounced Email Report', desc: 'See emails that could not be delivered to your guests.', ranges: ['Last 30 days', 'Last year', 'Custom'] },
  ] },
  { name: 'Accounts and Contacts', reports: [
    { title: 'Accounts Report', desc: 'Export your accounts with their contact details and revenue.', ranges: ['General Export', 'By zipcode'] },
    { title: 'Contacts Report', desc: 'Export your contacts.', ranges: ['General Export', 'By account'] },
    { title: 'Most Booked Contacts Report', desc: 'See which contacts book the most events with you.', ranges: ['YTD', 'Custom'] },
  ] },
  { name: 'Leads', reports: [
    { title: 'Lead Details Report', desc: 'View detailed information on submitted leads.', ranges: ['This week', 'MTD', 'YTD', 'Custom'] },
    { title: 'Lead Conversions Report', desc: 'See how many leads turned into bookings and events, by source and owner.', ranges: ['MTD', 'YTD', 'Custom'] },
  ] },
  { name: 'Additional Reports', reports: [
    { title: 'Activity Report', desc: 'See the activity of your users across events, bookings and leads.', ranges: ['This week', 'Last week', 'Custom'] },
    { title: 'Task Report', desc: 'View tasks by assignee, due date and status.', ranges: ['This week', 'Next week', 'Custom'] },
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
                  ) : <p className="mt-[12px] mb-[10px] text-[14px]">You do not have any saved reports for this type of report. To create one, start with one of the base reports listed to the left.</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

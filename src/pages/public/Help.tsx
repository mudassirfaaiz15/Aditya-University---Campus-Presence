import { Accordion } from 'radix-ui';
import { ChevronDown } from 'lucide-react';
import { PageHeader } from '@/components/ui';

const FAQ = [
  ['How do students search for faculty?', 'Open the Cabin Directory. Search by full or partial name, initials (e.g. “mvr”), department (IT, CSE, AIML…), designation (Dean, HoD, Registrar) or cabin. Filter by availability, department, senior officials or bookmarks, and sort by name, department, availability or recent updates.'],
  ['What do the status colours mean?', 'Green = Available, Red = Unavailable, Amber = In a meeting, Orange = At lunch, Grey = On leave, Light grey = Unconfirmed. Unconfirmed means nobody has confirmed availability today — it is not the same as Unavailable. Every badge also shows a text label.'],
  ['How do officials update availability?', 'Sign in with your employee ID. Open Update Availability (or click your avatar in the header), choose Available, Unavailable, In a meeting, On leave or At lunch, optionally add an expected return time and note. The update is saved to the database first and then pushed live to every open directory.'],
  ['How do operators manage assigned officials?', 'Operators (faculty assistants) open My Assigned Officials and use the same status controls for each official assigned to them. Operators cannot update officials who are not assigned to them — this is enforced by the database.'],
  ['How does the daily reset work?', 'Every Monday–Saturday at 5:00 PM IST, all statuses return to Unconfirmed automatically, even if nobody has the app open (a scheduled database job). Statuses confirmed after 5 PM or on Sunday stay valid for 2 hours. History is never deleted.'],
  ['How do placement faculty upload Excel sheets?', 'Open a placement program → Roster → Import. Drag in an .xlsx or .csv file, choose the worksheet, confirm the automatically detected columns (roll number, name, department, section, phone, email, proctor details), review the preview and import. Format roll-number and phone columns as Text in Excel to keep leading zeros. Re-importing updates existing students and adds new ones without duplicates.'],
  ['How is attendance marked?', 'Create a session (e.g. Morning Session) — it snapshots the current roster so later imports never change past sessions. Every student starts Unmarked. Mark Present/Absent individually, or select several and bulk-mark. Click an absent student to see their and their proctor\'s contact details (authorised staff only).'],
  ['How are reports exported?', 'From a session or the Reports page, download CSV or Excel. Contact details are excluded by default; spreadsheet formula injection is neutralised automatically.'],
  ['How does Ask Campus work?', 'Ask Campus answers from the live database using only data your role may see. Simple questions use a fast lookup; complex ones use a generative AI model grounded in database tools. It is read-only and cannot change statuses or attendance.'],
  ['I forgot my password', 'Accounts use roll numbers and employee IDs without email, so ask the Campus Presence administrator to reset it. You can change your password any time from Settings.'],
];

export default function Help() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <PageHeader eyebrow="Help Center" title="How Campus Presence works" description="Everything students, officials, operators and placement faculty need to know." />
      <Accordion.Root type="single" collapsible className="space-y-3">
        {FAQ.map(([q, a]) => (
          <Accordion.Item key={q} value={q} className="card overflow-hidden">
            <Accordion.Header>
              <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold hover:text-brand">
                {q}<ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content className="px-5 pb-4 text-[14px] text-ink-2">{a}</Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </div>
  );
}

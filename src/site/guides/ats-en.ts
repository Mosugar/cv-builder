import { newId } from '../../cv/defaults';
import { d, makeExample } from './example';
import type { GuideContent } from './index';

export const atsEn: GuideContent = {
  title: 'ATS-friendly resume: what actually matters – CV Builder',
  description:
    'What applicant tracking systems (ATS) do with your resume, what helps them read it, what is a myth, and how to check your own PDF in two minutes.',
  h1: 'A resume that hiring software can read',
  intro: [
    'Many employers receive applications in an ATS (applicant tracking system): software that stores resumes, extracts their text and helps recruiters sort and search them.',
    'If the software misreads your resume, a job can end up in the wrong field, or not show up in a search at all. Here is what really helps, and what is a myth.',
  ],
  sections: [
    {
      title: 'What an ATS does, and what it doesn’t',
      blocks: [
        {
          p: 'An ATS extracts the text of your file and tries to sort it into fields: name, contact details, jobs, dates, education, skills. Recruiters then search the applications, often by keyword, and read the resumes they pick.',
        },
        {
          p: 'There is no single “ATS”: there are many products, each configured differently by each employer, and some are old. Automatic rejections can also come from the questions on the application form (availability, driving licence, right to work), not only from the resume. But a resume that is misread is still hard to find and hard to read.',
        },
      ],
    },
    {
      title: 'What really helps',
      blocks: [
        {
          ul: [
            'A single column, so the text has only one possible reading order.',
            'Real text: not a scan, not an image saved as a PDF.',
            'Standard section headings: Experience, Education, Skills, Languages.',
            'For each job, the title and the employer, then the dates written in full on their own line, just below.',
            'Your contact details in the body of the document, not in a word processor’s header or footer, which some software ignores.',
            'No information that exists only in an icon, a chart or a skill bar.',
            'The format the listing asks for: a text PDF almost always works, a Word file if that is what they ask for.',
          ],
        },
      ],
    },
    {
      title: 'Keywords, without cheating',
      blocks: [
        {
          p: 'Recruiters search with the words of their own listing. Use them when they truly describe your experience: the exact name of a tool, a certification, a job title equivalent to yours.',
        },
        {
          p: 'Avoid keyword lists copied from the listing and hidden white text: a person always reads the resume in the end, and some software shows that text in plain sight.',
        },
      ],
    },
    {
      title: 'Be wary of “ATS scores”',
      blocks: [
        {
          p: 'No public tool knows which ATS an employer uses or how it is configured. An “ATS score” is an estimate made up by the tool that calculates it. It can serve as a checklist, not as a guarantee.',
        },
        { p: 'That is why CV Builder shows no score: the review points out concrete problems, and you decide.' },
      ],
    },
    {
      title: 'Check your PDF in two minutes',
      blocks: [
        { p: 'You can see roughly what software reads:' },
        {
          ul: [
            'open your PDF, select all the text (Ctrl+A or ⌘+A) and copy it;',
            'paste it into a plain text editor;',
            'check that everything is there, in order, with accents, and that words are not stuck together or split.',
          ],
        },
        {
          p: 'Look closely at words with “fi” or “fl”: some fonts merge them into one character (a ligature) that some software reads badly. If the pasted text is jumbled, that is probably what an ATS sees too.',
        },
      ],
    },
    {
      title: 'What CV Builder does, and its limits',
      blocks: [
        {
          p: 'CV Builder makes a single-column PDF of real text, with standard headings, the dates on their own line under each job, and no ligatures. Our automated tests read the PDFs back with three text extraction tools (pdftotext, pdf.js and MuPDF).',
        },
        {
          p: 'Those tools are not real ATS products, and no ATS product was tested directly. Nobody can honestly guarantee that a resume will pass every ATS. What you write still matters more than the layout.',
        },
      ],
    },
  ],
  exampleTitle: 'Example: a simple resume that is easy for software to read',
  exampleIntro:
    'One column, standard headings, full dates and skills that use the vocabulary of the job. The person and the companies are fictional.',
  example: () =>
    makeExample('en', {
      contact: {
        fullName: 'Sarah Mitchell',
        headline: 'Accounts Payable Specialist',
        email: 'sarah.mitchell@example.com',
        phone: '+44 7700 900000',
        location: 'Manchester, UK',
      },
      summary:
        'Accounts payable specialist with five years of experience in small businesses and an accounting firm. I handle the full cycle, from receiving invoices to payment runs, and prepare month-end closing.',
      experience: [
        {
          id: newId(),
          title: 'Accounts Payable Specialist',
          employer: 'Northway Supplies (fictional)',
          city: 'Manchester',
          start: d('2022', '01'),
          end: d('', ''),
          current: true,
          description:
            'Entered and checked supplier invoices, matched them with purchase orders\nPrepared payment runs and followed up on overdue items\nBank reconciliations and month-end closing',
        },
        {
          id: newId(),
          title: 'Accounting Assistant',
          employer: 'Hartley & Co Accountants (fictional)',
          city: 'Stockport',
          start: d('2020', '09'),
          end: d('2021', '12'),
          current: false,
          description: 'Bookkeeping for small business clients\nPrepared VAT returns',
        },
      ],
      education: [
        {
          id: newId(),
          degree: 'AAT Level 3 Diploma in Accounting',
          school: 'Pennine College (fictional)',
          city: 'Manchester',
          start: d('2018', '09'),
          end: d('2020', '06'),
          current: false,
          description: '',
        },
      ],
      skills: ['Accounts payable', 'Bank reconciliation', 'VAT returns', 'Sage 50', 'Excel (VLOOKUP, pivot tables)'].map((name) => ({ id: newId(), name })),
      languages: [
        { id: newId(), name: 'English', level: 'native' },
        { id: newId(), name: 'French', level: 'intermediate' },
      ],
    }),
};

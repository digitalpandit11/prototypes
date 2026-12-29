/* Lookup lists and fixed rules. In Laravel these become enums / lookup tables. */
(function (root) {
  const LMS = (root.LMS = root.LMS || {});

  LMS.STAGES = ['New Lead', 'Contact Attempted', 'Connected', 'Lead Qualified', 'Counselling Scheduled',
    'Counselling Completed', 'Demo / Test Scheduled', 'Demo / Test Attended', 'Admission Follow-up',
    'Admission Initiated', 'Admission Confirmed'];

  LMS.OUTCOMES = ['Not Contactable', 'Future Prospect', 'Not Interested', 'Not Eligible',
    'Lost to Competitor', 'Duplicate', 'On Hold', 'Invalid Lead'];

  /* Outcomes counted in lost-lead analysis (On Hold / Future Prospect / Duplicate are not "lost"). */
  LMS.LOST = ['Not Contactable', 'Not Interested', 'Not Eligible', 'Lost to Competitor', 'Invalid Lead'];
  /* Outcomes after which no follow-up is expected. */
  LMS.CLOSED = ['Not Interested', 'Not Eligible', 'Lost to Competitor', 'Duplicate', 'Invalid Lead', 'Not Contactable'];

  LMS.PRIORITIES = ['Hot', 'Warm', 'Cold', 'Unclassified'];

  LMS.LOST_REASONS = ['Fees too high', 'Joined another institute', 'Preferred branch unavailable', 'Timing unsuitable',
    'Online course preferred', 'No response', 'Parent not interested', 'Academic eligibility', 'Admission postponed', 'Other'];

  LMS.COMPETITORS = ['Summit Classes (fictional)', 'BrightPath Tutorials (fictional)', 'Vertex Academy (fictional)', 'Online-only platform'];

  /* name, icon (lucide), colour, paid channel */
  LMS.SOURCES = [
    ['Meta Ads', 'megaphone', '#1877f2', true],
    ['Facebook Organic', 'facebook', '#3b5998', false],
    ['Instagram Organic', 'instagram', '#d6249f', false],
    ['Google Search Ads', 'search', '#ea4335', true],
    ['Google Display Ads', 'layout-panel-top', '#fb8c00', true],
    ['YouTube Ads', 'youtube', '#ff0000', true],
    ['LinkedIn Ads', 'linkedin', '#0a66c2', true],
    ['Organic Google Search', 'globe', '#34a853', false],
    ['Website Enquiry Form', 'clipboard-list', '#4f46e5', false],
    ['Website Landing Page', 'app-window', '#7c3aed', false],
    ['Email Enquiry', 'mail', '#0891b2', false],
    ['Justdial', 'phone-forwarded', '#f97316', true],
    ['WhatsApp', 'message-circle', '#16a34a', false],
    ['Inbound Phone Call', 'phone-incoming', '#0d9488', false],
    ['Walk-in Enquiry', 'footprints', '#a16207', false],
    ['Referral', 'users', '#9333ea', false],
    ['Education Exhibition', 'presentation', '#be123c', false],
    ['Other', 'circle-ellipsis', '#64748b', false]
  ].map(([name, icon, color, paid]) => ({ name, icon, color, paid, active: true }));

  LMS.CATEGORIES = ['JEE Main', 'JEE Advanced', 'NEET', 'Foundation', 'Crash Course', 'Repeater'];

  LMS.ACTIVITY_TYPES = ['Call', 'WhatsApp', 'Email', 'Meeting', 'Counselling', 'Note', 'Fee discussion', 'Demo', 'Follow-up', 'Other'];

  /* Calendar event types -> colour + group. */
  LMS.TASK_TYPES = {
    'Follow-up call': { color: '#4f46e5', group: 'follow' },
    'Counselling': { color: '#0891b2', group: 'counselling' },
    'Demo lecture': { color: '#9333ea', group: 'demo' },
    'Entrance test': { color: '#d97706', group: 'demo' },
    'Scholarship test': { color: '#ca8a04', group: 'demo' },
    'Admission meeting': { color: '#16a34a', group: 'follow' },
    'Payment reminder': { color: '#dc2626', group: 'follow' },
    'Parent meeting': { color: '#db2777', group: 'follow' }
  };
  LMS.TASK_STATUS = ['Scheduled', 'Confirmed', 'Completed', 'Rescheduled', 'No-show', 'Cancelled'];
  LMS.OPEN_STATUS = ['Scheduled', 'Confirmed', 'Rescheduled'];
  LMS.TASK_PRIORITY = ['High', 'Medium', 'Low'];

  LMS.PAY_MODES = ['UPI', 'Cash', 'Bank Transfer', 'Debit/Credit Card', 'Cheque', 'Payment Gateway'];

  /* key, label, mandatory */
  LMS.DOCUMENTS = [
    ['photo', 'Student photograph', true],
    ['identity', 'Aadhaar card or permitted identity proof', true],
    ['marksheet', 'Previous class marksheet', true],
    ['leaving', 'School leaving certificate (if applicable)', false],
    ['parentId', 'Parent/guardian identity proof', true],
    ['form', 'Admission form', true],
    ['testResult', 'Scholarship test result (if applicable)', false],
    ['other', 'Other required documents', false]
  ];

  LMS.ROLES = {
    admin: { label: 'Super Admin', can: ['edit', 'assign', 'admit', 'confirm', 'reports', 'settings'], nav: null },
    manager: { label: 'Branch Manager', can: ['edit', 'assign', 'admit', 'confirm', 'reports'], nav: null },
    counsellor: { label: 'Admission Counsellor', can: ['edit', 'admit'], nav: ['dashboard', 'leads', 'calendar', 'counselling', 'admissions'] },
    marketing: { label: 'Marketing Manager', can: ['reports'], nav: ['dashboard', 'leads', 'reports'] }
  };

  LMS.SCHEMA_VERSION = 1;
})(typeof window !== 'undefined' ? window : globalThis);

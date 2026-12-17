export const tutorialTopics = [
  [
    "Home",
    [
      [
        "Overview and navigation",
        "Estimated balance is opening balance plus dated income minus expenses through today. This month net is income minus expenses through today. Open tasks counts all not Done. Upcoming items counts agenda events.",
        "Open Home. Review the four summary cards. Click a section tile to navigate.",
        "metrics"
      ],
      [
        "Coming up",
        "Seven days including today and empty dates; local events and visible Google calendars, not university assessments or a separate task list.",
        "Connect Google Calendar in Calendar if desired. Tick visible calendars. Return to Home to review dates and event times.",
        "agenda"
      ]
    ]
  ],
  [
    "University",
    [
      [
        "Semesters and courses",
        "Semesters keep course records separate. Final exam weight is the percentage of the entire course, zero if no exam.",
        "Enter semester name and save. Select Active semester. Enter course name and final exam weight under Courses and save. Switch semesters as needed.",
        "semester"
      ],
      [
        "Assessment grades and weights",
        "Weight is the share of the entire course. Blank grade is ungraded, zero is an actual zero. Due dates are optional and do not automatically create calendar events.",
        "Choose a course under Add or edit assessment. Enter title, weight, optional due date and grade percentage. Save. Filter by course; Edit or Delete records. Delete assessments before courses and courses before semesters.",
        "assessment"
      ],
      [
        "Current average and overall points",
        "Graded weight is total weight of graded items; overall points are sum of weight × grade ÷ 100; current average is points ÷ graded weight × 100. Ungraded items do not count as zero.",
        "Enter grades as percentages. Review the course row. An 80% grade on a 20% assessment earns 16 overall points and an 80% average if it is the only grade.",
        "grade"
      ],
      [
        "Final exam passing calculator",
        "Targets 50% overall. Assumes remaining coursework averages the current coursework average. Required exam = (50 − earned points − estimated remaining coursework points) ÷ final exam weight × 100. Below zero means zero suffices under assumptions; above 100 means not achievable.",
        "Set final exam weight on course, not as another assessment. Enter coursework weights and grades. Review calculator; total listed weights plus final weight cannot exceed 100%. Estimates become more reliable when coursework is graded.",
        "exam"
      ]
    ]
  ],
  [
    "To Do",
    [
      [
        "Tasks, categories and priority",
        "Work, Personal or All (both), Normal/High/Low priority, optional due date and notes. Avoid confidential employer/client data.",
        "Expand Add task. Enter title, category, priority, due date and notes. Choose status and save. Edit or Delete using task card. To delete using AI, request the exact task title (add due date or category if ambiguous), then Review deletion and Confirm deletion. The task disappears from the dashboard calendar; Google events are unaffected.",
        "task"
      ],
      [
        "Statuses, completion and filters",
        "To do, In progress, Waiting, Done. Completion percentage is Done divided by all tasks. Dated unfinished tasks appear on Calendar.",
        "Change Status directly on task card. Filter by category or status, Clear filters to reset. Hide completed hides cards without deleting; Show completed restores them.",
        "status"
      ]
    ]
  ],
  [
    "Calendar",
    [
      [
        "Schedule and views",
        "Local events, dated unfinished tasks and visible Google events in Toronto time. Week is a time grid, Month a date grid. Google colors use available calendar/event colors; work tasks orange, personal blue, both split.",
        "Choose Week or Month. Arrows move one period; Today returns to current date. Scroll time grid. Click event for details where supported.",
        "calendar"
      ],
      [
        "Connect Google calendars",
        "Separate optional authorization. Checkboxes control visibility not deletion; owner/writer calendars editable. Authorization can expire.",
        "Click Connect Google Calendar and approve permissions. Tick calendars to display. Refresh reloads, Reconnect renews authorization, Disconnect removes connection. Sign out clears connection.",
        "connect"
      ],
      [
        "Create and edit Google events",
        "Google events live in connected calendar. All-day end is inclusive in form. Timed end must follow start. Toronto time; no automatic guest invitations.",
        "In Add Google event choose writable calendar, title, All day if needed, Start/End, location and description. Click Add Google event. Click an event then pencil to edit, Save Google event; trash to delete with confirmation. Recurring occurrence only; no guest/series editor.",
        "googleevent"
      ],
      [
        "Dashboard events and tasks",
        "Separate Add event form creates dashboard-only events, not Google events. Empty Time means all-day. Dated unfinished To Do tasks also appear. University assessments do not auto-create events.",
        "Enter Event, Date, optional Time, Location/notes and Description under Add event. Save. Edit/Delete in Events register. Manage tasks in To Do.",
        "localevent"
      ],
      [
        "Search events",
        "Search all connected Google calendars including hidden ones, local events and task matches, including recurring occurrences. Blank dates default to today through three years ahead.",
        "Enter search term and optional From/To at Search events. Click Search. Click result for details; edit/delete if permitted. Clear resets. Some calendar failures may yield partial results.",
        "search"
      ]
    ]
  ],
  [
    "Finances",
    [
      [
        "Balance and transactions",
        "Balance is opening balance plus dated income minus expenses through today. Month-to-date totals exclude future entries. Month-end forecast is Average-case estimate, not bank data. CAD.",
        "Choose Expense or Income, positive Amount, Date, Category, optional Description, Repeat, optional End date; save. Set opening balance in Settings.",
        "transaction"
      ],
      [
        "Categories and gas price",
        "Income: Paycheck, Other Income. Fixed: Car Payments, Car Insurance, Subscriptions. Variable: Food, Gas, Shopping, Entertainment, Other. Gas price is cents per litre, separate from amount paid.",
        "Choose Type first. Select Gas, enter total paid in Amount, optionally enter 145.9 for $1.459/L. Other categories have optional description.",
        "gas"
      ],
      [
        "Recurring payments and register",
        "Once, Weekly, Biweekly, Monthly, Yearly. Dates automatically affect balance; future entries affect forecast. Editing/deleting a series affects all occurrences. Register date filters apply to series start dates.",
        "Set first payment Date and Repeat; optional End date. To change future payments end old series and create a new one. Filter register by From/To and Category; Clear filters.",
        "repeat"
      ],
      [
        "Spending Budget",
        "Monthly budget set in Settings. Daily = monthly ÷ days in month; yearly = monthly × 12. Only variable expenses already due count; fixed expenses excluded. Zero budget means not set.",
        "Save Monthly spending budget in Settings. In Finances choose Day/Month/Year; arrows navigate periods, Current resets. Read spent, percentage, remaining/over budget.",
        "budget"
      ],
      [
        "Selected month and Upcoming payments",
        "Select month controls planned month summaries. Upcoming payments lists scheduled expenses after today in chosen month. Deducted automatically on dates, not confirmed bank payments.",
        "Choose month in Select month. Review remaining payment dates, descriptions, amounts and repeat. Update series if schedule changes.",
        "payments"
      ],
      [
        "Monthly breakdown",
        "Expands transaction occurrences into daily grid, totals and category breakdown. Future scheduled items may appear.",
        "Choose breakdown month, category filter and a day to inspect transactions; clear day selection to return to whole month.",
        "breakdown"
      ],
      [
        "Budget recommendation",
        "Separate from Spending Budget. Essentials: Food, Car Payments, Car Insurance, Gas; discretionary: other expenses. Savings target = planned income × savings percentage. Allowed discretionary = max(0, income − essentials − savings target).",
        "Set Savings target (%) in Settings. Select month. Compare Recommended and Planned amounts. No income makes recommendation uninformative.",
        "recommend"
      ],
      [
        "Financial projections: chart and horizons",
        "Starts at actual balance today. Adds scheduled future income and estimated paychecks, subtracts scheduled expenses and extra variable estimate. Actual line and Best green, Average blue, Worst red. Dashed divider is today. No inflation/investment returns; hypothetical, not transactions or guarantees.",
        "Choose 3M/6M/1Y/2Y/5Y/10Y in Financial projections. Compare end balances and graph. Explore projected month shows estimated/scheduled paychecks and expenses. Switch scenario in Monthly projection breakdown to inspect income, expenses, ending balance. Negative worst case triggers warning.",
        "forecast"
      ],
      [
        "Forecast settings: paycheck sample and payday",
        "Only one-time Paycheck income dated through today is observed. Last 4/6/12/24/all. Average = mean; Best/Worst = mean of highest/lowest third rounded down, minimum one. Estimated paydays every 14 days from latest observed check or future override. Scheduled paychecks within 3 days replace one estimate each; recurring income is scheduled not observed. No history means no estimated check.",
        "Record actual one-time paychecks. Expand Forecast settings, select sample, optional Next payday override, Apply settings. Pay frequency read-only biweekly. Paycheck analysis shows sample and amounts; fewer than six is limited data.",
        "paycheck"
      ],
      [
        "Forecast settings: variable expenses",
        "Historical spending average uses up to three previous complete months since earliest transaction. Monthly spending budget uses configured limit. Scheduled expenses only adds no extra estimate. Extra = max(0, target − booked variable expenses); current month target capped by remaining budget and fraction of days remaining.",
        "Choose Variable expense estimation mode in Forecast settings and Apply settings. Inspect estimated variable spending in Explore projected month. Without complete history use budget or scheduled only.",
        "expenseforecast"
      ]
    ]
  ],
  [
    "Workspace",
    [
      [
        "Tabs and page editor",
        "Each page has tab name, heading, description and boxes. Tab name is navigation label; heading is page title.",
        "Click + New page, enter details, add tools and save. Select tab, Edit then Edit page / tools to modify. Drag tabs in Edit mode to reorder. Done finishes layout edits; Cancel changes abandons them.",
        "workspace"
      ],
      [
        "Manage Tabs",
        "Hidden pages retain all data; not deleted.",
        "Exit Edit mode. Open Manage Tabs, uncheck to hide or check to show. Show All Tabs restores visibility. Rename using page editor.",
        "tabs"
      ],
      [
        "Moving, resizing and multi-select",
        "12-column grid snaps to edges and avoids occupied areas without moving stationary boxes. Group selection moves multiple boxes.",
        "Click Edit. Drag headings to move; any edge/corner to resize. Shift-click headings or drag empty board to select multiple. Select all/Deselect. Delete selected removes boxes; Done finishes, Cancel changes restores layout.",
        "layout"
      ],
      [
        "Quick Links",
        "Searchable website names, URLs and categories; links open in new tab.",
        "Edit → + Quick links, set box title, add link name/category/HTTP(S) URL, save page. Search by name/category/URL. Edit box to update links.",
        "links"
      ],
      [
        "Knowledge Base",
        "Searchable titled categorized notes. Post and edit individual notes in normal view.",
        "Edit → + Knowledge base, title and initial notes, save. In normal view enter Title, Category (optional), Note; Post Note. Search, Edit or Delete individual notes.",
        "notes"
      ],
      [
        "Text Box",
        "Free-text input remembers its value separately from default. Placeholder is empty-input hint, not a dynamic template token.",
        "Edit → + Text box, label, initial text, optional placeholder hint, save. Type in normal view. Changing default may not replace already saved input.",
        "textbox"
      ],
      [
        "Dropdown",
        "One selection from options, saved. Standalone dropdown does not change another box.",
        "Edit → + Dropdown. Enter label and options one per line. Save. Select option. Use dynamic copy or Linked Values for generated output.",
        "dropdown"
      ],
      [
        "Checklist",
        "Independently checkable items remember checked state; not To Do tasks or calendar events.",
        "Edit → + Checklist, label and items one per line. Save. Check/uncheck in normal view.",
        "checklist"
      ],
      [
        "Copy Button and multiple outputs",
        "Reusable text; each output has preview label, copy button label and template text. Multiple outputs can copy separate subject/body.",
        "Edit → + Copy button. Set box title, no picker for static text, enter preview label, button label and text. Add outputs and save; click relevant Copy button.",
        "copy"
      ],
      [
        "Dynamic Copy: placeholders and dropdowns",
        "Literal token like {{MONTH}} replaced everywhere in templates by matching dropdown selection. Multiple independent placeholders; unselected tokens remain visible.",
        "In Copy button editor choose Dropdown mode. Add placeholder word {{MONTH}}, label Month and options one per line. Add {{DATE}} and its options if needed. Put exact tokens in text, save, select values and copy updated output.",
        "placeholder"
      ],
      [
        "Dynamic Copy: dropdown plus checklist",
        "Dropdown + Checklist tracks used options of first placeholder. Checked options highlighted, not removed or automatically selected. Other dropdowns substitute normally.",
        "Select Dropdown + Checklist mode. Set checklist label, first placeholder and options, other placeholders as needed. Enter exact tokens in text and save. Select and copy value; check it when used.",
        "pickercheck"
      ],
      [
        "Linked Values",
        "Each dropdown option has its own complete output names and values, e.g. Meeting request subject/body vs Follow-up subject/body. Mask hides visually, not encryption; no passwords/secrets.",
        "Edit → + Linked values. Tool name and dropdown label. Add unique option names and fields; click grey output name to rename, plus adds output. Save. Choose option and copy fields; Show reveals masked values.",
        "linked"
      ]
    ]
  ],
  [
    "Vehicle",
    [
      [
        "Maintenance and service history",
        "Service name, date, CAD cost, optional odometer km, next service date and notes. Latest mileage is highest recorded; total cost sums records. Next date not automatic Google event.",
        "Enter details in Maintenance record and save. Review metrics and Service history. Edit or Delete to manage records.",
        "vehicle"
      ]
    ]
  ],
  [
    "Settings",
    [
      [
        "Preferences and theme",
        "Opening balance immediately before earliest entry. Savings target percentage for recommendation; monthly spending budget for variable spending. Appearance light/dark.",
        "Enter values in Preferences, choose Appearance, Save preferences. Daily/yearly equivalents displayed. Top Theme button also switches theme.",
        "settings"
      ],
      [
        "AI eligibility and permissions",
        "Optional, saved per account. Age 18+, Gemini eligibility/privacy terms. Personal toggle and admin permissions both apply.",
        "Use Update eligibility and consent to accept or decline. Enable/Disable AI Assistant if eligible and permitted. Regular dashboard still works.",
        "consent"
      ],
      [
        "Data, backups and account",
        "Approved account records sync via Firebase; Google Calendar separate. JSON backup, finance CSV export. Import replaces data after confirmation. Delete all data clears synced dashboard records, not Google events.",
        "Export JSON backup or Export finance CSV. Import JSON backup and confirm replacement only when intended. Keep backups private. Wait for cloud saving before sign out.",
        "backup"
      ],
      [
        "Access management (administrators only)",
        "Owner approves/denies/revokes, promotes/demotes, controls AI access and deletes eligible user data. Delegated admins manage ordinary users. Revocation retains data. Owner protected. AI restrictions application-level.",
        "Use Access Management if authorized. Filter status, role and AI access, Reset filters or Refresh requests. Choose correct account/action. Demote admin before revocation. Review destructive actions.",
        "admin"
      ]
    ]
  ],
  [
    "MyLife AI",
    [
      [
        "Opening, closing and keyboard shortcuts",
        "The AI button expands into chat. Minimize to keep your conversation, files and draft on this page. Reloading or signing out clears them. You need AI access and consent.",
        "Click the star or press Alt + I. Enter sends a message and Shift + Enter adds a line. Click the minus sign or press Escape to minimize. Choose New chat to clear the conversation.",
        "chat"
      ],
      [
        "Help questions and action requests",
        "Use the suggestions for quick answers from saved dashboard information. Try Plan my day, Show my balances or Show checklists. Ask for a draft to create or update supported records and Workspace tools. Deleting a single task or calendar event requires separate approval. The assistant cannot change access, security or code.",
        "Ask a follow-up such as “What about last month?” after checking spending. Use Copy to copy a reply. To block new messages and files from going to Gemini, open the three dots and select Only answer on this device.",
        "aihelp"
      ],
      [
        "Attachments, privacy and usage",
        "Google processes messages, files, recent chat and pending model drafts sent to Gemini. Free-tier content may improve its services. Leave out private, identifying, employer and client data. Quick dashboard answers stay on your device. The 500 monthly requests shown are a browser limit, not a billing guarantee.",
        "Open the three dots for usage, privacy and change history. The paperclip accepts JPG, PNG, WebP, PDF, Word (.docx), PowerPoint (.pptx) and text (.txt). Attach up to 5 files, 5 MB each and 10 MB total. Check and redact each file before sending.",
        "attachment"
      ],
      [
        "Review, save and navigation",
        "Check the preview and any suggested details. You can edit values before confirming. Closing chat keeps the draft without saving. MyLife opens the affected tab or offers shortcuts after you confirm.",
        "Select the changes you want and press Confirm. Verify the saved records. Local corrections stay on your device, so review them again if you continue chatting. Use the three dots to undo the latest eligible local change. Google Calendar changes cannot be undone here.",
        "review"
      ],
      [
        "Google Calendar AI actions",
        "Create/edit writable calendar events; locally match exact calendar, title, original date. No fetched events automatically sent to Gemini. No guests or whole series changes. Single event/occurrence deletion requires separate confirmation.",
        "Connect Google Calendar. Specify calendar, title, date, start/end or all-day; for edit specify original title/date and requested fields. Review and confirm one Google action at a time separately from local changes. To delete a local or Google event specify exact title, date and Google calendar name if applicable; click Review deletion then Confirm deletion.",
        "aicalendar"
      ]
    ]
  ]
];
export const dashboardHelpKnowledge = tutorialTopics.map(([topic,items])=>topic+'\n'+items.map(([title,what,how])=>title+': '+what+' How to: '+how).join('\n')).join('\n\n');

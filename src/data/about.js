// Facts and wording follow public/Azaan_Resume.pdf. Update both together.
// About (pages/AboutPage.jsx) and the notebook in the room (components/room/Notebook.jsx,
// studio/notebook.js) read these.
export const summary = 'I’m a software engineer in Bellevue, WA. I build developer tools, intelligent systems, and web apps.'

// The same in a few words, for the notebook's page in the room, which has space for about 24 letters a line.
export const inShort = [
  ['Microsoft', 'Software engineer intern'],
  ['UW', 'B.S. and teaching assistant'],
  ['Arizona State', 'Master’s, expected 2027'],
]

export const experience = [
  {
    role: 'Software Engineer Intern (Contract)',
    org: 'Microsoft',
    place: 'Redmond, WA',
    dates: 'Oct 2024 – Jan 2025',
    points: [
      'Built Azure services to keep two business systems in sync.',
      'Added monitoring and automated tests covering more than 90% of the main integration workflows.',
    ],
  },
  {
    role: 'Teaching Assistant',
    org: 'University of Washington',
    place: 'Seattle, WA',
    dates: 'Apr 2024 – Jun 2024',
    points: [
      'Taught browser engineering and web architecture to at least 24 students.',
      'Wrote course materials and graded at least 200 assignments.',
    ],
  },
]

export const education = [
  { degree: 'Master of Computer Science', school: 'Arizona State University', dates: 'Expected 2027' },
  { degree: 'B.S. in Computer Science', school: 'University of Washington', dates: 'June 2024' },
]

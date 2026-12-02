// Mock vehicle catalogue.
//
// Shape (see data/README.md):
//   make   -> { name, models[] }
//   model  -> { name, years: [from, to], body, options[] }
//   option -> { key, label, question, why, choices[{ value, label }], years?: [from, to] }
//
// Only options that CHANGE THE FIT are listed. If a model has none, the customer
// is done after picking year + make + model.

const opt = {
  fuel: (years) => ({
    key: 'fuel',
    label: 'Fuel type',
    question: 'Gas or hybrid?',
    why: 'Hybrid battery packs change the shape of the rear floor and trunk.',
    choices: [
      { value: 'gas', label: 'Gas' },
      { value: 'hybrid', label: 'Hybrid' },
    ],
    ...(years && { years }),
  }),
  drive: (years) => ({
    key: 'drive',
    label: 'Drivetrain',
    question: 'AWD or FWD?',
    why: 'AWD cars have a raised centre tunnel, so the mat is cut differently.',
    choices: [
      { value: 'awd', label: 'AWD' },
      { value: 'fwd', label: 'FWD' },
    ],
    ...(years && { years }),
  }),
  seats: (values, years) => ({
    key: 'seats',
    label: 'Seating',
    question: `How many seats? (${values.join(' or ')})`,
    why: 'A third row needs its own mats, and the second row layout differs.',
    choices: values.map((v) => ({ value: String(v), label: `${v} seats` })),
    ...(years && { years }),
  }),
};

const model = (name, years, body, options = []) => ({ name, years, body, options });

export const makes = [
  {
    name: 'Toyota',
    models: [
      model('Camry', [2018, 2025], 'sedan', [opt.fuel(), opt.drive([2025, 2025])]),
      model('RAV4', [2019, 2025], 'suv', [opt.fuel()]),
      model('Highlander', [2020, 2025], 'suv', [opt.fuel(), opt.seats([7, 8])]),
      model('Corolla', [2019, 2025], 'sedan'),
      model('Tacoma', [2016, 2025], 'truck'),
    ],
  },
  {
    name: 'Honda',
    models: [
      model('Civic', [2016, 2025], 'sedan'),
      model('CR-V', [2017, 2025], 'suv', [opt.fuel([2020, 2025])]),
      model('Accord', [2018, 2025], 'sedan', [opt.fuel([2018, 2025])]),
      model('Odyssey', [2018, 2025], 'van', [opt.seats([7, 8])]),
    ],
  },
  {
    name: 'Ford',
    models: [
      model('F-150', [2015, 2025], 'truck', [
        {
          key: 'cab',
          label: 'Cab style',
          question: 'Which cab does your truck have?',
          why: 'Regular, SuperCab and SuperCrew cabs have very different rear floors.',
          choices: [
            { value: 'regular', label: 'Regular cab' },
            { value: 'supercab', label: 'SuperCab' },
            { value: 'supercrew', label: 'SuperCrew' },
          ],
        },
      ]),
      model('Mustang Mach-E', [2021, 2025], 'suv'),
      model('Explorer', [2020, 2025], 'suv', [opt.seats([6, 7])]),
      model('Escape', [2020, 2025], 'suv', [opt.fuel()]),
    ],
  },
  {
    name: 'Tesla',
    models: [
      model('Model 3', [2017, 2025], 'sedan'),
      model('Model Y', [2020, 2025], 'suv', [opt.seats([5, 7], [2021, 2025])]),
      model('Model S', [2016, 2025], 'sedan'),
      model('Model X', [2016, 2025], 'suv', [opt.seats([5, 6, 7])]),
    ],
  },
  {
    name: 'Hyundai',
    models: [
      model('Tucson', [2016, 2025], 'suv', [opt.fuel([2022, 2025])]),
      model('Santa Fe', [2019, 2025], 'suv', [opt.fuel([2021, 2025])]),
      model('Ioniq 5', [2022, 2025], 'suv'),
    ],
  },
  {
    name: 'Kia',
    models: [
      model('Telluride', [2020, 2025], 'suv', [opt.seats([7, 8])]),
      model('Sportage', [2017, 2025], 'suv', [opt.fuel([2023, 2025])]),
      model('EV6', [2022, 2025], 'suv'),
    ],
  },
  {
    name: 'Chevrolet',
    models: [
      model('Silverado 1500', [2019, 2025], 'truck', [
        {
          key: 'cab',
          label: 'Cab style',
          question: 'Which cab does your truck have?',
          why: 'Regular, Double and Crew cabs have very different rear floors.',
          choices: [
            { value: 'regular', label: 'Regular cab' },
            { value: 'double', label: 'Double cab' },
            { value: 'crew', label: 'Crew cab' },
          ],
        },
      ]),
      model('Equinox', [2018, 2025], 'suv'),
      model('Tahoe', [2021, 2025], 'suv', [opt.seats([7, 8])]),
    ],
  },
  {
    name: 'Subaru',
    models: [
      model('Outback', [2015, 2025], 'wagon'),
      model('Forester', [2019, 2025], 'suv'),
      model('Crosstrek', [2018, 2025], 'suv', [opt.fuel([2019, 2025])]),
    ],
  },
  {
    name: 'BMW',
    models: [
      model('3 Series', [2019, 2025], 'sedan', [opt.drive()]),
      model('X5', [2019, 2025], 'suv', [opt.seats([5, 7])]),
      model('X3', [2018, 2025], 'suv'),
    ],
  },
  {
    name: 'Mercedes-Benz',
    models: [
      model('GLC', [2016, 2025], 'suv'),
      model('C-Class', [2015, 2025], 'sedan', [opt.drive()]),
    ],
  },
  {
    name: 'Audi',
    models: [
      model('Q5', [2018, 2025], 'suv', [opt.fuel([2020, 2025])]),
      model('A4', [2017, 2024], 'sedan'),
      model('Q7', [2017, 2025], 'suv', [opt.seats([5, 7])]),
    ],
  },
  {
    name: 'Volkswagen',
    models: [
      model('ID.4', [2021, 2025], 'suv'),
      model('Jetta', [2019, 2025], 'sedan'),
      model('Atlas', [2018, 2025], 'suv', [opt.seats([6, 7])]),
    ],
  },
  {
    name: 'Jeep',
    models: [
      model('Wrangler', [2018, 2025], 'suv', [
        {
          key: 'doors',
          label: 'Doors',
          question: '2-door or 4-door?',
          why: 'The 4-door Unlimited has a much longer rear floor.',
          choices: [
            { value: '2', label: '2-door' },
            { value: '4', label: '4-door Unlimited' },
          ],
        },
      ]),
      model('Grand Cherokee', [2022, 2025], 'suv', [opt.seats([5, 7])]),
    ],
  },
  {
    name: 'Rivian',
    models: [model('R1T', [2022, 2025], 'truck'), model('R1S', [2022, 2025], 'suv', [opt.seats([5, 7])])],
  },
];

// Alternative spellings customers actually type. Used by the smart search.
export const makeAliases = {
  chevy: 'Chevrolet',
  merc: 'Mercedes-Benz',
  mercedes: 'Mercedes-Benz',
  benz: 'Mercedes-Benz',
  vw: 'Volkswagen',
};

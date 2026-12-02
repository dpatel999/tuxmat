// Sample product catalogue. A product is shown for a vehicle when:
//   - its `bodies` list (if any) contains the vehicle's body style, and
//   - every entry in `requires` (if any) matches the customer's chosen options.
// `requires` values are arrays of accepted values.

export const products = [
  {
    id: 'front-row',
    name: 'Front Row Mats',
    description: 'Laser-scanned, sidewall-lifted mats for driver and passenger.',
    price: 119,
  },
  {
    id: 'full-interior-set',
    name: 'Full Interior Set',
    description: 'Front and rear mats, matched as one system.',
    price: 189,
    bodies: ['sedan', 'suv', 'wagon', 'van', 'truck'],
  },
  {
    id: 'third-row',
    name: 'Third Row Mats',
    description: 'Covers the third-row floor so nothing is left bare.',
    price: 99,
    requires: { seats: ['6', '7', '8'] },
  },
  {
    id: 'trunk-mat',
    name: 'Trunk Mat',
    description: 'Raised edges keep spills and groceries contained.',
    price: 109,
    bodies: ['sedan', 'suv', 'wagon', 'van'],
  },
  {
    id: 'back-seat-protector',
    name: 'Back Seat Protector',
    description: 'Shields the seat back from muddy paws and cargo.',
    price: 79,
    bodies: ['suv', 'wagon', 'van', 'sedan'],
  },
  {
    id: 'truck-bed-mat',
    name: 'Truck Bed Mat',
    description: 'Non-slip bed liner cut for your truck.',
    price: 149,
    bodies: ['truck'],
  },
];

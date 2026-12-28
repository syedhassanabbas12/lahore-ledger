/** Rooms you can walk into at Mini Market. Names and plots come from OpenStreetMap; every interior is imagined. */
export type Shop = { id: string; name: string; kind: string; hello: string; act: string; done: string };
export const shops: Shop[] = [
  { id: 'khaadi', name: 'Khaadi', kind: 'Clothes', hello: 'Rails on both sides, folded cloth in the middle.', act: 'Try another colour', done: 'New colour. Wear it out onto the road.' },
  { id: 'zouk', name: 'Café Zouk', kind: 'Restaurant', hello: 'Warm lamps, white tablecloths, the road outside the window.', act: 'Ask for a table', done: 'By the window, so you can watch the roundabout.' },
  { id: 'chatkhara', name: 'Lahore Chatkhara', kind: 'Chaat and desi food', hello: 'Bright trays and a busy counter.', act: 'Order a chaat', done: 'Extra chutney, extra crunch. Eat it quickly.' },
  { id: 'andersens', name: 'Andersen’s Ice Cream', kind: 'Ice cream', hello: 'Two rows of tubs behind the glass.', act: 'Pick a scoop', done: 'Pistachio. In December. No regrets.' },
  { id: 'oup', name: 'Oxford bookshop', kind: 'Books', hello: 'Shelves to the ceiling, new books on the tables.', act: 'Open a book', done: 'You read four pages standing up. The road can wait.' },
];

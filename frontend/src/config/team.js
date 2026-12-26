/** The key-persons sheet as WhatsApp text: bold heading, one line per person. */
export function keyPersonsText(people, heading = 'Key persons') {
  const lines = people.map((p) => `${p.label}${p.event ? ` (${p.event})` : ''}: ${p.name}${p.phone ? `, ${p.phone}` : ''}`);
  return [`*${heading}*`, ...lines].join('\n');
}
